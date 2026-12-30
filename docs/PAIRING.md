# Connect a bot · 配對與驗收

1. Sign in to your cloud workspace and open **Computers → Add computer**. Choose a platform, give the computer a unique name and select **Add and pair**. This registers the computer ID, platform and name and opens pairing for 10 minutes. Projects and roles stay on your device.
2. Copy the **MCP server URL** from the same window. Follow the instructions for the assistant app, using OAuth with dynamic client registration if offered. If MiceCrew is already listed, select **Connect**. If you started too early, use the retry link on the authorization page.
3. Compare the computer name, ID and code on both screens. Approve only a matching request you initiated. The code is valid for 5 minutes. Keep the page open until MiceCrew confirms the connection.

If interrupted, select **Resume pairing** beside the saved computer. Reopen the pairing window if it has expired. Select **Reconnect** on a computer with expired access to review the changes before revoking the old grant. Your tasks are kept. Notifications and sync need to be set up again.

### Two Muse accounts

Use one computer per account. In Muse, open **Settings → Connectors → Custom connectors**. Paste the URL ending in `/mcp` into **MCP server URL**. If Muse asks for a **Client ID**, select **Copy client ID** below the URL in MiceCrew. Leave **Client Secret** blank. The ID identifies the connector. Both accounts can use the same URL and ID, and each needs its own approval.

After approval, muse.ai may ask you to sign in again. Use the same Muse account within 3 minutes of the redirect. Wait for **Connected** in MiceCrew. Then switch accounts in Muse and repeat **Add computer → Meta Muse** with a different name, or resume an existing second computer. Only one pairing can be open per platform.

### Check delivery

Send one harmless task asking for only **MICE-OK**. Ask that assistant to check its inbox, claim the task and report. Check the computer name and result on the board. Check other accounts for isolation. Only then test automatic pickup separately using supported events or a scheduled inbox check. A green dot shows authorization, not a running assistant. Disconnect unused computers and stop routines in their original apps.

For Grok Bot, pairing enables inbox checks. Open the computer’s connection settings to set up optional instant notifications. Reuse the matching webhook routine, copy the URL and key from that same routine into MiceCrew, and keep both out of chat. A notification carries only the event, task ID and version. Check the task for actual pickup.

The four platform profiles are integration targets. Availability depends on each account, callback URL and client capabilities. This build has not been tested end to end with four live platforms. Never broaden the callback allowlist just to connect a client.

## 同平台的多個帳號

1. 在雲端工作台按「電腦管理 → 新增電腦」，選平台、取名，再按「新增並配對」。每個帳號各用一台。第 2 個帳號選相同平台，取另一個名稱，例如「Muse 個人」和「Muse 工作」。
2. 工作台會自動登記電腦代號、平台與名稱，並開放配對 10 分鐘。專案、分工與私人筆記保留在本機。日後改本機別名，只有按「同步名稱到雲端」才會更新雲端名稱。
3. 同平台一次開放一台配對。請用正確的帳號登入原服務，可用不同的瀏覽器使用者設定檔區隔。先完成第一台的配對與收件測試，再配對下一台。每台都要各自設定通知或排程。
4. 每台有固定 ID，改名不改變任務歸屬。撤銷一台的授權不影響另一台。封存前先處理未結案任務並結束配對、解除授權。封存會保留歷史資料。

## 配對與首次測試

從配對頁複製 **MCP 伺服器網址**，按畫面教學在原 App 新增連接器。若需選擇驗證方式，請選 OAuth 自動註冊（DCR）。如果已經有 MiceCrew 連接器，直接按 Connect。核對電腦名稱、代號和配對碼，只確認自己剛發起且兩邊資料一致的請求。配對碼 5 分鐘有效。請保留授權頁直到工作台顯示「已連上」。

**使用兩個 Muse 帳號**時，在 Muse 的 **Settings → Connectors → Custom connectors** 將結尾為 `/mcp` 的網址貼到 **MCP server URL**。如需 **Client ID**，按工作台的「複製用戶端編號」，**Client Secret 留空**。編號用來辨識 Muse 連接器。兩個帳號共用網址和編號，各自授權。確認配對碼後，muse.ai 可能要求再次登入。請在跳轉後 3 分鐘內用同一個 Muse 帳號登入。等第一台顯示「已連上」，再切換 Muse 帳號配對第二台。

已經取好名字的電腦可在「電腦管理」直接按「繼續配對」。若時間已過，按「開放配對 10 分鐘」。若授權過期，按「重新連線」可先查看說明再決定是否解除舊授權。

目前程式內有 Meta Muse、Claude Duet、Grok Bot 和 ChatGPT Dot 的設定。請先確認所用帳號可新增自訂 Remote MCP、使用符合允許清單的 OAuth 回呼，並能主動查收或設定通知。功能會受平台、帳號和地區限制。這些是相容性目標，本版未在四家正式帳號逐一驗收。

先測主動查收。從工作台派「Report only MICE-OK. Do not use other services or files.」，到剛配對的助理請它查收、接單並回報。確認結果與電腦名稱正確，再依平台能力啟用通知或定期查收。有支援的 Grok Routine 可在工作台填入對應的 Webhook 資訊，請勿貼到聊天或公開回報。排程只會建立任務，無法保證原 App 立刻喚醒。

共同指令在該台電腦的連線設定內。助理使用 `inbox`、`claim`、`report` 處理自己的任務。附件傳輸見 [附件說明](../ATTACHMENTS.md)。要同步原 App 已存在的工作，請在「電腦管理」選擇該台電腦並開啟「同步既有任務與排程」，再請助理用 `track_existing` 及固定代號更新。只有助理看得到且實際回報的內容會出現。撤回任務無法強制中止原 App 已在執行的動作。解除配對後如要停止排程，請一併停用原 App 的例行工作。

### Dot 驗收

如果帳號支援事件，配對後請在 Dot 內訂閱這個 MCP 的 `task.ready`，收到事件時讀取 `inbox`、領取指定任務並回報結果。從工作台只派一筆「Report only DOT-OK. Do not use other services or change any files.」。確認沒有手動提醒 Dot 時，工作台能收到完成狀態與結果。若只在請 Dot 主動查收後才完成，能確認的是收件和回報，仍需檢查自動通知。新增帳號時再測另一台的收件匣是否保持獨立。
