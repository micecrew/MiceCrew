# MiceCrew 0.20.5 · Mac 使用手冊

本頁說明 Mac 原生 App。瀏覽器版請看[快速開始](../README.zh-Hant.md#快速開始)和 [Windows 指南](../docs/WINDOWS.md#繁體中文)。Mac 建置方式為在專案根目錄執行 `./desktop/build.sh`，將 `MiceCrew.app` 保留在 `local.mjs` 旁。

## 讓側欄只顯示常用的內容

- 「新對話」、「搜尋」、「等我處理」和「排程」可以直接開啟。支援附件的雲端工作區還會顯示「檔案」。展開「任務」可進入工作總覽、任務看板和歷史紀錄。
- 「任務」、「已授權電腦」和「最近任務」可以各自收合，Mac 會記住這三個區塊的開合狀態。示範看板的調整不會影響個人設定。
- 「最近任務」先列出五筆，包括你正在看的對話。按「顯示更多」查看這次已載入的其他對話，按「顯示較少」回到精簡清單。
- 點「已授權電腦」旁的「管理」、從左下角的「⋯」選「電腦管理」或按 **⌘5**，都會開啟同一份電腦清單。可在這裡查看分工、未結案任務、授權與同步狀態。尚未連線時，側欄直接顯示「電腦管理」。
- 點左下角的「⋯」或連線狀態，可切換語言、調整側欄分組、進入示範看板及查看容量。用量達 80% 時，側欄會主動提醒。按提醒會開啟「檔案」，下載仍需手動確認。

## 先看哪些事需要你

- 首頁的「等我處理」包含待回覆與遇到阻礙。待下載、24 小時內到期與異常排程各有入口。按成果提醒只會開啟檔案清單，下載需要你再按一次。
- 同一台電腦、同一個排程的已完成結果在「最近任務」共用一列。點標題看對話，點次數看執行紀錄。次數是目前載入的完成筆數。等待回覆和受阻的工作依然獨立顯示。
- 按 **⌘K** 或側欄「搜尋」跨任務、檔案、排程、已授權電腦與歷史紀錄尋找。可切換類別，↑↓ 選擇、Enter 開啟、Esc 關閉。搜尋依當前已載入資料進行，不讀取附件內容。開啟檔案結果會定位到正確分頁與檔名。
- **⌘F** 會跳到檔案、電腦、排程清單或歷史紀錄的頁內搜尋框。其他頁面會開啟工作區搜尋。

Mac App 每次啟動會播放一次 2.8 秒的 **Solo OFF** 開場，同時載入工作台。點一下畫面或按 **Esc** 可略過。從 Dock 叫回視窗、重新整理或切換語言時都不會重播。開啟 macOS「減少動態效果」時會直接進入工作台。開場的四個游標是品牌動畫，實際連線狀態請看工作台。

## 從輸入框開始

1. 點左上角的「新對話」或按 **⌘N**。只有一台已授權電腦時，工作台會先選好它。有多台時，點輸入框左下角的電腦名稱或「派給誰？」，核對名稱、專案和分工。想先留在 Mac，可切到「只存本機」並選擇電腦。
2. 直接寫下任務。**Enter** 送出純文字，**Shift + Enter** 換行。第一行作為名稱，其餘作為說明。首行超過 140 字時取短標題，完整內容會保留在說明中。每筆輸入最多 4,000 字，過長會提示。需要分開填標題、說明或本機狀態，請按 **＋ → 編輯標題與說明**。這和直接輸入共用同一筆任務。
3. 按 **＋ → 加入附件** 選擇檔案或從 Finder 拖到輸入框。附檔後按 **確認派工** 才上傳。更換電腦前請移除檔案。
4. 首頁下方的「電腦動態」會挑出每台電腦最需要注意的工作，最多顯示四台。點「電腦動態」可收合或展開。點其中一列或左欄「最近任務」會開啟該筆任務的對話。按左上角返回箭頭或 Esc 可回到原先的畫面。右上方 **⋯** 可查看任務詳情、編輯本機任務、撤回派工或停止追蹤。
5. 在一般雲端任務的對話裡按 **Enter** 就能連續傳送補充，即使助理還沒接單也可以。每句最多 2,000 字。助理查收時，會依序看到上次回報後的每則訊息。若撰寫時收到新回報，請先看過更新再送。已完成的任務收到追問後會回到「進行中」，原有回報和檔案紀錄會保留。想交辦另一件事，點左上角的「新對話」或按 **⌘N**。
6. 同一次開啟期間，切換頁面、語言或一般同步會保留輸入框文字與已選檔案。回覆草稿依任務分開保存。對話有新版進度時，請看過更新後再送出。這些未送出內容只在記憶體裡，結束 App、進入示範或登入失效時會清除。

### 在對話中查看全文

從一般對話開啟「新對話」時，會預選同一台電腦並保留原對話的回覆草稿。若已有未送出的新任務，會先返回該草稿，保留原先選好的電腦。本機任務的進度只留在 Mac。請回原 App 處理由該處追蹤的工作。已結束的排程單次紀錄和已撤回的任務不會因追問重新啟動。附件仍依原本期限清理。

較長的指令與回覆會先顯示開頭，按「展開全文」即可閱讀。已完成的檔案回報若能辨認出檔名、大小和 SHA-256 等欄位，會先顯示成果摘要。按「技術細節」可查看 Bot 原文。「複製全文」會複製完整訊息。待回覆、受阻的回報會直接顯示。摘要只在本機整理，不更改原始紀錄。下載和雲端清理狀態以檔案卡片為準。

## 調整介面大小

- 在 Mac 上按 **⌘＋** 放大、**⌘－** 縮小、**⌘0** 還原為 100%。放大也可按 **⌘＝**。視窗大小維持不變，工作台的文字、按鈕、列表和表單會一起縮放。
- 在選單列選「檢視 → 介面縮放」可以直接指定 75%、80%、90%、100%、110%、125% 或 150%。打勾的是目前比例。這台 Mac 會記住上次選擇，切換語言或重新開啟 App 仍會沿用。
- 視窗縮窄或放大到空間不足時，按左上角側欄圖示或 **⌘\\** 可顯示導覽，點空白處或按 Esc 收合。窄視窗也能用 **⌘K** 搜尋，按 Enter 開啟選定項目。

## 排程

按 **⌘7**。先看每一列的「上次完成」和「下次派工」。例如「今天 08:25 完成」加上「已暫停」，表示上一次已完成，工作台不會再派新任務。點進去可以看到恢復後預計何時派工。只有按「恢復派工」才會重新啟用。暫停不會撤回已派出的任務。

### 讓 AI 定期做一件事

1. 點「新增排程」，也可以在首頁選好電腦、寫下任務，按「排程」。先確認派給誰，再選重複頻率、開始日期和時間。新排程預設每天上午 9 點，使用這台 Mac 的時區。編輯既有排程時會保留原設定。
2. 寫下每次要做的事。若開頭的「每天」「每週」或「每 3 小時」和頻率不同，按提示才會套用對應間隔。日期、星期和時間仍須自行確認。核對下次派工摘要，按 **建立排程**。工作台只會定時送出你的原文。已過的時間會往後推到下一次。可在「更多設定」改名稱及提醒，名稱留空時會取第一行，最長 48 個字元。
3. 點排程查看「執行紀錄」。排定時間和完成時間分開列出。按「查看回報」讀全文，按「查看對話」回到任務。只有按「下載到 Mac」才會取得附件。
4. 有問題的排程會排在前面。只有一筆等你回覆且對話可用時，點「前往回覆」即可。多筆時可用「待處理」和電腦名稱篩選。

已建立的自動派工由雲端定時送出，Mac 可以關機。雲端約每兩分鐘檢查一次。開始工作還要等 AI 收到通知或查收任務。若上一輪仍未結束，下一次會跳過。時間以這台 Mac 顯示，週期是固定的分鐘間隔，跨夏令時間可能改變當地鐘點。

### 讓原 App 定時執行，每次都回報

在首頁按「排程」，或在排程頁按「新增排程」。選好電腦，點 **由 MiceCrew 定時派工 → 更改 → 請 AI 在原 App 設定**，寫下工作需求、選好頻率和時間。展開「預覽任務與英文 MCP 指令」可以查看實際會送出的內容。按「送出排程要求」只派一次設定任務，英文指令與需求合計最多 4,000 字。切換執行方式會保留原文。

先進入「電腦管理」，點該台電腦的「連線設定」，開啟「同步既有任務與排程」。AI 需要能在原 App 建立固定間隔排程、儲存回報步驟，且執行時能使用 MiceCrew MCP。登記後會在「排程」出現追蹤項目。等第一次執行後，在「執行紀錄」確認有收到回報。改時間或取消仍要在原 App 處理。

### 原 App 已經在跑

選「新增排程 → 更改 → **已有排程，只追蹤回報**」，填入相同的時間和頻率。這項設定只等回報，不會派出另一份任務。在「電腦管理」的「連線設定」確認該台電腦已開啟「同步既有任務與排程」。將詳情中的回報指令放入原 App 的排程，並確認工作台收到第一筆紀錄。暫停追蹤不會停掉原 App 的排程。若原 App 已自行登記，直接查看既有排程即可。更多執行規則請看[雲端排程說明](../SCHEDULES.md)。

### 請 AI 設定排程或查看任務標記

在雲端排程清單下方進入。只有要請 AI 在原 App 設定時間，或想自行留下註記時才需要這裡。在本機模式下，這些要求和標記不會自動派工。

- **交辦新排程**。選好電腦、寫下任務，按「新增排程要求」。從輸入框開啟新增排程時，也可以點執行方式旁的「更改」，選擇改請 AI 設定。可選每天、週一至週五、每週、每月、固定間隔或自訂，並指定時區。按「預覽任務標題與說明」可核對內容。「加入排程指令」只會更新草稿。附檔時，輸入框的「請 AI 排程」走這條路，需等 AI 回覆是否已設定。輸入框上方會顯示預設指令，點「預覽全文」可查看完整標題與說明。選好雲端電腦後，必須再點「確認派工」才會送出。範本的文字也計入說明的 4,000 字上限。選「只存本機」會把要求放進本機任務說明，日後確認派工才傳給 Bot。
- **保留你的標題**。任務名稱仍由你寫的第一行產生。說明第一句會請 Bot 在原 App 設定排程，接著列出頻率和時區、你寫的說明，最後提醒 Bot 如何回報。修改頻率會替換整段指令。按「移除排程指令」可還原普通任務，不會清掉你寫的內容。如要自行改寫整段文字，請從 **＋ → 編輯標題與說明** 進入完整表單。請保留「排程要求」那一行，讓工作台能辨識要求。
- **區分要求與執行**。按「確認派工」會立即送出一次設定要求。排程由各 Bot 在原 App 設定和執行，視該平台能力而定。MiceCrew 不會建立本機計時器，也不會到時間自動重派。原 App 已有相同排程時，可直接使用標記以避免重複交辦。
- **記下既有排程**。按 **⌘7 → 請 AI 設定排程或查看任務標記 → 標記現有任務**，搜尋並選擇任務，也可從任務對話右上角按「標記排程」。手動標記只會存在專案的 `local-data/schedule-marks-v1.json`，不會傳給 Bot。移除標記或撤回任務，原 App 的排程仍可能繼續。要暫停、停止或改時間，請在原 App 操作。若 Mac 的桌面透過 iCloud 同步，這份本機檔案也可能同步。單獨使用網頁時，標記只存在該分頁期間。
- **辨認排程**。行事曆圖示表示這筆任務有排程資訊。按側欄「排程」、Dock 右鍵選單「排程」或 **⌘7** 可按電腦、來源和關鍵字篩選。點任務名稱開啟對話，點 **⋯** 查看依據或編輯標記。手動標記、派工要求與 Bot 回報會分開保存。Bot 回報優先顯示，手動標記不會蓋掉回報。
- **判讀狀態**。「尚未派出」是本機要求。「待確認」表示已交辦，仍未收到可辨識的回報。任務結案仍未收到排程回報會顯示「未確認」。「Bot 回報」為最後一次明確回報，並非即時讀取原 App。任務「已完成」與排程「已啟用」可以同時成立。「下次執行」按照排程時區顯示，只採用 Bot 提供的時間，過期後顯示「等待新回報」。沒提供的時間顯示「—」。
- **可見範圍**。目前無法列舉各平台內所有的排程。工作台只能顯示當前可讀取的任務和歷史紀錄。超出雲端最近紀錄範圍時，即使原 App 的排程仍在執行，也可能不在這份清單中。電腦定時查收、定時喚醒、授權綠點和一般任務標題都不作為判斷依據。

Bot 可在進度回報的最後一行提供明確狀態。下面是格式範例，最後一欄可省略。請只回報已經核對的狀態。狀態可為「已啟用」「已暫停」「已停止」「設定失敗」。一般對話、其他電腦回報與你自己的回覆都無法替該任務確認排程。

```text
排程回報 | 已啟用 | 每週五 16:00 | Asia/Taipei | 2027-01-01T16:00:00+08:00
```

## 看今天的工作

- 「工作總覽」最上方會優先列出需要回覆或處理阻礙的任務。點摘要可打開對應清單。今天完成的件數以這台 Mac 的日期及任務最後更新時間計算，只計入目前範圍內仍標為完成的任務。
- 「電腦動態」依序優先顯示待回覆、遇到阻礙、執行中的工作，最後是其他未結案任務。只有一台時最多列三件，多台時每台顯示一件，名稱旁的 **+數字** 表示還有幾件未結案。沒有未結案任務時顯示最近結案的工作。
- 「任務清單」可依狀態找任務。按電腦名稱只看這台的工作，按「返回工作總覽」清除篩選。查看所有電腦的工作可按 ⌘3。
- 側欄左上方的圖示可收合或展開側欄。側欄底部顯示最近一次成功更新的時間，將游標停在「雲端已連線」可查看驗證期限。視窗可見時每 15 秒檢查一次，重新顯示時立即更新。綠點表示這台電腦的授權有效，最近聯絡時間依實際回報顯示。
- 在側欄左下角選 **⋯ → Language**，可切換繁體中文、简体中文、English 或 Español。勾號標出目前語言。側欄收合時可使用 Mac 選單列的「MiceCrew → 語言」。選單列和 Dock 會同步切換，分工、任務與回報保留原文。
- 未手動指定時，工作台會依 Mac 或瀏覽器的偏好順序選擇第一個支援的語言。中文優先使用明確指定的 Hans 或 Hant，否則中國大陸、新加坡及馬來西亞使用簡中，其他地區與未指定地區的中文使用繁中。沒有相符語言時使用英文。Mac 會記住手動選擇，瀏覽器版僅限同一本機網址與連接埠。

## 連線中斷時

短暫斷線或更新逾時時，左下角會顯示「正在重連」。登入仍有效時，工作台保留上次更新的畫面和未送出的草稿。一般會在 3 秒後重試一次，若仍未連上，視窗顯示時會繼續每 15 秒檢查。收到流量限制時會直接等下一輪。也可按「重試連線」。啟動時若尚未連上，先寫的本機草稿在恢復後仍是本機草稿。

重連只會讀取最新資料，不會自動重送派工、回覆或檔案。游標停在左下角連線狀態可查看最近一次更新失敗的時間和類型，僅保留在這次開啟的視窗中。若登入到期或雲端拒絕授權，工作台會清除雲端畫面和未送出的內容，並提供「登入雲端」。

## 同步既有任務與排程

按 **⌘5**，找到已授權的電腦，點「連線設定」即可切換「同步既有任務與排程」。每台電腦分開儲存，同一平台的不同帳號也能分別選擇。新連線預設關閉。

開啟後，請助理回報原 App 的任務摘要或登記排程，並在每次執行時回傳結果。若助理還看不到回報工具，請在原 App 重新整理連接器。工作台不會主動掃描對話或匯入歷史紀錄。

關閉後會保留已收到的紀錄，原 App 的排程仍會執行。工作台派出的任務與定時派工照常回報。

## 辨識已授權的電腦

- 雲端工作總覽、側欄與新增任務預設只列出授權有效的電腦。綠點和「已授權」表示該台電腦已完成配對，最近聯絡時間可另外查看。即使平台相同，也會依電腦代號個別判斷。
- 按 **⌘5 → 新增電腦**，選平台、取名，再按「新增並配對」。工作台會開放配對 10 分鐘，並在同一個視窗顯示連線教學。接著到原 App 按 Connect。若已先按 Connect，開放後可回授權頁按「已開放，重試連線」。
- 第一次連線可複製英文設定指令給助理，或複製 MCP 網址手動新增。設定會自動顯示配對碼。只核准本人發起且兩邊電腦名稱及配對碼一致的請求。核對時間為 5 分鐘。不符就按「拒絕配對」。
- 保留授權網頁直到設定顯示「已連上」。中途關掉視窗，可在「電腦管理」直接點「繼續配對」或「核對配對碼」。已授權的 Grok 或 Dot 可在「連線設定」查看即時通知狀態。
- 點側欄「已授權電腦」旁的「管理」或按 **⌘5**，同一份清單會列出已連線、待配對及授權過期的電腦。按「重新連線」會先請你確認。解除舊授權後，這台電腦的通知和同步設定會清除，任務會保留。在「編輯標題與說明」中，按「包含未連線的電腦」可另選目標，附件仍限有效授權。
- 本機模式預設收合電腦卡片，按總覽的「顯示本機電腦」即可展開。示範資料不顯示真實授權綠點。

### 配對兩個 Muse 帳號

在「新增電腦」選 Meta Muse。配對頁可分別複製 MCP 網址和用戶端編號。兩個帳號各用一台電腦，共用同一組網址和編號。確認配對碼後，muse.ai 可能要求再次登入。請在跳轉後 3 分鐘內用同一個帳號登入。等工作台顯示「已連上」再切換帳號，依照[配對指南](../docs/PAIRING.md)新增第二台或接續已建立的電腦。

### Grok 的即時通知

完成 MCP 配對後，Grok 就能主動查收任務和回報結果。若只用手動或定時查收，按「稍後設定」即可。需要一派工就通知 Grok 時，再進行以下步驟。

1. 在「電腦管理」點已配對的 Grok Bot 旁的「連線設定」，展開「即時通知」，按「複製英文通知指令」，貼到同一個 Grok 帳號。已有對應的 Webhook Routine 可以沿用。
2. 在該 Routine 的設定中複製 Webhook 網址和金鑰，填入 MiceCrew 並儲存。網址指定要啟動的 Routine，金鑰供 Grok 驗證通知。請勿在對話中貼上這兩項資料。
3. 確認該台顯示「即時通知已設定」。派工後再看任務是否顯示「已接單」。要更新原 Routine 的指令，可按「複製英文執行規則」並貼到原指令欄，沿用現有網址和金鑰。

工作台發給 Grok 的通知只含事件名稱、任務代號和版本。Grok 從 MCP 取回任務。移除通知會保留 MCP 配對。Dot 透過 MCP 事件訂閱提供通知資料，不需要手動貼上同一組資料。

MCP 工具說明、複製給助理的指令與新產生的排程規則一律用英文。介面支援四種語言，你寫的任務、回報和自訂時程維持原文。既有原平台例行工作的指令會保留。

## 傳送附件與接收成果

- **先看連線狀態**。登入支援附件的雲端工作台後，左側會出現「檔案」（⌘6）。本機、鎖定與示範模式都不傳檔。未加入雲端、尚未配對、授權已過期或已封存的電腦無法接收附件。
- **檔案清單**。按 ⌘6 查看「待下載」、「已傳送」或「已儲存」。按 ⌘K 搜尋檔名、任務或電腦，按右上「篩選」選擇平台、專案和電腦。點檔名下的來源可查看任務。容量列可展開，空間使用達 80% 時會移到清單上方。
- **附檔派工**。按 ⌘N 並選好電腦，或開啟本機任務再按「派給…」。按輸入框的 **＋ → 加入附件**，也可從 Finder 拖入。每次最多 32 個檔案，單檔 1 到 100,000,000 bytes。在輸入框上方核對附件卡片的檔名與大小，按 × 即可移除。圖示按副檔名顯示。另存本機或更換電腦前，先移除所選檔案。
- **確認和重試**。確認派工後才逐檔計算摘要與上傳，全部成功才派工。上傳失敗可在原表單重試，仍有效的暫存檔會沿用。按「取消上傳」會在當前傳輸結束後停止，並要求清理尚未派出的暫存檔。輸入檔最多保留 48 小時，助理確認已取得後會提早清理雲端副本。
- **手動下載**。有未下載成果或空間偏低時，總覽與「等我處理」會顯示提醒。按提醒、左下角設定中的容量或 ⌘6 可查看可用空間與最近到期的成果，依平台、專案、電腦或檔名篩選。也可點開有迴紋針標記的任務。成果最多保留 72 小時，剩下不到 24 小時會以橘色提醒。即使沒有下載，到期也會移除。
- **確認存放位置**。只有按「下載到 Mac」才會取得成果，窄視窗中這顆按鈕會顯示為向下箭頭。工作台不會預覽或開啟檔案。驗證完成後，點檔案下方的「已存妥」狀態可展開或收合儲存位置。也可直接按「複製路徑」，到 Finder 按 ⇧⌘G 貼上。本次的下載列在「已儲存」。雲端狀態分為已刪除、待清理和清理未確認，三者都已在 Mac 存妥。檔案從雲端清單消失並不代表已下載。
- **本機與雲端**。切換示範、登出或重開 App 會清除畫面上的下載紀錄。成果保留在專案的 `local-data/results/` 各自子目錄。若已開啟桌面 iCloud 同步，請留意這些檔案也可能同步。全部電腦共用 8 GB，使用至 80% 會提醒。預留、暫存及待清理的檔案都占空間，待後端確認移除後才釋出。

## 同平台多台電腦

首次開啟或更新後，macOS 可能會要求存取「桌面」資料夾。工作台需要讀寫專案內的設定和本機資料庫。請只在確認提示來自你剛開啟的「MiceCrew」後決定是否允許。

1. 按 **⌘5 → 新增電腦**，選擇平台並輸入名稱，例如「Dot 02」或「Grok Bot 市場研究」。按「新增並配對」，跟著畫面操作到顯示「已連上」。每台名稱需不同，建好後可改名。平台固定，分工與專案可以稍後補上。
2. 總覽有五台以上時預設用清單顯示，可在右上切回卡片。在專案欄填入相同名稱即可歸在同一組。當側欄有多台電腦且已填寫專案時，點左下角的「⋯」，可依平台或專案分組。總覽、等我處理、看板與歷史紀錄都能依平台及專案篩選。
3. 按 **⌘N** 後選擇電腦。五台以上時可以直接搜尋名稱、平台、分工或專案。確認選取的名稱及連線狀態，再儲存或派工。要轉派本機任務，可點開任務，按右上方 **⋯** 再按「編輯任務與進度」，選擇其他電腦後儲存。
4. 電腦管理列右側的鉛筆可編輯名稱、專案與分工。封存前需要先完成或轉派未結案任務，並關閉配對及解除授權。封存只隱藏電腦，已完成任務與歷程會保留。按「已封存」即可還原。
5. 原有四台保留相同代號和資料。新增的每台電腦都有固定代號，編輯頁可展開「電腦代號」。改名不會改變任務歸屬。

### 加入雲端

- 「新增並配對」只登記電腦代號、平台和名稱，專案與分工保留在 Mac。同平台一次配對一台。若配對還在進行，選到同一個平台會直接接續。
- 在本機模式或舊版雲端新增的電腦只保存在這台 Mac。連上支援多機的雲端後，點該電腦的「繼續配對」，確認「加入雲端並配對」。本機任務不會一起傳送。
- 編輯名稱預設只更動 Mac 的顯示名稱。要更改已登記的雲端名稱，請在該台電腦的「連線設定」選「同步名稱到雲端」。在線上封存已登記的電腦時，確認畫面會標明也將變更雲端狀態。離線操作只影響本機，重連後已登記的機器會以雲端封存狀態為準。

## 每天開始工作

1. 在「工作總覽」看已授權助理的分工與最新進度。按「等我處理」優先回覆問題或處理阻礙。
2. 「工作總覽」出現「超過 24 小時未更新」時按一下，即可從最久沒更新的未結案任務開始檢查。再按一次解除篩選。這是依最後更新時間篩選，與到期日無關。
3. 點開本機任務，填寫「記錄新進度」並儲存。待辦會移至進行中，舊筆記保留在歷程。需要你處理的任務則可直接記錄決定。

保留專案內的 `MiceCrew.app`，直接從 Dock 開啟。App 啟動時會在本機開啟服務，關閉最後一個視窗即結束服務。縮小視窗後再按 Dock 圖示即可叫回。App 運作時，Dock 數字為待處理任務數加上未下載的有效成果數。右鍵選單可直接開啟對應頁面。示範模式不顯示 Dock 數字。

| 快捷鍵 | 用途 |
| --- | --- |
| ⌘1 | 工作總覽。按「設定分工」或現有分工文字編輯，按助理名稱查看其全部任務，按進度開啟任務。 |
| ⌘2 | 等我處理。最早的問題優先，包含遇到阻礙的任務。 |
| ⌘3 | 任務看板。可拖曳本機任務，或點開編輯狀態。 |
| ⌘4 | 歷史紀錄。可依助理篩選，點選事件查看任務與歷程。 |
| ⌘5 | 電腦管理。新增、改名、配對、管理同步權限、封存及還原電腦。 |
| ⌘6 | 成果與附件。限已登入且支援檔案的雲端工作台。 |
| ⌘7 | 排程。查看雲端排程、Bot 回報、交辦要求和本機標記。 |
| ⌘N | 開啟「新對話」或回到未送出的草稿。 |
| ⌘＋ 或 ⌘＝ | 放大介面。 |
| ⌘－ | 縮小介面。 |
| ⌘0 | 將介面縮放還原為 100%。 |
| ⌘K | 搜尋工作區。可切換類別，按 Esc 關閉。 |
| ⌘F | 在目前清單尋找，沒有頁內搜尋框時開啟工作區搜尋。 |
| ⌘R | 重新整理。 |

## 資料來源

- 「本機」任務由你手動管理。記錄決定會寫入本機筆記，並將任務移回進行中。儲存位置為專案的 `local-data/drafts.sqlite`。既有任務以升級時保留的最後一筆狀態作為起點。
- 「雲端」任務可依助理的實際回報送出回覆。「原 App」只同步既有工作的摘要，請回原處處理。已授權表示完成配對，可在「電腦管理」查看最近聯絡時間。
- 歷史畫面各讀取最近 500 筆本機與雲端紀錄。刪除或成功派出本機任務也會移除該筆本機歷程。分工與進度筆記只留在本機。
- 「示範資料」只供瀏覽。按「退出示範」返回真實工作台。

## English quick start

The 2.8-second **Solo OFF** intro plays once while the Mac app loads your workspace. Click or press **Esc** to skip it. Restoring the window, refreshing and switching languages won't replay it. The app skips the intro when macOS Reduce Motion is on. Check the workspace for actual connection status.

Select **New chat** at the top left or press **⌘N** to compose a task. Choose the computer inside the composer. With one paired computer, it is selected for you. Use **Save locally** to keep a task on your Mac. Enter sends plain text and Shift + Enter inserts a line break. The first line becomes the title. If it is too long, the full text is retained in the description. Select **＋ → Edit title and details** for the detailed form. Add files with **＋ → Add files** or drag them in, then click **Send task** to upload.

Open a task from **Recents**, the task board or the activity list. Press **Enter** to send consecutive messages on a direct assignment, even before pickup. Each message can contain up to 2,000 characters. The assistant sees messages since its last report in order. Review new reports that arrive while you type. A follow-up on a completed task reopens it and keeps the earlier reports and file records. Completed scheduled runs, tracked tasks and cancelled work remain closed to follow-ups.

Use **⋯** for details. From a direct conversation, **New chat** selects the same computer and keeps your reply in the original thread. If you already have a new task drafted, it opens that draft with its original recipient. Unsent text and files stay in memory across normal updates and navigation. Leaving the app, switching to demo data or losing cloud access clears them. Use **⌘K** to search and Esc to return from a conversation.


Expand **Tasks** to open Overview, Task board or History. Your Mac remembers which of Tasks, Paired computers and Recents you keep open. Trying the demo leaves your choices intact. Recents shows five conversations including the one you’re reading. Select **Show more** to see older conversations in the current workspace.

The overview highlights questions and blockers first. Select the summary to review the relevant tasks. **Activity** shows the current work per computer. With a single computer, it shows up to three tasks. The **Tasks** view lets you filter the task list. Use the sidebar button to hide or show the sidebar.

When connected to the cloud, the bottom left shows the last successful check. Hover over **Cloud connected** to see when your session expires. The visible workspace checks for changes every 15 seconds and checks again when you return.

During a brief outage the app keeps your last view and unsent drafts while the session remains valid. It retries the read after 3 seconds and continues its regular checks. A rate limit skips the early retry. Reconnecting never resends tasks, replies or files. Hover over the connection status for the latest failure time and type. An expired or denied login clears cloud content and unsent drafts.

Click the connection status or **⋯** at the bottom left and select **Computers** to open the same directory as **Manage** in the sidebar or **⌘5**. The menu also lets you check storage, group the sidebar by project or platform, or try the demo.

Open **⋯ → Language** at the bottom of the sidebar or use **MiceCrew → Language** in the Mac menu bar. Choose **繁體中文**, **简体中文**, **English** or **Español**. A checkmark shows the current language. Task text and reports stay in their original language.

Until you choose a language, MiceCrew uses the first supported language in your Mac or browser preferences. Explicit Hans and Hant scripts take priority over the region. Chinese defaults to Simplified for China, Singapore and Malaysia and Traditional elsewhere. If no language matches, MiceCrew uses English. The Mac app saves your choice across launches. A browser remembers it for the same local address and port.

Open **Computers** (⌘5) and choose **Add computer**. Choose a platform, give the computer a unique name, and optionally enter a project and role. Select **Add and pair** to register the computer and open pairing for 10 minutes. Follow the instructions in the same window. For another account on the same platform, repeat these steps with a different name. Each computer has a permanent ID. Use the pencil to rename a computer, or the archive icon to hide it after finishing or reassigning open work and disconnecting it. Restore it from **Archived** to keep using the same ID and history.

A green dot identifies a valid authorization for that exact computer. Last contact appears separately. The cloud overview, sidebar and task picker show paired computers by default. Select **Manage** beside **Paired computers** or press **⌘5** to see paired, pending and expired computers together. Choose **Resume pairing** to continue setup or **Reconnect** to review an expired authorization. If the pairing window has closed, select **Allow pairing for 10 minutes** before choosing **Connect** in the other app. Compare both codes and approve only your own matching request. Keep the browser open until MiceCrew confirms the connection. In local mode, use **Show local computers** to expand the cards.

For **Muse**, open **Settings → Connectors → Custom connectors**. Copy the **MCP server URL** from MiceCrew. If Muse asks for a **Client ID**, select **Copy client ID** below the URL and paste it into the form. Leave **Client Secret** blank. After you confirm the pairing code, muse.ai may ask you to sign in again. Use the same account within 3 minutes of the redirect. Wait for MiceCrew to confirm the connection. To pair a second Muse account, use another computer with the same URL and client ID. Each account gets its own authorization.

From five visible computers onward, the overview opens in list view and the task picker includes search. Filter by platform or project, and check the selected computer before sending. Computers created in local mode or on older servers stay on this Mac. On a compatible server, select **Resume pairing** and then **Register and pair** for an existing local computer. Pair one computer per platform at a time. Cloud registration only sends the ID, platform and name. Select **Update cloud name** to publish a local alias.

- **Overview** (⌘1) shows each assistant’s role, connection and latest task. Click the role below the name to edit it or the assistant’s name to see their tasks. **No update in 24h** shows open tasks with the oldest updates first.
- **Needs attention** (⌘2) brings replies and blockers together. Recording a local decision moves a task back to In progress. A local note stays on this Mac.
- **Task board** (⌘3) lets you drag local tasks between columns. Open a task to add a progress update. **History** (⌘4) keeps earlier updates. Use ⌘F to search and Esc to clear the search.
- **New chat** (⌘N) lets you choose an assistant. In local mode you can save and track work on this Mac. Sending a task requires a cloud connection. For tasks tracked from another app, reply in the original app.
- **Demo data** is a read-only preview. Select **Exit demo** to return to your own workspace. Close the last window to quit the app.

### Search and recent work

Press **⌘K** anywhere to search loaded tasks, file names, schedules, computers and history. Use the category buttons, ↑↓ to select a result, Enter to open it, or Esc to go back. **⌘F** focuses a list's own search field when available. Opening a file result selects its entry without downloading it. Search does not inspect file contents.

The home page separates tasks needing your input, expiring downloads and schedule alerts. Completed runs on the same computer and schedule share a recent item. Select the count to view run history. The count covers loaded results only.

### Reading a conversation

Use **Show more** to read a long request or reply. Recognized file reports from completed tasks show a short summary. Select **Technical details** for the original message, or **Copy full text** to copy it directly. Reports that need a reply or are blocked stay visible. Summaries are generated locally without changing the original messages. Check the file card for save and cloud cleanup status.

### Interface zoom

Use **⌘+** or **⌘=** to zoom in, **⌘−** to zoom out, and **⌘0** for actual size. **View → Interface Zoom** lets you pick a level from 75% through 150%. MiceCrew remembers your choice on this Mac when you quit or change the interface language. If the window gets narrow, open the sidebar with the top-left button or **⌘\\**. Press **⌘K** to search and Enter to open the selected result.

### Grok notifications

Pairing allows Grok to read and report tasks through MCP. Choose **Set up later** for manual or scheduled checks. For immediate notifications, open **Computers**, select **Connection** next to the paired Grok Bot, expand **Instant notifications**, select **Copy routine prompt**, and paste it into the same Grok account. Copy the webhook URL and key from that routine into MiceCrew. Keep both out of chat. The URL selects the routine and the key authenticates notifications. The notification carries only the event name, task ID and version. Check the task to verify pickup.

MCP descriptions and generated instructions stay in English in all four interface languages. Existing routines and owner text are preserved. To update a configured routine, select **Copy routine instructions** and paste into its prompt without changing its credentials.

### Sync settings

Open **Computers** with **⌘5** and select **Connection** beside the computer you want to manage. Each paired computer has its own **Sync existing tasks and schedules** switch, initially off. To receive reports, enable it and ask the assistant to register the schedule and report each run. Refresh the connector’s tools in the original app if needed. MiceCrew only receives what the assistant submits. Turning sync off keeps past reports and leaves the original schedule and MiceCrew assignments running.

### Managed schedules

Press **⌘7**. Read **Last completed** and **Next dispatch** separately. A completed run can belong to a paused schedule. Open it to see when the next task would be sent if resumed. Pausing prevents future dispatches and leaves existing tasks intact.

- **New schedule → Schedule with MiceCrew** sends your original instructions on a fixed interval. Pick a computer, choose the timing, then describe the task. New schedules default to daily at 09:00 on this Mac. An interval suggestion only takes effect if selected. Check the next dispatch time before selecting **Create schedule**. **More options** lets you rename it or change reminders. A blank name uses the first line, up to 48 characters. Your Mac can be off. The AI starts when notified or when it checks for tasks. An open run causes the next one to be skipped.
- **New schedule → Change → Ask AI to schedule in its app** sends a single setup request. Choose a paired computer with schedule sync enabled, describe the task and set the timing. Preview the English MCP instructions before selecting **Send schedule request**. The combined description must fit in 4,000 characters. Once the AI registers the schedule, check its first run in the history. Reporting requires MCP access during each run. Change or cancel the schedule in its original app.
- **New schedule → Change → Track an existing schedule** is for a routine already running in another app. Use the same timing, enable sync for the selected computer and add the reporting instructions from the schedule details to the original routine. Pausing tracking leaves that routine intact.
- Use **Needs attention** to filter alerts, or **Reply in chat** when a reply is requested. Open a schedule to view past reports, conversations and results. Downloads always require a click. Times are shown in your Mac’s time zone. Local clock times can shift across daylight saving changes.

### AI schedule requests and task notes

With attachments, **Ask AI to schedule** adds a request to your draft. Only **Send task** sends the files. Wait for the AI to confirm setup.

Use **AI schedule requests and task notes** to ask a bot to set up a schedule in its own app. Choose a frequency and time zone. Click **Add schedule prompt**. The prompt leads the task details, keeping your title intact. Select **Preview** above your text to check the full title, timing, task description and reporting instructions. You can change or remove the schedule without losing your draft. Click **Send task** to confirm. MiceCrew sends one setup request immediately. The bot needs scheduling support in its own app. A local draft keeps the request until you explicitly send it.

Open **Schedules** (⌘7) or use the Dock menu. Filter by computer and source. **Mark existing task** records a schedule on this Mac without contacting the bot. Marks are stored in `local-data/schedule-marks-v1.json` and may sync if you use iCloud Desktop. A standalone browser tab only keeps marks in session storage. To pause or stop a schedule, use the original app.

A calendar icon means schedule information is available. A request stays unconfirmed until the bot reports a status. A completed task can still have an active schedule. **Next run** is displayed in the schedule’s time zone only when explicitly reported. **Awaiting update** means the reported time has passed. The list covers available tasks and recent reports. MiceCrew cannot read every schedule in an external app.

Only the assigned bot can confirm a schedule. End a progress update with a verified report like the example below. Use `active`, `paused`, `stopped` or `failed`. The next run is optional.

```text
Schedule report | active | Every Friday 16:00 | Asia/Taipei | 2027-01-01T16:00:00+08:00
```

### Files & results

- Press **⌘6** to switch between **Downloads**, **Sent** and **Saved**. Search with **⌘K** or open **Filters** to narrow the list by platform, project or computer. Click the source under a filename to see the task. The expandable storage meter moves to the top at 80% usage.

- When signed in to a file-enabled cloud workspace, choose a registered, paired computer in **New chat** or send an existing local task. Choose or drop up to 32 files, 1 to 100,000,000 bytes each. Files stay on your Mac until confirmation. Uploads run one at a time. The task is sent only after all uploads succeed. Retry a failed upload in place or cancel to discard staged inputs. Inputs expire after 48 hours or earlier upon confirmed receipt.
- Select **Files** (⌘6) to see project storage, downloads, inputs and confirmed saves for this session. All computers share 8 GB, including reservations and pending cleanup. A warning appears at 80%. The Dock badge adds pending results to tasks needing attention.
- Results expire after 72 hours, with a warning in the last 24 hours. Choose **Download to Mac** (the down arrow in a narrow window) to save a file. There are no automatic downloads, previews or launches. Click the save status to show or hide the location, or use **Copy path** directly after verification. Deleted, pending and unconfirmed refer to cloud cleanup only. A missing file does not count as a successful download.
- Going into demo mode, signing out or restarting clears the displayed receipts. Files remain in the project’s `local-data/results/` directory. Desktop syncing through iCloud may include these files.

## 本機驗收

在專案根目錄執行以下指令。打包前先關閉 App。測試會使用暫存資料庫和模擬的雲端回應。

```sh
node --test test/mac.test.mjs desktop/local.test.mjs
./desktop/build.sh
./MiceCrew.app/Contents/MacOS/MiceCrew --verify-ui
./MiceCrew.app/Contents/MacOS/MiceCrew --verify-ui --english
./MiceCrew.app/Contents/MacOS/MiceCrew --verify-ui --simplified
```
