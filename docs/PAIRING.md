# Connect a bot · 配對與驗收

Open **Computers**, register a computer and select **Pair**. Allow pairing for that computer before choosing **Connect** in the assistant app. If you started too early, use the retry link on the authorization page. Leave the page open until authorization finishes. In the intended assistant account, add the displayed remote MCP URL using OAuth with dynamic client registration. The connection window is ten minutes. Compare both five-minute codes before approving. Pair one account at a time, especially when two computers share a provider.

Send one harmless task asking for only **MICE-OK**. Ask that assistant to check its inbox, claim the task and report. Check the computer name and result on the board. Check other accounts for isolation. Only then test automatic pickup separately using supported events or a scheduled inbox check. A green dot shows authorization, not a running assistant. Disconnect unused computers and stop routines in their original apps.

For Grok Bot, pairing enables inbox checks. Open the computer’s connection settings to set up optional instant notifications. Reuse the matching webhook routine, copy the URL and key from that same routine into MiceCrew, and keep both out of chat. A notification carries only the event, task ID and version. Check the task for actual pickup.

The four platform profiles are integration targets. Availability depends on each account, callback URL and client capabilities. This build has not been tested end to end with four live platforms. Never broaden the callback allowlist just to connect a client.

## 同平台的多個帳號

1. 第一個 Dot 帳號可直接使用預設的 ChatGPT Dot。第二個帳號請選「新增電腦」，平台同樣選 ChatGPT Dot。為每台取不同名稱，例如「Dot 個人」和「Dot 工作」。
2. 新電腦先保存在這台電腦。按「加入雲端」才會登記該台的 ID、平台與名稱。改本機別名後，只有按「同步名稱到雲端」才會更新雲端名稱。專案、分工與私人筆記留在本機。
3. 同平台一次開放一台配對。請用正確的帳號登入原服務，可用不同的瀏覽器使用者設定檔區隔。先完成第一台的配對與收件測試，再配對下一台。每台都要各自設定通知或排程。
4. 每台有固定 ID，改名不改變任務歸屬。撤銷一台的授權不影響另一台。封存前先處理未結案任務並結束配對、解除授權。封存會保留歷史資料。

## 配對與首次測試

在「電腦管理」選擇目標電腦，按「配對」並開放配對 10 分鐘，到該助理原 App 新增 Remote MCP，選 OAuth、自動註冊（DCR）。若提早按了 Connect，開放配對後可回授權頁按「已開放，重試連線」。請保留授權頁到配對完成。只有自己剛發起連線且兩邊的配對碼完全相同才按確認，配對碼 5 分鐘有效。每台電腦只配一個帳號，同平台可新增多台。實際回呼網址、帳號政策或方案如有差異可能需要調整。請勿為了相容性放行任意回呼網址。

目前程式內有 Meta Muse、Claude Duet、Grok Bot 和 ChatGPT Dot 的設定。請先確認所用帳號可新增自訂 Remote MCP、使用符合允許清單的 OAuth 回呼，並能主動查收或設定通知。功能會受平台、帳號和地區限制。這些是相容性目標，本版未在四家正式帳號逐一驗收。

先測主動查收。從工作台派「Report only MICE-OK. Do not use other services or files.」，到剛配對的助理請它查收、接單並回報。確認結果與電腦名稱正確，再依平台能力啟用通知或定期查收。有支援的 Grok Routine 可在工作台填入對應的 Webhook 資訊，請勿貼到聊天或公開回報。排程只會建立任務，無法保證原 App 立刻喚醒。

共同指令在該台電腦的連線設定內。助理使用 `inbox`、`claim`、`report` 處理自己的任務。附件傳輸見 [附件說明](../ATTACHMENTS.md)。要同步原 App 已存在的工作，請在「電腦管理」選擇該台電腦並開啟「同步既有任務與排程」，再請助理用 `track_existing` 及固定代號更新。只有助理看得到且實際回報的內容會出現。撤回任務無法強制中止原 App 已在執行的動作。解除配對後如要停止排程，請一併停用原 App 的例行工作。

### Dot 驗收

如果帳號支援事件，配對後請在 Dot 內訂閱這個 MCP 的 `task.ready`，收到事件時讀取 `inbox`、領取指定任務並回報結果。從工作台只派一筆「Report only DOT-OK. Do not use other services or change any files.」。確認沒有手動提醒 Dot 時，工作台能收到完成狀態與結果。若只在請 Dot 主動查收後才完成，能確認的是收件和回報，仍需檢查自動通知。新增帳號時再測另一台的收件匣是否保持獨立。
