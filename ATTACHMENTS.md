# MiceCrew 附件後端

本專案使用一個私有的 R2 Standard 儲存桶。Worker 透過 FILES 綁定直接串流。用戶端和助理不需要 R2 帳號金鑰、公開儲存桶或公開檔案網址。檔案本體不經 D1 或 Webhook。

## 使用規則

- 全專案共享 8,000,000,000 bytes。單檔 1 至 100,000,000 bytes，一次派工最多 32 個輸入檔。所有輸入、輸出、待派發、預留、上傳中及待清理檔案都計入。D1 先原子預留空間，R2 確認移除才歸還。請讓此桶專用，直接在控制台寫入的其他物件不在計算內。這個限制也不涵蓋其他專案與 API 操作費。
- 本人提供的檔案自上傳成功起 48 小時內可用。只在任務派出時綁定輸入。在助理認領、下載並提供正確的 SHA-256 收件確認後，立刻清理對應副本。單純認領不刪。未確認的檔案到期清理。這個操作只動 R2，本機原檔及助理的工作副本都不會被遠端刪除。
- 成果自上傳成功起 72 小時後失效，未下載也會清理。只由本人手動要求下載。本機服務使用獨立目錄和暫存檔，寫入磁碟後重讀並核對大小和 SHA-256，成功才發出確認。儲存在專案 local-data/results/ 下的獨立子目錄。路徑固定，客戶端不能指定寫入位置。這裡是本機資料，若資料夾有同步至 iCloud 或 OneDrive，須留意這個資料夾也可能同步。
- 附件在到期時停止接受新的下載要求。Worker 每兩分鐘收集到期和待清理資料，每輪最多 200 筆，失敗保留用量下輪再試。到期與 R2 實際完成清理可能有時間差。尚未使用的上傳憑證預留 15 分鐘，傳輸未完成的預留最多 1 小時。
- 到期和收件清理只刪檔案資料和傳輸授權，任務歷程會保留。請勿把檔案內容、密鑰、授權或簽收憑證寫進任務說明。附件視為未信任資料，請勿自動打開或執行。

## 給本機介面

保持原有同源及 X-Hub 驗證。只使用本機服務提供的相對路徑。雲端管理員憑證只留在本機後端。

1. GET /api 的完整雲端快照新增 storage 和 files。storage 包含 used、limit、maxFile，單位皆為 byte。files 為陣列，每項有 id、task_id、direction、name、bytes、created、expires。方向為 input 或 output，時間為 Unix 毫秒。請以 task_id 對應，過期即停用下載。unchanged 回應沿用原有快照。沒有 storage 或處於本機、示範模式時不開放傳輸。
2. POST /files/input 提交單一原始 File 或 Blob。使用 Content-Type application/octet-stream、X-File-Name 為 encodeURIComponent(file.name)、X-File-SHA256 為原始檔案 SHA-256 的十六進位字串，以及 X-Hub。瀏覽器自動提供 Content-Length。HTTP 200 回傳 {ok:true,file:{id,task_id:null,direction:"input",name,bytes,created,expires}}。此時只有暫存，助理尚未取得。不要用 FormData、JSON 或 Base64 傳二進位檔案。
3. POST /api 的 assign 或 publishDraft 可加 input_ids 字串陣列。綁定失敗不會建立任務。派工與所有檔案綁定成功後，才可以通知助理。若要取消尚未派出的附件，送 {op:"discard_input",id} 至 /api。此操作只接受未綁定暫存檔。若不確定派工有沒有成功，先重新整理，避免重派。
4. POST /files/download，送 JSON {id}。僅在使用者點擊下載成果時送出。成功回覆 {ok:true,path,bytes,sha256,cloud}。cloud 的 deleted 表示雲端清除成功，pending 代表雲端待清理，unconfirmed 代表清理結果未確認。這三種情況都已在本機儲存並核對完成。錯誤則回覆非 2xx 和 {error}。不需額外送刪除或確認請求。

## 給助理的操作順序

以 HTTPS 傳送檔案時，`get_file` 和 `request_upload` 回傳的 `headers` 已包含 `User-Agent: MiceCrew/1.0` 及單次授權。GET、PUT 都要原樣傳入整組標頭。使用 Python urllib 的預設識別可能觸發 [Cloudflare 1010](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/)。應用程式名稱僅供識別，仍須使用每筆檔案的有效授權。

1. 先用 inbox 判斷任務狀態，只有 queued 才 claim。進行中的任務用 list_files({task_id}) 查看。輸入檔原始數量在 inbox 的 original_input_count，已確認或到期的副本不會再次列出。
2. 每筆輸入用 get_file({task_id,file_id})。伺服器回傳 method、url、headers、bytes、expires、file_id。使用原樣網址和授權標頭 GET，不跟隨轉址。在助理工作區保存並比對長度，自行計算 SHA-256。確認後立刻呼叫 confirm_input({task_id,file_id,sha256})。下載失敗可重新申請，不可僅因接單便確認。
3. 用 `request_upload` 傳回本人允許交付的成果。兩種方式都以原始檔案計算 bytes 和 SHA-256，只有 `working` 任務的所屬助理可操作。
   - 小檔可用 `request_upload({task_id,name,bytes,sha256,content_base64})` 一次交付。原檔最多 32,768 bytes，使用標準 Base64，保留補位，不加前綴或換行。收到 `ok=true` 和檔案資訊即已寫入 R2。這種方式會把檔案內容交給助理平台作為 MCP 工具參數，只用於適合透過該平台傳送的檔案。若看不到新欄位，請先重新整理外掛的工具清單。
   - 其他檔案用 `request_upload({task_id,name,bytes,sha256})` 取得單次授權。15 分鐘內用回傳的網址與標頭 PUT 原始檔，需正確 Content-Length，不跟隨轉址。HTTP 200 並回覆 `ok=true` 即已交付。單檔上限仍為 100 MB。
4. 兩種方式都要再以 `list_files` 核對檔案，最後才 `report(done)`。回應中斷先查清單再考慮重傳。不可將授權網址、權杖或檔案編碼寫進回報。平台無法完成傳輸時請回報 `blocked` 和具體步驟。傳輸授權僅適用於指定檔案和方法，伺服器會重新檢查任務與配對狀態。

## 部署和驗證

依照[自架指南](docs/SELF_HOST.zh-Hant.md)選擇附件模式，先在自己的 Cloudflare 帳戶啟用 R2。確認部署後，Codex 可協助建立私人儲存桶並綁定 FILES。純文字模式會略過 R2。只有 /admin 交給 Cloudflare Access 保護。/mcp、/transfer/ 和 OAuth 路徑各有自己的授權，請保持儲存桶私有。

在專案根目錄執行以下指令。第一行安裝兩組鎖定的依賴。兩種測試都會在本機建置 Worker，使用暫存資料與模擬服務。最後一行選跑，會實測 100 MB。

```sh
npm run bootstrap
npm test
MICECREW_FULL_SIZE_TEST=1 npm test
```

使用 Mac 原生 App 時，修改介面、`local.mjs` 或 `src/tools.mjs` 後，關閉 App，再執行 `./desktop/build.sh` 重新打包。瀏覽器啟動版在重開時讀取新版服務。
