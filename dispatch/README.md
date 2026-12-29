# 用本機 AI 派工給 MiceCrew

## Local owner tools · 本機設定

Complete [self-hosting](../docs/SELF_HOST.md), sign in and verify your owner session. From the project root, preview either a standard MCP client configuration or a Codex CLI command. These commands only print local configuration. The output includes your local path and Worker hostname. Keep it private.

```sh
npm run --silent mcp:config
npm run --silent mcp:config -- --codex
```

設定程式不會自動改任何 AI 客戶端。選用第一行輸出的 JSON 合併進支援 stdio 的客戶端，或審閱後自行執行第二行印出的 Codex 指令。請先確認同名工具、專案範圍和授權方式。管理端名為 `micecrew_local`，沿用本機使用者的權限。每台收件 Bot 分別透過遠端 `/mcp` 配對，請勿將管理端交給收件 Bot。開啟新對話後，先請它只列出機器，不傳送任務。

Windows 上若 PowerShell 限制 npm 指令碼，可以使用 `npm.cmd`。`--codex` 印出的 Windows 指令適用於 PowerShell。先確認客戶端可以找到 `cloudflared.exe`。附件目錄需在私人 NTFS 磁碟上，請參考 [Windows 設定](../docs/WINDOWS.md#繁體中文)。

## 定時工作

見[排程中心使用說明](../SCHEDULES.md)。新排程由 MiceCrew 定時派工，原 App 已有的排程選監看。兩種方式擇一。單獨勾選摘要同步不會啟動定時派工。

## 可以直接這樣說

> Use MiceCrew to assign three independent tasks to my default Dot. Ask it to research competitors, pricing and risks separately. Report which assignments were accepted.

> Review my open tasks. Answer pending questions if this conversation already contains the decision. List the questions that still need me.

> Summarize the latest competitor report from Dot and list the attachments. Save only the PDF to my computer.

同一平台有多個帳號時，請用工作台上的機器名稱。程式會以固定 ID 投遞。指定的機器沒配對、已封存或授權過期時，該筆會失敗，不會換帳號。

## 哪些事會自動發生

- 已入列代表工作台收到了任務。主動通知有效時，工作台會嘗試通知相應的助理。開始執行和完成要看對方的接單與回報。訂閱失效時，對方可能需要主動查收。
- 回報會同步到工作台。之後在另一個對話問進度也能查到。每次可等候更新最多 40 秒，可接續查詢。結束對話後不會在背景持續跑本機 AI。
- 一批最多 10 筆，逐筆回報。部分失敗時，成功的任務會保留。重送同一筆用同一個 `request_id`，不替換原任務的附件。新工作用新 ID。回覆與撤回會檢查版本，避免蓋掉剛收到的更新。撤回無法保證中止對方已執行的外部操作。

## 附件

只有啟用 R2 的工作台能傳輸檔案。

- 文字附件可由 AI 直接建立。傳送現有檔案時，可請有檔案權限的本機 AI 把指定檔案複製進專案根目錄下的 `local-data/outbox/`。派工工具只從這個資料夾讀取指定的普通檔案，送出後本機原檔仍在。
- 每個檔案上限 100 MB，每筆派工最多帶 32 份附件。沿用雲端合計 8 GB 的限制。給助理的檔案在對方驗收後提早移除，最久保留 2 天。成果最久保留 3 天。
- **不會自動下載。** 要求存檔後，檔案存到專案根目錄下 `local-data/results/` 的獨立子目錄。寫入後重讀並驗證大小與 SHA-256，通過才要求移除雲端副本。若顯示 `pending` 或 `unconfirmed`，本機已存好，雲端清理仍待確認。

## 存取範圍與疑難排解

若給予使用者層級權限，其他專案的對話也可能透過下列 15 個工具讀取工作台與派工。這包含回覆、撤回和取回成果。開啟不熟悉的專案時，可在客戶端停用 `micecrew_local`。這個 MCP 沒有配對、調整登入規則、讀取金鑰、部署或執行 shell 的工具。

| 操作 | 工具 |
|---|---|
| 查看排程、異常、歷次成果 | `list_schedules`、`schedule_runs` |
| 定時派工或監看原平台排程 | `create_schedule`、`update_schedule`、`set_schedule_state` |
| 列出機器與待傳附件 | `list_machines`、`list_outbox` |
| 單筆和批次派工 | `assign_task`、`assign_batch` |
| 找任務、查進度與等候更新 | `list_tasks`、`get_task`、`wait_task` |
| 答覆與撤回 | `reply_task`、`cancel_task` |
| 取回指定成果 | `download_result` |

工具由客戶端在本機啟動，沿用本機的 Cloudflare Access 登入，沒有新增對外監聽的連接埠。若提示憑證失效，請在「MiceCrew」重新登入。若舊對話找不到工具，開新對話或重開客戶端。工具確認方式遵循各客戶端設定。

程式放在專案根目錄下的 `dispatch/`。在該目錄執行 `npm test` 可跑離線測試，`node smoke.mjs` 會查詢正式工作台並預覽派工，不送出任務。若移動整個專案，需更新每個已設定的客戶端啟動路徑。
