// Keep UI copy separate from task text, role descriptions and agent reports.
// In the Mac app the initial language comes from UserDefaults. Browser tabs
// remember their choice for the lifetime of the local server's origin.
const windowsUI = /^win/i.test(
  navigator.userAgentData?.platform || navigator.platform || "",
);
const shortcut = (key) => (windowsUI ? "Alt+" : "⌘") + key;
const initialLanguage =
  window.miceCrewLanguage ?? localStorage.getItem("micecrew.language");
const catalogs = { "zh-Hans": simplifiedChinese, es: spanish };
const supportedLanguages = ["zh-Hant", "en", ...Object.keys(catalogs)];
function preferredLanguage(saved, preferences) {
  if (supportedLanguages.includes(saved)) return saved;
  for (const tag of preferences) {
    const [base, scriptOrRegion] = String(tag).toLowerCase().split(/[-_]/);
    if (base === "es" || base === "en") return base;
    if (base === "zh")
      return ["hans", "cn", "sg", "my"].includes(scriptOrRegion)
        ? "zh-Hans"
        : "zh-Hant";
  }
  return "en";
}
let language = preferredLanguage(
  initialLanguage,
  navigator.languages?.length ? navigator.languages : [navigator.language],
);
// Format only built-in labels, before inserting task titles or account names.
function platformCopy(template, locale) {
  if (!windowsUI) return template;
  const label = template.replaceAll("⌘C", "Ctrl+C").replaceAll("⌘", "Alt+");
  if (locale === "es") return label;
  if (locale === "zh-Hans") return label.replace(/ ?\bMac\b ?/g, "电脑");
  if (locale === "en")
    return label
      .replaceAll("On Mac", "On this PC")
      .replaceAll("on Mac", "locally")
      .replaceAll("Mac time", "local time")
      .replaceAll("to Mac", "to this PC")
      .replace(/\bMac\b/g, "PC");
  return label
    .replaceAll("這台 Mac", "這台電腦")
    .replaceAll(" Mac 上", "本機上")
    .replaceAll(" Mac", "電腦")
    .replaceAll("Mac ", "電腦");
}
const locales = {
  "zh-Hant": "zh-TW",
  "zh-Hans": "zh-CN",
  en: "en-US",
  es: "es",
};
const locale = () => locales[language];
// The HTML title is the product name in all interface languages.
const productName = document.title;
// Match the English menu and field labels the user will see in each service.
const connectorFields = {
  muse: { path: "Settings → Connectors → Custom connectors", field: "MCP server URL" },
  duet: { path: "Customize → Connectors → Add → Custom → Web", field: "Remote MCP server URL" },
  grok: { path: "Connect apps → Add a custom connector → Remote HTTPS", field: "Server URL" },
  dot: { path: "Plugins → ＋ → Add custom MCP server", field: "Connection" },
};
const messages = {
  schedules: ["排程", "Schedules"],
  schedule: ["排程", "Schedule"],
  composeTools: ["附件與任務選項", "Files and task options"],
  newChat: ["新對話", "New chat"],
  sideSearch: ["搜尋", "Search"],
  sideFiles: ["檔案", "Files"],
  sideTasks: ["任務", "Tasks"],
  sideGroup: ["電腦分組", "Group by"],
  sideManage: ["管理", "Manage"],
  pairedComputers: ["已授權電腦", "Paired computers"],
  moreRecents: ["顯示更多", "Show more"],
  fewerRecents: ["顯示較少", "Show less"],
  scheduleRequest: ["交辦排程", "Request a schedule"],
  requestFromAI: ["請 AI 排程", "Ask AI to schedule"],
  scheduleWithFiles: [
    "按「加入排程指令」會先回到草稿。確認派工後，附件和要求會一起送給 AI。請等 AI 回覆是否已排好。",
    "Add the schedule prompt to return to your draft. Sending the task sends the files and request together. Wait for the AI to confirm the schedule.",
  ],
  markTask: ["標記現有任務", "Mark existing task"],
  markSchedule: ["標記排程", "Mark schedule"],
  editMark: ["編輯本機標記", "Edit local mark"],
  scheduleEmpty: ["還沒有排程紀錄", "No schedules recorded yet"],
  scheduleStart: [
    "這裡不會自動匯入其他 App 的排程。已有的任務可以手動標記，也能交辦新的排程要求。",
    "Schedules in other apps are not imported automatically. Mark an existing task or request a new schedule.",
  ],
  scheduleScope: [
    "只列出目前工作台能讀到的任務。時間與狀態以標記或 Bot 回報為準。",
    "Includes tasks available in this workspace. Times and states come from marks or bot reports.",
  ],
  scheduleInfo: ["排程狀態怎麼判斷？", "What is tracked?"],
  scheduleExplain: [
    "「待確認」代表已提出要求。「Bot 回報」顯示助理最後一次明確回報的排程狀態。「本機標記」由你記錄。工作台無法直接讀取原 App 的排程清單，定時查收也不代表每一筆任務都會重跑。",
    `Requested means you asked for a schedule. Bot reports show the last explicit status an assistant supplied. Local marks are your notes. ${productName} cannot see an app’s schedule list. Checking for tasks regularly does not make each task recurring.`,
  ],
  scheduleSearch: ["搜尋排程", "Search schedules"],
  scheduleNone: ["沒有符合條件的排程", "No matching schedules"],
  scheduleTaskSearch: ["搜尋要標記的任務", "Search for a task to mark"],
  scheduleMode: ["排程來源", "Schedule source"],
  schedReported: ["Bot 回報", "Bot report"],
  schedRequested: ["待確認", "Requested"],
  schedUnconfirmed: ["未確認", "Unconfirmed"],
  schedLocal: ["本機標記", "Local mark"],
  schedSession: ["分頁標記", "Tab mark"],
  schedDraft: ["尚未派出", "Not sent"],
  schedActive: ["已啟用", "Active"],
  schedPaused: ["已暫停", "Paused"],
  schedStopped: ["已停止", "Stopped"],
  schedFailed: ["設定失敗", "Setup failed"],
  scheduleState: ["排程狀態", "Schedule status"],
  schedNext: ["下次執行", "Next run"],
  schedNoNext: ["尚未提供", "Not provided"],
  schedOld: ["等待新回報", "Awaiting update"],
  schedReportedAt: ["回報於 {time}", "Reported {time}"],
  schedHistory: [
    "目前只顯示此工作台可讀取的任務。取消任務或移除標記不會停止原 App 排程。",
    "Only tasks available to this workspace are shown. Canceling a task or removing a mark does not stop an external schedule.",
  ],
  schedSave: ["儲存標記", "Save mark"],
  schedAdded: ["已儲存排程標記", "Schedule mark saved"],
  schedRemove: ["移除標記", "Remove mark"],
  schedRemoveReq: ["移除排程指令", "Remove schedule prompt"],
  schedRemoved: [
    "已移除標記，原 App 的排程不受影響。",
    "Mark removed. The original app is unchanged.",
  ],
  scheduleSaveFailed: [
    "無法儲存排程標記，請檢查資料夾權限後再試。",
    "Couldn’t save the schedule mark. Check folder access and retry.",
  ],
  scheduleLoadFailed: [
    "無法讀取本機排程標記，請檢查資料夾權限。",
    "Couldn’t load schedule marks. Check folder access.",
  ],
  scheduleField: ["重複頻率", "Repeat"],
  scheduleTime: ["時間", "Time"],
  scheduleZone: ["時區", "Time zone"],
  scheduleWeekday: ["星期", "Day of week"],
  scheduleDay: ["日期", "Day of month"],
  scheduleInterval: ["間隔", "Interval"],
  scheduleCustom: ["自訂頻率", "Custom frequency"],
  exampleRepeat: [
    "例如，每隔一週的週五下午 3 點",
    "For example, every other Friday at 3 pm",
  ],
  schedDaily: ["每天", "Daily"],
  schedWeekdays: ["週一至週五", "Mon–Fri"],
  schedWeekly: ["每週", "Weekly"],
  schedMonthly: ["每月", "Monthly"],
  schedCustom: ["自訂", "Custom"],
  schedInterval: ["固定間隔", "At intervals"],
  everyMinutes: ["每 {n} 分鐘", "Every {n} min"],
  everyHours: ["每 {n} 小時", "Every {n} hours"],
  everyHour: ["每小時", "Hourly"],
  eachDay: ["每月 {n} 日", "Monthly on day {n}"],
  eachWeekday: ["每週{day}", "Every {day}"],
  scheduleApply: ["加入排程指令", "Add schedule prompt"],
  scheduleUpdate: ["更新排程指令", "Update schedule prompt"],
  scheduleWillSend: [
    "排程指令會放在說明開頭，保留你的標題。確認派工後會立即請 Bot 設定排程。",
    "The instruction comes first in the details. Your title stays intact. Sending asks the bot to set up the schedule now.",
  ],
  localScheduleWillSend: [
    "這項排程要求會存進任務說明。日後確認派工時才會傳給 Bot。",
    "The request stays in the task description until you explicitly send it to a bot.",
  ],
  scheduleMarkHint: [
    "僅記在這台 Mac。修改或移除標記都不會通知 Bot，也不會更動原 App 的排程。",
    "Saved on this Mac only. Changes do not notify the bot or affect its schedule.",
  ],
  browserMarkHint: [
    "只記在目前的瀏覽器分頁，關閉分頁後不保留。原 App 的排程不受影響。",
    "Saved only in this browser tab. Closing the tab clears the mark. The original app is unchanged.",
  ],
  scheduleInvalid: [
    "請確認時間、頻率和時區。自訂頻率請勿使用分隔線或換行。",
    "Check the time, frequency and time zone. Avoid vertical bars and line breaks in a custom frequency.",
  ],
  schedulePreview: ["預覽任務標題與說明", "Preview title and details"],
  schedPreviewShort: ["預覽全文", "Preview"],
  closePreview: ["收合", "Collapse"],
  schedPrompt: [
    "請在原 App 設定排程，按指定時間執行這項任務。",
    "Set up this task in the original app to run on the following schedule.",
  ],
  schedConfirm: [
    "若無法設定，請說明原因。確認排程已啟用後，才在進度回報最後一行寫上",
    "If setup is unavailable, explain why. Only after verifying activation, end the progress report with",
  ],
  scheduleLong: [
    "加入排程要求後，說明超過 4,000 字。請縮短內容。",
    "The description exceeds 4,000 characters with the request. Shorten it before sending.",
  ],
  confirmSchedule: [
    "請先核對排程與電腦，再點「確認派工」。",
    "Check the schedule and computer, then click Send task.",
  ],
  schedulePendingHint: [
    "立即交辦設定要求，等 Bot 回報後才會顯示啟用狀態。",
    "Requests setup now. Activation requires a bot report.",
  ],
  schedReqLine: ["排程要求", "Schedule request"],
  schedInstruction: [
    "請在原 App 設定此排程。如無法設定，請說明原因。成功後請在進度回報最後一行寫上",
    "Please schedule this in the original app. If unavailable, explain why. On success end your progress report with",
  ],
  schedNoGuess: ["未提供排程資訊", "No schedule information"],
  schedSourceDetail: [
    "最後回報的狀態可能已變更。要暫停或停止，請到原 App 操作。",
    "The last reported status may have changed. Pause or stop a schedule in the original app.",
  ],
  schedTask: ["任務", "Task"],
  schedPlan: ["要求的排程", "Requested schedule"],
  schedNew: ["新增排程要求", "New schedule request"],
  schedShow: ["排程詳情", "Schedule details"],
  schedOwnerMark: ["加上本機標記", "Add local mark"],
  schedTabMark: ["加上分頁標記", "Add tab mark"],
  schedEditTab: ["編輯分頁標記", "Edit tab mark"],
  schedAll: ["所有來源", "All sources"],
  schedRequestedHelp: [
    "這是任務附帶的設定要求。Bot 還沒回報是否已設定。",
    "This task includes a setup request. The bot has not confirmed it yet.",
  ],
  schedExpand: ["查看排程要求全文", "View full schedule request"],
  schedTimeHint: [
    "請輸入有效的 24 小時制時間。",
    "Enter a valid 24-hour time.",
  ],
  schedActionDraft: ["編輯草稿排程", "Schedule current draft"],
  schedExample: [
    "如果 Bot 能回報進度，可以請它在最後一行用這種格式說明已確認的排程。最後一欄可省略。",
    "If a bot can send progress updates, ask it to end a report with a verified schedule like this. The last field is optional.",
  ],
  schedReportExample: ["格式範例", "Example format"],
  schedAddedTask: ["任務狀態", "Task status"],
  schedReportRaw: ["查看原始回報", "View original report"],

  quickActions: ["快速操作", "Quick actions"],
  greeting: ["今天想完成什麼？", "What would you like to get done?"],
  promptLabel: ["輸入任務內容", "Task instructions"],
  promptHint: [
    "描述任務，或把檔案拖到這裡",
    "Describe a task or drop files here",
  ],
  promptSimple: ["描述你想交辦的任務", "Describe the task"],
  promptLocal: [
    "記下要做的事，僅儲存在這台 Mac",
    "Write a task to save on this Mac",
  ],
  recents: ["最近任務", "Recents"],
  recentRuns: ["{n} 次", "{n} runs"],
  recentRunLabel: [
    "{title}，已載入 {n} 次完成紀錄，查看排程",
    "{title}, {n} completed runs loaded. View schedule",
  ],
  runHistoryLink: [
    "查看這個排程的執行紀錄",
    "View run history for this schedule",
  ],
  runContext: ["這是排程的單次結果", "This is a scheduled result"],
  jumpTo: ["選擇電腦", "Choose computer"],
  dispatchRecipient: ["派給誰？", "Assign to"],
  quickSend: ["派給 {name}（Enter）", "Send to {name} (Enter)"],
  quickSave: ["儲存到本機（Enter）", "Save on Mac (Enter)"],
  quickReply: ["回覆 {name}…", "Reply to {name}…"],
  followUp: ["繼續和 {name} 對話…", "Continue with {name}…"],
  memoryHint: ["AI 可能忘記先前對話", "AI may forget earlier messages"],
  memoryHelp: [
    "助理會收到原任務、最近一次回報和你的新訊息。重要細節可以再提醒一次。",
    "The assistant receives the task, its latest update and your new message. Repeat important details if needed.",
  ],
  followUpKey: [
    "送出後，這項任務會回到進行中。",
    "Sending a message reopens this task.",
  ],
  sendingReply: ["傳送中…", "Sending…"],
  checkUnsent: [
    "尚未確認送出的訊息已放回輸入框。請核對對話後再送出。",
    "Unconfirmed messages are back in the composer. Check the conversation before resending.",
  ],
  replyKey: [
    "Enter 送出，Shift + Enter 換行",
    "Enter to send, Shift + Enter for a new line",
  ],
  localKey: [
    "Enter 儲存到本機，Shift + Enter 換行",
    "Enter to save locally, Shift + Enter for a new line",
  ],
  advanced: ["編輯標題與說明", "Edit title and details"],
  attach: ["加入附件", "Add files"],
  pairedOnly: ["先選擇已授權的電腦", "Choose a paired computer first"],
  localDestination: ["只存本機", "Save locally"],
  remoteDestination: ["派給 AI", "Send to AI"],
  chooseLocal: ["選擇本機電腦", "Choose a local computer"],
  notAssigned: [
    "只會儲存在這台 Mac，不會派給 AI。",
    "Saved on this Mac only. Nothing is sent to an assistant.",
  ],
  confirmWithFiles: [
    "請按「確認派工」送出附件。",
    "Click Send task to include the files.",
  ],
  changeRecipient: [
    "原電腦已無法使用，請重新選擇。",
    "This computer is no longer available. Choose another one.",
  ],
  viewAllActivity: ["查看全部", "View all"],
  taskInfo: ["任務詳情與操作", "Task details and actions"],
  priorDraft: [
    "已保留未送出的內容，請確認電腦。",
    "Your unsent draft is here. Check the recipient.",
  ],
  pendingReport: ["等待助理回報進度。", "Waiting for the next update."],
  unsentVersion: [
    "任務已更新。請先看最新進度，再確認回覆。",
    "This task changed. Check the latest update before replying.",
  ],
  confirmLatest: ["已看過更新", "Reviewed"],
  noLongerListed: [
    "這筆任務已不在目前清單中。",
    "This task is no longer in the current list.",
  ],
  taskEnded: [
    "狀態已更新，暫時無法回覆。你可以複製或捨棄草稿。",
    "The status changed. You can copy or discard this unsent draft.",
  ],
  dropReply: ["捨棄草稿", "Discard draft"],
  localEntry: ["本機紀錄", "Local note"],
  copyText: ["複製內容", "Copy text"],
  copyOriginal: ["複製全文", "Copy full text"],
  showFullMessage: ["展開全文", "Show more"],
  technicalDetails: ["技術細節", "Technical details"],
  imageReturned: ["已回傳 {type} 圖片", "{type} image returned"],
  copiedText: ["已複製內容", "Text copied"],
  limitText: [
    "內容超過 {n} 字，請縮短後再送出。",
    "Shorten your message to {n} characters before sending.",
  ],
  discardDraft: [
    "切換示範會清除尚未送出的內容和附件，確定繼續？",
    "Switching to the demo clears unsent text and files. Continue?",
  ],
  noWorkYet: ["還沒有任務", "No tasks yet"],
  startLocal: ["新增本機任務", "Create a local task"],
  chooseMenu: ["選擇電腦和儲存方式", "Choose a computer and destination"],
  hideSidebar: ["收合側邊欄", "Hide sidebar"],
  showSidebar: ["展開側邊欄", "Show sidebar"],
  extras: ["設定 · Language", "Settings · 語言"],
  synced: ["{time} 更新", "Updated {time}"],
  activity: ["電腦動態", "Activity"],
  homeView: ["總覽顯示方式", "Overview view"],
  focusWaiting: ["有 {n} 件任務等你處理", "{n} tasks need your attention"],
  focusWaitingOne: ["有 1 件任務等你處理", "1 task needs your attention"],
  focusWorking: ["有 {n} 件任務進行中", "{n} tasks in progress"],
  focusWorkingOne: ["有 1 件任務進行中", "1 task in progress"],
  focusQueued: ["有 {n} 件任務待辦", "{n} tasks to do"],
  focusQueuedOne: ["有 1 件任務待辦", "1 task to do"],
  focusFree: ["目前沒有待辦任務", "No open tasks"],
  focusDone: ["今天已完成 {n} 件任務", "{n} tasks completed today"],
  focusDoneOne: ["今天已完成 1 件任務", "1 task completed today"],
  focusNew: ["建立第一個任務", "Create your first task"],
  localOnlyView: ["本機模式", "Local mode"],
  remainingToday: ["今日完成 {n} 件", "Done today · {n}"],
  viewRest: ["另有 {n} 件未結案", "Other open tasks · {n}"],
  taskTotal: ["共 {n} 件任務", "Tasks · {n}"],
  doneToday: ["今天完成", "Done today"],
  pendingShort: ["{n} 份成果待下載", "Results to save · {n}"],
  lightStorage: ["空間", "Storage"],
  taskScope: ["篩選任務狀態", "Filter task status"],

  grantHint: [
    "綠點代表這台電腦的授權有效。最近聯絡時間依助理回報顯示。",
    "Green indicates a valid authorization. Last contact is shown separately.",
  ],
  grantedTitle: ["已授權", "Paired"],
  grantCount: ["已授權 {n} 台", "Paired · {n}"],
  grantLegend: ["綠點代表授權有效", "Green means authorized"],
  grantEmpty: ["目前沒有已授權的電腦", "No authorized computers yet"],
  grantStart: [
    "完成配對後，電腦就會出現在工作總覽。既有任務仍可在看板查看。",
    "Paired computers appear here. Existing tasks are still available on the board.",
  ],
  allOnBoard: ["查看全部任務", "View all tasks"],
  showLocalCards: ["顯示本機電腦", "Show local computers"],
  hideLocalCards: ["收合本機電腦", "Hide local computers"],
  onlyGranted: ["只顯示已授權的電腦", "Show paired only"],
  moreTargets: ["包含未連線的電腦（{n}）", "Include disconnected computers ({n})"],
  noReadyTargets: [
    "尚未配對。可先在「電腦管理」新增電腦。",
    "No paired computers. Add a computer in Computers first.",
  ],
  newConnection: ["新增連線", "New connection"],
  pairStepOpen: ["開放配對", "Allow pairing"],
  pairStepConnect: ["前往連線", "Connect in app"],
  pairFirst: ["先開放配對，再到 {app} 連線", "Allow pairing before connecting in {app}"],
  pairOneAccount: [
    "請登入要配給「{name}」的帳號。同平台的帳號共用下方網址，每個帳號各配一台。完成後再切換帳號，配對下一台。",
    "Sign in to the account for {name}. All accounts on this platform use the same URL. Finish pairing this computer before switching accounts to pair the next one.",
  ],
  pairContinue: ["繼續配對 {name}", "Continue pairing {name}"],
  pairNext: ["配對 {name}", "Pair {name}"],
  pairConnectNow: ["現在到 {app} 連線", "Connect in {app} now"],
  pairAppHelp: [
    "確認登入的是「{name}」要用的帳號。依下方步驟新增連接器，已有 MiceCrew 就直接按 Connect。保留授權頁，回來核對配對碼。",
    "Check that you’re signed in to the account for {name}. Add the connector below or select Connect if MiceCrew is already listed. Keep the authorization page open and return here to compare codes.",
  ],
  pairServerURL: ["MCP 伺服器網址", "MCP server URL"],
  connectionData: ["連線資料", "Connection details"],
  connectionOptions: ["權限與設定", "Permissions and settings"],
  pairingGuide: ["配對教學", "Pairing guide"],
  mcpUrl: ["MCP 網址", "MCP URL"],
  clientLabel: ["用戶端編號", "Client ID"],
  copyValue: ["複製", "Copy"],
  cloudLabel: ["雲端名稱", "Cloud name"],
  museGuideTitle: ["Muse 的 MCP 網址、用戶端編號與配對教學", "Muse MCP URL, client ID and pairing guide"],
  museAccount: [
    "請登入「{name}」要用的 Muse 帳號。用戶端編號讓 MiceCrew 辨識 Muse 連接器。各帳號共用網址和編號，一次配對一台。",
    "Sign in to Muse with the account for {name}. The client ID identifies the Muse connector to MiceCrew. All Muse accounts share the URL and ID. Pair one at a time.",
  ],
  museClientId: ["用戶端編號（Client ID）", "Client ID"],
  copyMuseClientId: ["複製用戶端編號", "Copy client ID"],
  museClientUnavailable: ["暫時無法取得編號", "Client ID unavailable"],
  museClientHelp: [
    "若有 Client ID 欄位，貼上編號。用戶端密鑰（Client Secret）留空。",
    "If Muse asks for a Client ID, paste the ID above. Leave Client Secret blank.",
  ],
  museAnother: [
    "先切換 Muse 帳號，再到「新增電腦」選 Meta Muse。已建立的電腦可直接按「繼續配對」。兩個帳號共用上方網址和用戶端編號，分別授權。",
    "Switch Muse accounts and choose Meta Muse in Add computer. For an existing computer, select Resume pairing. Use the same URL and client ID above. Authorize each account separately.",
  ],
  museSignIn: [
    "確認配對碼後，Muse 可能跳到 muse.ai 要求再次登入。請在跳轉後 3 分鐘內用同一個 Muse 帳號登入。",
    "After you confirm the code, muse.ai may ask you to sign in again. Use the same Muse account within 3 minutes of the redirect.",
  ],
  museFinishStep: ["完成授權", "Finish sign-in"],
  museWaitForGrant: [
    "請保留授權頁，等這裡顯示「已連上 {name}」再關閉。",
    "Keep the authorization page open until you see “Connected to {name}” here.",
  ],
  pairPaste: [
    "將上方網址貼到「{field}」。如需名稱，填 MiceCrew。",
    "Paste the URL above into “{field}”. If asked for a name, enter MiceCrew.",
  ],
  pairOAuth: [
    "若需選擇驗證方式，請選 OAuth 自動註冊（DCR）。",
    "If asked, choose OAuth with dynamic client registration (DCR).",
  ],
  pairChat: ["也可以把設定指令貼到 {app} 的對話。", "Or paste the setup prompt into a chat in {app}."],
  pairGuideTitle: ["{app} 的 MCP 網址與配對教學", "MCP URL and pairing guide for {app}"],
  pairAnother: [
    "要加另一個帳號，先在原 App 切換帳號，再按「新增電腦」選同一平台，用上方網址連線。",
    "To pair another account, switch accounts in the original app, select the same platform in Add computer and use the URL above.",
  ],
  pairCopyURL: ["複製網址", "Copy URL"],
  pairCopyPrompt: ["複製英文設定指令", "Copy setup prompt"],
  pairGrokOverview: [
    "配對後，Grok 就能查收任務和回報結果。想在派工時立即通知它，可再設定 Webhook，到時才需要網址和金鑰。",
    "Pairing lets Grok check for work and report results. To notify Grok as soon as you assign work, set up an optional webhook afterwards. Only that step needs a URL and key.",
  ],
  pairRetryHelp: [
    "剛才已按過 Connect？若授權頁提示尚未開放，請回該頁按「已開放，重試連線」。",
    "Already selected Connect? If the authorization page asked you to allow pairing, go back and retry there.",
  ],
  closePairing: ["關閉配對", "Stop pairing"],
  pairAuto: ["自動更新中 · 剩餘", "Auto-checking · Time left"],
  pairCheckNow: [
    "授權頁的電腦名稱和配對碼都相同嗎？",
    "Do the computer name and code match the authorization page?",
  ],
  pairPageName: ["授權頁應顯示「{name}」", "Look for “{name}” on the authorization page."],
  pairCallback: ["查看授權回呼網址", "Show callback URL"],
  pairDeny: ["拒絕配對", "Decline"],
  pairFinishing: ["正在完成授權", "Finishing authorization"],
  pairKeepPage: [
    "已確認配對碼。請保留 {app} 的授權頁，連線成功後這裡會自動更新。",
    "Code confirmed. Leave the {app} authorization page open. This panel will update when the connection is ready.",
  ],
  pairComplete: ["已連上 {name}", "Connected to {name}"],
  pairDoneHelp: [
    "這台電腦可以查收及回報分派給它的任務。",
    "This computer can now read and report on its assigned tasks.",
  ],
  pairNotifyNext: [
    "尚未設定喚醒通知。若要自動接單，請設定通知或定時查收。",
    "To start automatically, set up notifications or schedule inbox checks.",
  ],
  pairManage: ["管理連線", "Manage connection"],
  pairSetHook: ["設定即時通知", "Set up notifications"],
  pairLater: ["稍後設定", "Set up later"],
  hookOptional: ["即時通知（選用）", "Instant notifications (optional)"],
  instantNotice: ["即時通知", "Instant notifications"],
  autoPickup: ["如何自動接單", "Automatic pickup"],
  hookOff: ["尚未設定", "Not configured"],
  hookOn: ["已設定", "Configured"],
  hookEdit: ["更新 Webhook 網址與金鑰", "Update webhook URL and key"],
  hookSaved: [
    "有新任務或新回覆時，MiceCrew 會通知 Grok。是否開始工作，請看任務有沒有顯示「已接單」。",
    "MiceCrew will notify Grok about new assignments and replies. Check the task for confirmation that Grok has picked it up.",
  ],
  hookSetupTitle: ["在 Grok 建立通知", "Set up a routine in Grok"],
  hookSetupBody: [
    "將英文指令貼到已配對的 Grok Bot，請它建立 Webhook Routine。已有對應的 Routine 就直接使用。",
    "Paste the prompt into the paired Grok Bot to set up a webhook routine. If you have one for this connection, reuse it.",
  ],
  hookFieldsTitle: ["從同一個 Routine 複製兩項資料", "Copy both values from the same routine"],
  hookFieldsHelp: [
    "網址指定要通知的 Routine，金鑰讓 Grok 驗證通知。只填在下方，請勿把金鑰貼進對話。",
    "The URL selects the routine. The key authenticates notifications to Grok. Enter both below and keep the key out of chat.",
  ],
  hookUpdateHint: [
    "若更換 Routine 或重設金鑰，請從同一個 Routine 重新複製兩項資料。留空不會影響目前設定。",
    "If you change routines or rotate the key, copy both values from the same routine. Leaving this blank keeps the existing settings.",
  ],
  hookRemoveConfirm: [
    "停止向這台 Grok 發送即時通知？MCP 配對會保留。Grok 仍可主動查收和回報。",
    "Stop sending notifications to this Grok Bot? It will stay paired and can still check its inbox and report results.",
  ],
  pairEnded: ["配對逾時，請重新開放", "Pairing expired. Allow pairing again."],
  pairTimedOut: ["已逾時", "Expired"],
  pairNotice: ["有 {n} 個配對請求待確認", "Pending pairing requests · {n}"],
  files: ["成果與附件", "Files & results"],
  attachments: ["任務附件", "Task files"],
  resultsHelp: [
    "成果最多保留 72 小時。請手動下載，逾期未下載也會移除。",
    "Download results manually. They expire after 72 hours, even if you haven’t saved them.",
  ],
  filesFoot: [
    "容量由所有電腦共用，包含暫存、預留和待清理檔案。雲端清理完成後才會釋出空間。",
    "All computers share storage. Staged, reserved and pending files count until cloud cleanup finishes.",
  ],
  inputHelp: [
    "輸入檔最多保留 48 小時。助理確認取得後，雲端副本會提早清理。",
    "Inputs expire after 48 hours. The cloud copy is removed earlier if the assistant confirms receipt.",
  ],
  searchFiles: ["搜尋檔案", "Search files"],
  findFile: ["搜尋檔名、任務或電腦", "Files, tasks, computers"],
  fileRefreshFailed: [
    "暫時無法更新附件狀態，請重新整理。",
    "Couldn’t update the file list. Refresh to try again.",
  ],
  fileExpired: ["已到期", "Expired"],
  secondsLeft: ["剩 {n} 秒", "{n}s left"],
  minutesLeft: ["剩 {n} 分", "{n}m left"],
  hoursLeft: ["剩 {h} 小時 {m} 分", "{h}h {m}m left"],
  expiresAt: ["{time} 到期", "Expires {time}"],
  storage: ["專案容量", "Project storage"],
  usage: ["已用 {used} / {limit}", "{used} / {limit} used"],
  spaceLeft: ["剩餘 {n}", "{n} free"],
  spaceWarning: ["已用 {n}% · 空間偏低", "{n}% used · Low space"],
  usedPct: ["已用 {n}%", "{n}% used"],
  noResults: ["目前沒有待下載成果", "No results waiting"],
  urgentResults: [
    "其中 {n} 份將在 24 小時內到期",
    "Expiring in the next 24 hours · {n}",
  ],
  cloudDeleted: ["已存妥 · 雲端已刪除", "Saved on Mac · Cloud copy deleted"],
  cloudPending: ["已存妥 · 雲端待清理", "Saved on Mac · Cloud cleanup pending"],
  cloudUnknown: [
    "本機已存妥 · 雲端清理未確認",
    "Saved on Mac · Cloud cleanup unconfirmed",
  ],
  copyPath: ["複製路徑", "Copy path"],
  showPath: ["顯示儲存位置", "Show saved location"],
  hidePath: ["隱藏儲存位置", "Hide saved location"],
  pathCopied: ["已複製", "Copied"],
  manualCopy: ["按 ⌘C 複製", "Press ⌘C to copy"],
  outputFile: ["成果", "Result"],
  inputFile: ["輸入檔", "Input"],
  savingFile: ["儲存中…", "Saving…"],
  retryDownload: ["重試下載到 Mac", "Retry download to Mac"],
  downloadMac: ["下載到 Mac", "Download to Mac"],
  downloadFailed: ["下載未完成，請重試。", "Download incomplete. Try again."],
  filesGone: [
    "目前沒有可用的雲端附件。",
    "No cloud files are currently available.",
  ],
  resultList: ["待下載成果", "Results to save"],
  inputList: ["已派出的附件", "Sent files"],
  savedList: ["本次已儲存", "Saved this session"],
  tab_output: ["待下載", "Downloads"],
  tab_input: ["已傳送", "Sent"],
  tab_saved: ["已儲存", "Saved"],
  filterFiles: ["篩選", "Filters"],
  queuedTotal: [
    "{n} 個檔案 · {size} · 確認派工後上傳",
    "{n} selected · {size} · Uploads when you send",
  ],
  emptyDownloads: [
    "助理交付的檔案會出現在這裡。請在 72 小時內手動下載。",
    "Files from your assistants will appear here. Download them manually within 72 hours.",
  ],
  savedHelp: [
    "這裡只列出本次登入已確認存妥的成果。登出或關閉 App 後，本機檔案仍在專案的 local-data/results/。",
    "Only confirmed downloads from this session appear here. Files stay in the project’s local-data/results/ folder after you sign out or close the app.",
  ],
  noMatchingFiles: ["找不到符合條件的檔案", "No matching files"],
  matchesOtherTab: ["其他分頁有符合的檔案", "Matches in other tabs"],
  showFileTab: ["查看「{tab}」的 {n} 份檔案", "View {tab} · {n}"],
  noInputs: ["目前沒有可用的輸入檔", "No inputs available"],
  noSaved: ["本次尚未儲存成果", "No results saved this session"],
  invalidSize: [
    "請選擇非空白且不超過 {n} 的檔案。",
    "Choose a non-empty file up to {n}.",
  ],
  invalidFilename: [
    "請縮短檔名，移除特殊字元或開頭的句點。",
    "Use a shorter name without special characters or a leading dot.",
  ],
  uploadFailed: ["上傳未完成，請重試。", "Upload incomplete. Try again."],
  chooseFiles: ["選擇檔案或拖放至此", "Choose files or drop them here"],
  fileLimits: ["最多 32 個 · 每檔上限 {n}", "Up to 32 files · {n} each"],
  attachRequiresCloud: [
    "需要已加入雲端且配對有效的電腦才能附加檔案。",
    "To attach files, choose a registered computer with an active connection.",
  ],
  quotaShort: [
    "剩餘 {left}，還需上傳 {need}。請移除部分檔案或等候空間釋出。",
    "{need} to upload, {left} free. Remove files or wait for space to be released.",
  ],
  beforeSend: [
    "確認派工前，檔案只會留在這台 Mac。",
    "Files stay on this Mac until you confirm.",
  ],
  localFileHelp: [
    "連上支援附件的雲端後，側欄會顯示「檔案」(⌘6)。選擇已配對電腦即可在確認派工時附檔。成果只在你按下下載時儲存。",
    "When your cloud workspace supports files, Files (⌘6) appears in the sidebar. Attach files to tasks for paired computers. Results are saved only when you choose to download them.",
  ],
  stopUpload: ["取消上傳", "Cancel upload"],
  retryFiles: ["重試派工", "Retry sending"],
  selectedDraft: [
    "共 {n} 個檔案 · {size}。傳送後不會保留在本機任務中。",
    "{n} selected · {size}. Files won’t be stored in the local task.",
  ],
  selectedFiles: [
    "共 {n} 個檔案 · {size}。移除所有附件後可更換電腦或另存本機。",
    "{n} selected · {size}. Remove all files to change computers or save locally.",
  ],
  ackFiles: ["略過這批檔案", "Skip this selection"],
  stopping: [
    "正在取消，完成目前的傳輸後會清理暫存。",
    "Canceling after this transfer. Staged files will be discarded.",
  ],
  bindingFiles: ["正在確認派工…", "Confirming task…"],
  sendingFiles: [
    "已上傳 {i} / {n} · 尚未派工",
    "Uploaded {i} of {n} · Task not yet sent",
  ],
  staged: ["已暫存", "Staged"],
  fileFailed: ["傳送失敗", "Failed"],
  onMac: ["留在本機", "On Mac"],
  hashing: ["計算摘要中", "Hashing…"],
  uploading: ["上傳中", "Uploading…"],
  removeFile: ["移除 {name}", "Remove {name}"],
  tooManyFiles: [
    "每次派工最多 32 個檔案。這一批未加入，請重新選擇。",
    "Up to 32 files per task. This selection wasn’t added. Choose fewer files.",
  ],
  rejectedFile: [
    "這批檔案尚未加入。{name} · {why}",
    "Selection not added. {name} · {why}",
  ],
  discardFailed: [
    "部分暫存未確認清除，到期後將自動清理。",
    "Discard not confirmed for some staged files. They will expire automatically.",
  ],
  stagedExpired: [
    "暫存已到期，請重試上傳。",
    "Staged input expired. Retry to upload again.",
  ],
  sendUncertain: [
    "請先核對工作總覽，確認未派出後再重試。",
    "Check the overview before retrying to avoid sending the task twice.",
  ],
  machines: ["電腦管理", "Computers"],
  newMachine: ["新增電腦", "Add computer"],
  editMachine: ["編輯電腦", "Edit computer"],
  macMachineName: ["電腦名稱", "Computer name"],
  provider: ["平台", "Platform"],
  groupName: ["專案", "Project"],
  projectExample: ["例如，品牌官網", "e.g. Website redesign"],
  noProject: ["未分組", "No project"],
  allPlatforms: ["所有平台", "All platforms"],
  allProjects: ["所有專案", "All projects"],
  clearFilters: ["清除篩選", "Clear filters"],
  overviewMachines: ["電腦清單", "Directory"],
  choosePlatform: ["選擇要連線的平台", "Choose a platform"],
  addFirstComputer: ["按「新增電腦」開始設定。", "Select Add computer to get started."],
  firstAccount: ["連接帳號", "Connect an account"],
  addAccount: ["已連線 {n} 台", "{n} connected"],
  needsPairing: ["有 {n} 台待配對", "{n} awaiting pairing"],
  newComputerName: ["新電腦名稱", "New computer name"],
  optionalProfile: ["專案與分工（選填）", "Project and role (optional)"],
  addAndPair: ["新增並配對", "Add and pair"],
  addAndPairHelp: [
    "下一步會將電腦代號、平台和名稱登記到雲端，並開放配對 10 分鐘。專案和分工只存在這台 Mac。",
    "The next step registers the computer ID, platform and name in the cloud and opens pairing for 10 minutes. Project and role stay on this Mac.",
  ],
  preparingPair: ["正在準備配對…", "Preparing to pair…"],
  resumeAfterError: [
    "設定尚未完成。請確認連線和電腦名稱後，從這台電腦繼續配對。",
    "Setup is incomplete. Check the connection and computer name, then resume pairing on this computer.",
  ],
  registerAndPair: ["加入雲端並配對", "Register and pair"],
  reconnectMachine: ["重新連線", "Reconnect"],
  reconnectHelp: [
    "授權已過期。重新配對會解除這台電腦的舊授權、清除通知和同步設定，並開放配對 10 分鐘。原有任務會保留。",
    "Access has expired. Pairing again revokes this computer’s old access, clears its notification and sync settings and opens pairing for 10 minutes. Existing tasks are kept.",
  ],
  reconnectConfirm: ["解除舊授權並配對", "Revoke and pair again"],
  linkSettings: ["連線設定", "Connection"],
  resumeLink: ["繼續配對", "Resume pairing"],
  syncEnabled: ["同步已開啟", "Sync on"],
  syncDisabled: ["同步已關閉", "Sync off"],
  machineCount: ["電腦 {n}", "Computers · {n}"],
  archivedCount: ["已封存 {n}", "Archived · {n}"],
  archived: ["已封存", "Archived"],
  archiveMachine: ["封存電腦", "Archive computer"],
  restoreMachine: ["還原電腦", "Restore computer"],
  machineArchiveHint: [
    "封存後不再顯示於總覽與派工清單。已完成任務和歷程會保留，隨時可以還原。",
    "Removes this computer from the overview and task picker. Completed tasks and history are kept. You can restore it anytime.",
  ],
  archiveCloudHint: [
    "這項變更也會套用到雲端工作台。",
    "This change will also apply to the cloud workspace.",
  ],
  archiveBlocked: [
    "請先完成或轉派這台電腦的 {n} 件未結案任務。",
    "Complete or reassign all open tasks first ({n} remaining).",
  ],
  archivePaired: [
    "請先關閉配對或解除這台電腦的授權。",
    "Close pairing or disconnect this computer first.",
  ],
  archiveSaved: ["已更新封存狀態", "Archive status updated"],
  saveMachine: ["儲存電腦", "Save computer"],
  machineLocalHint: [
    "先儲存在這台 Mac。連上支援多台電腦的雲端後，可按「繼續配對」。",
    "Save on this Mac. Select Resume pairing when connected to a cloud workspace that supports multiple computers.",
  ],
  editMachineHint: [
    "此處只更新 Mac 上的設定。修改名稱不會更動任務歸屬。",
    "Changes apply to this Mac. Renaming keeps all tasks with this computer.",
  ],
  machineSaved: ["已儲存電腦設定", "Computer saved"],
  archiveEmpty: ["還沒有封存的電腦", "No archived computers"],
  noComputers: ["目前沒有使用中的電腦", "No active computers"],
  noComputerMatches: ["找不到符合條件的電腦", "No matching computers"],
  seeTasks: ["查看任務", "View tasks"],
  localTarget: ["僅限本機", "Local only"],
  localTargetHint: [
    "這台電腦只在本機管理。加入雲端工作台後才能派出任務。",
    "This computer is local only. Register it in the cloud before sending tasks.",
  ],
  chooseTarget: ["選擇要指派的電腦", "Select a computer"],
  findComputer: [
    "搜尋電腦、平台、專案或分工",
    "Find a computer, platform, project or role",
  ],
  requiresUpgrade: [
    "目前的雲端版本只支援原本四台電腦。這台電腦的任務會留在本機。",
    "This cloud version supports only the four original computers. Tasks for this computer stay on your Mac.",
  ],
  registerMachine: ["加入雲端", "Register in cloud"],
  renameCloud: ["同步名稱到雲端", "Update cloud name"],
  registrationHelp: [
    "只送出電腦代號、平台與名稱，接著開放配對 10 分鐘。分工、專案和本機任務不會上傳。",
    "Only the ID, platform and name will be sent. Pairing opens for 10 minutes. Roles, projects and local tasks stay on your Mac.",
  ],
  renameHelp: [
    "將雲端名稱從「{before}」改為「{after}」。分工和專案不會送出。",
    "Rename this computer in the cloud from “{before}” to “{after}”. Roles and projects stay on your Mac.",
  ],
  renameSent: ["已更新雲端名稱", "Cloud name updated"],
  samePlatformBusy: [
    "同平台的「{name}」正在配對。請先完成或關閉該次配對。",
    "Pairing is open for {name} on this platform. Finish or close that pairing first.",
  ],
  editFor: ["編輯 {name}", "Edit {name}"],
  cardsView: ["卡片檢視", "Cards"],
  compactView: ["清單檢視", "List"],
  layout: ["總覽檢視方式", "Overview layout"],
  machineMatch: ["符合的電腦", "Matching computers"],
  archiveDetail: [
    "這台電腦已封存，可還原後再編輯任務。",
    "This computer is archived. Restore it before editing tasks.",
  ],
  roleColumn: ["分工與專案", "Role & project"],
  machineStatus: ["連線狀態", "Connection"],
  openTasks: ["未結案", "Open"],
  roleOrName: ["名稱與平台", "Name & platform"],
  manageAll: ["管理電腦", "Manage computers"],
  matchCloud: ["雲端名稱 · {name}", "Cloud name · {name}"],
  machineId: ["電腦代號", "Computer ID"],
  demoRoleResearch: ["使用者研究", "User research"],
  demoRoleBrand: ["社群發文", "Social publishing"],
  demoRoleInsights: ["產品意見分析", "Product feedback"],
  demoGroupOne: ["品牌行銷", "Marketing"],
  demoGroupTwo: ["產品開發", "Product"],
  demoGroupThree: ["市場研究", "Research"],
  archivedLabel: ["{name}（已封存）", "{name} (archived)"],
  unavailable: [
    "電腦不存在或已封存，請重新選擇。",
    "This computer is unavailable or archived. Choose another.",
  ],
  workSummary: ["{n} 台電腦", "Computers · {n}"],
  viewOpen: ["查看未結案任務", "View open tasks"],
  preferences: ["設定", "Settings"],
  searchComputers: ["搜尋電腦或專案", "Find a computer"],
  groupBy: ["電腦分組方式", "Group computers by"],
  groupTitle: ["我的電腦", "Group by"],
  byProvider: ["依平台", "Platform"],
  byProject: ["依專案", "Project"],
  addMissing: ["請輸入電腦名稱。", "Enter a computer name."],
  originalComputer: ["原有電腦", "Original computer"],
  archiveOpenWork: [
    "電腦已在雲端封存。可以將未結案的本機任務轉派給其他電腦，或先還原這台電腦。",
    "Archived in the cloud. Reassign this local task to another computer or restore this one.",
  ],
  reassignLocal: ["轉派本機任務", "Reassign local task"],
  todo: ["待辦", "To do"],
  queued: ["待接單", "Queued"],
  working: ["進行中", "In progress"],
  waiting: ["等我回覆", "Needs reply"],
  blocked: ["遇到阻礙", "Blocked"],
  done: ["已完成", "Done"],
  cancelled: ["已撤回", "Canceled"],
  home: ["工作總覽", "Overview"],
  inbox: ["等我處理", "Needs attention"],
  attentionTasks: ["{n} 件等我處理", "Needs you · {n}"],
  attentionFiles: ["{n} 份待下載", "Downloads · {n}"],
  attentionExpiry: ["{n} 份將在 24 小時內到期", "{n} expiring within 24h"],
  attentionPlans: ["{n} 個排程需留意", "Schedule alerts · {n}"],
  board: ["任務看板", "Task board"],
  history: ["歷史紀錄", "History"],
  backlog: ["待辦與待接單", "To do & queued"],
  closed: ["已結案", "Closed"],
  museRole: ["社群企劃與視覺素材", "Social media & design"],
  grokRole: ["市場情報與競品追蹤", "Market research"],
  duetRole: ["程式開發與版本驗收", "Development & QA"],
  dotRole: ["研究整理與產品文案", "Research & product copy"],
  sample: ["示範", "Demo"],
  local: ["本機", "Local"],
  external: ["原 App", "Tracked"],
  cloud: ["雲端", "Cloud"],
  now: ["剛剛", "Just now"],
  minutesAgo: ["{n} 分鐘前", "{n} min ago"],
  hoursAgo: ["{n} 小時前", "{n} hr ago"],
  validUntil: ["驗證至 {time}", "Valid until {time}"],
  expiredSession: [
    "本次雲端登入已到期，請重新驗證。",
    "Your cloud session expired. Please sign in again.",
  ],
  unreachable: ["無法連線", "Unable to connect."],
  loginPrompt: [
    "請在系統瀏覽器完成本人驗證…",
    "Finish signing in using your browser…",
  ],
  savedLocal: [
    "任務已儲存在這台 Mac，尚未派出。",
    "Saved on this Mac. The task hasn’t been sent.",
  ],
  queuedCloud: ["任務已加入雲端佇列。", "Task added to the cloud queue."],
  updatedLocal: ["已更新本機任務。", "Local task updated."],
  roleSaved: ["已儲存分工。", "Role saved."],
  replySent: ["已送出回覆。", "Reply sent."],
  removedLocal: ["已刪除本機任務和歷程。", "Local task and history deleted."],
  taskSent: ["任務已送出。", "Task sent."],
  keptLocal: [
    "已送出原本的內容，另保留修改過的本機任務。",
    "The original task was sent. Your newer edits are still on this Mac.",
  ],
  serviceStopped: [
    `本機服務已停止，請重新開啟 ${productName}。`,
    `The local service stopped. Reopen ${productName}.`,
  ],
  disconnected: [
    "雲端連線中斷，目前只顯示本機任務。",
    "Cloud disconnected. Only local tasks are shown.",
  ],
  updatedAt: [
    "上次更新 {time} · 重新整理 ⌘R",
    "Last checked {time} · Refresh ⌘R",
  ],
  openCount: ["{n} 件未結案", "{n} open"],
  demoMode: ["示範資料", "Demo data"],
  localMode: ["本機模式", "Local mode"],
  cloudMode: ["雲端已連線", "Cloud connected"],
  readOnly: ["唯讀 · 不會儲存", "Read-only preview"],
  locked: ["雲端已鎖定", "Cloud locked"],
  onDevice: ["僅儲存在這台 Mac", "On this Mac only"],
  automatic: ["自動更新", "Auto-refresh on"],
  backToDesk: ["返回我的工作台", "Back to workspace"],
  demoBoard: ["示範看板", "View demo"],
  signIn: ["登入雲端", "Sign in to cloud"],
  reconnecting: ["正在重連", "Reconnecting"],
  lastInterruption: [
    "最近一次更新失敗於 {time}，{reason}",
    "Last failed check at {time} · {reason}",
  ],
  localUnreachable: ["無法連到本機服務", "Local service unreachable"],
  readTimedOut: ["連線逾時", "Connection timed out"],
  readLimited: ["請求過於頻繁", "Too many requests"],
  readFailed: ["服務暫時無法回應（{code}）", "Service unavailable ({code})"],
  retryCloud: [
    "雲端暫時無法連線，正在自動重試。畫面保留上次更新的資料。",
    "Reconnecting to the cloud. Showing the last successful update.",
  ],
  retryLocal: [
    "正在重試雲端連線，目前可先儲存本機草稿。",
    "Reconnecting to the cloud. You can save drafts on this Mac.",
  ],
  retry: ["重試連線", "Retry"],
  pairRequest: ["{name} 要求配對　{code}", "{name} wants to pair · {code}"],
  compareCode: ["核對配對碼", "Check code"],
  checkBoth: [
    "只在你剛發起連線且兩邊配對碼一致時允許。此連線可以讀取、領取和更新這位助理的任務。",
    "Only approve pairing if you just started it and both codes match. This connection can read, claim and update this assistant’s tasks.",
  ],
  codesMatch: ["確認碼一致，允許", "Codes match, allow access"],
  mockLink: ["模擬連線", "Simulated"],
  offline: ["連線中斷", "Disconnected"],
  notConnected: ["尚未連線", "Not connected"],
  expired: ["授權過期", "Access expired"],
  approvalPending: ["待確認配對", "Review pairing"],
  pairing: ["配對中", "Pairing"],
  unpaired: ["尚未配對", "Not paired"],
  pairedAt: ["已授權 · {time}聯絡", "Paired · Last seen {time}"],
  paired: ["已授權", "Paired"],
  backOverview: ["返回工作總覽", "Back to overview"],
  viewAgent: ["查看 {name} 的任務", "View tasks for {name}"],
  lastSeenSuffix: [" · 最近聯絡 {time}", " · Last contact {time}"],
  connectionSuffix: [" · 連線與權限", " · Connections"],
  newFor: ["新增給 {name} 的任務", "New task for {name}"],
  setRole: ["設定分工", "Set role"],
  editRoleHint: [" · 點此編輯分工", " · Edit role"],
  noTasks: ["目前沒有任務", "No tasks yet"],
  needsNext: ["請補充下一步", "Add the next step"],
  noNotes: ["尚未填寫進度筆記", "No progress notes yet"],
  trackingOnly: ["僅追蹤原 App 任務", "Tracked in the original app"],
  delivered: ["已交付", "Delivered"],
  nextStep: ["請確認下一步", "Confirm the next step"],
  notificationFailed: [
    "通知失敗，等待下次檢查",
    "Notification failed. Waiting for the next check.",
  ],
  yourReply: ["我已回覆 · {answer}", "Your reply · {answer}"],
  notified: [
    "已送出通知，等待助理回報",
    "Notification sent. Waiting for an update.",
  ],
  awaitingClaim: ["等待領取", "Waiting for pickup"],
  held: ["助理尚未配對，已保留任務", "Queued until this assistant is paired"],
  claimed: ["已接單，等待首次回報", "Picked up. Waiting for the first update."],
  searchResults: ["搜尋結果", "Search results"],
  searchScope: [
    "搜尋所有電腦、專案、任務與歷程",
    "Searching computers, projects, tasks and history",
  ],
  clearSearch: ["清除搜尋", "Clear search"],
  demoBoardHint: [
    "依狀態檢視各台電腦的任務。",
    "See each assistant’s work by status.",
  ],
  boardHint: [
    "拖曳本機任務可更新狀態，也可以點開任務編輯。",
    "Drag a local task to change its status, or open it to edit.",
  ],
  cloudBoardHint: [
    "依狀態檢視任務，點開查看最新回報。",
    "Open a task to see the latest update.",
  ],
  inboxHint: [
    "集中查看等你回覆的問題與遇到的阻礙。",
    "Questions and blockers that need your input.",
  ],
  historyHint: [
    "依時間查看任務變更、進度與回覆。",
    "Task changes, progress and replies, newest first.",
  ],
  demoFoot: [
    "示範看板不會讀寫你的任務或向助理派工。",
    "The demo uses sample data only. No tasks are saved or sent.",
  ],
  localLimit: [
    "顯示最近 500 筆本機紀錄。",
    "Showing the latest 500 local events.",
  ],
  cloudLimit: [
    "本機與雲端各顯示最近 500 筆紀錄。",
    "Showing up to 500 local and 500 cloud events.",
  ],
  historyRemoval: [
    " 刪除或成功派出本機任務時，也會移除該任務的本機紀錄。",
    " Deleting or sending a local task removes its local history.",
  ],
  localFoot: [
    "本機任務由你手動更新，連線後仍需逐筆確認派工。",
    "Update local tasks manually. Each task needs your confirmation before it’s sent.",
  ],
  cloudFoot: [
    "前景每 15 秒檢查更新。已授權代表完成配對，不保證助理正在執行。",
    "Checks every 15 seconds while active. Pairing grants access and doesn’t indicate current activity.",
  ],
  snapshot: ["既有進度", "Previous progress"],
  newTask: ["新增任務", "New task"],
  reassign: ["變更助理", "Changed assistant"],
  reopen: ["重新開啟", "Reopen"],
  stageChanged: ["更新狀態", "Changed status"],
  noteChanged: ["更新筆記", "Updated notes"],
  editTask: ["編輯任務", "Edited task"],
  updatedTask: ["更新任務", "Updated task"],
  completedTask: ["完成任務", "Completed task"],
  reported: ["回報進度", "Reported progress"],
  dispatched: ["派出任務", "Assigned task"],
  cancelTask: ["撤回任務", "Cancel task"],
  sendReply: ["送出回覆", "Send reply"],
  earlier: ["較早的任務", "Earlier task"],
  taskMatches: ["任務 {n}", "Tasks {n}"],
  eventMatches: ["紀錄 {n}", "History {n}"],
  byAgent: ["依電腦篩選", "Filter by computer"],
  allAgents: ["所有電腦", "All computers"],
  all: ["全部", "All"],
  open: ["未結案", "Open"],
  timeline: ["活動時間軸", "Timeline"],
  byStatus: ["依狀態分組", "By status"],
  forReview: ["待處理事項", "For review"],
  matchedTasks: ["相符任務", "Matching tasks"],
  assigned: ["負責的任務", "Assigned tasks"],
  tasks: ["任務清單", "Tasks"],
  questionColumn: ["任務與待確認內容", "Task and question"],
  progressColumn: ["任務與最新進度", "Task and latest update"],
  assistant: ["負責電腦", "Computer"],
  status: ["狀態", "Status"],
  updated: ["最後更新", "Updated"],
  newest: ["最新優先 ↓", "Newest ↓"],
  oldest: ["最早優先 ↑", "Oldest ↑"],
  updatedSort: ["最後更新 ↕", "Updated ↕"],
  waitingFirst: ["先看等待最久的任務", "Show the longest waits first"],
  priorityFirst: ["恢復待處理優先", "Show tasks that need attention first"],
  latestFirst: ["依最新更新排序", "Sort by most recent update"],
  decide: ["記錄決定", "Decide"],
  view: ["查看", "View"],
  reply: ["回覆", "Reply"],
  addTo: ["新增任務至{group}", "Add task to {group}"],
  outOfRange: [
    "任務已超出雲端清單範圍，僅顯示這筆紀錄。",
    "This task is outside the cloud list. Only this event is available.",
  ],
  ownerPrefix: ["我 · ", "You · "],
  unknownAgent: ["未提供助理", "Unknown"],
  startTask: ["從第一個任務開始", "Create your first task"],
  localStart: [
    "選擇助理，記下要做的事與目前進度。內容只會儲存在這台 Mac。",
    "Choose an assistant and add the next step. Your notes and tasks stay on this Mac.",
  ],
  cloudStart: [
    "選擇助理後，可以確認派工或先存到這台 Mac。",
    "Choose an assistant, then send the task or save it on this Mac.",
  ],
  tryDemo: ["先看示範", "Explore demo"],
  noMatch: ["沒有相符的{type}", "No matching {type}"],
  eventsLower: ["紀錄", "events"],
  tasksLower: ["任務", "tasks"],
  emptyInbox: ["待處理事項已清空", "You’re all caught up"],
  noHistory: ["尚無歷史紀錄", "No activity yet"],
  noTasksFiltered: ["目前沒有符合的任務", "No tasks match these filters"],
  showEvents: ["查看 {n} 筆相符紀錄", "View matching history ({n})"],
  allTasks: ["查看所有任務", "Show all tasks"],
  goHome: ["回到工作總覽", "Back to overview"],
  demoLogin: ["確認新版登入流程", "Review the sign-in flow"],
  demoLoginNote: [
    "測試已通過。首次登入要保留導覽嗎？",
    "Tests passed. Keep the first-time tour?",
  ],
  demoHero: ["挑選首頁主視覺", "Pick a cover image"],
  demoHeroNote: [
    "已準備兩版草圖，請確認要採用哪一版。",
    "Both drafts are ready. Which one should we use?",
  ],
  demoMarket: ["整理本週競品動態", "Review competitors"],
  demoMarketNote: [
    "已比對 5 家產品，正在確認訂閱方案的差異。",
    "Compared five products. Checking plan differences.",
  ],
  demoRelease: ["撰寫產品更新摘要", "Write release notes"],
  demoReleaseNote: [
    "正在把版本紀錄整理成使用者看得懂的說明。",
    "Turning the changelog into a customer update.",
  ],
  demoLayout: ["檢查行動版排版", "Check mobile layouts"],
  demoLayoutNote: [
    "已完成手機測試，接著檢查平板畫面。",
    "Phone tests passed. Checking the tablet layout next.",
  ],
  demoFeedback: ["追蹤新功能的使用回饋", "Review feature feedback"],
  demoPost: ["製作週五社群貼文", "Create Friday’s social post"],
  demoInterview: ["整理訪談逐字稿", "Summarize interviews"],
  demoInterviewNote: [
    "已歸納 3 個常見問題與 2 項改善建議。",
    "Found three common questions and two improvements.",
  ],
  demoDetail: ["示範任務 · {title}", "Sample task · {title}"],
  exitFirst: ["請先退出示範，再新增任務。", "Exit the demo to create a task."],
  relaunch: [
    `請重新開啟 ${productName}。`,
    `Reopen ${productName} to continue.`,
  ],
  responsibilities: ["主要負責事項", "Responsibilities"],
  exampleJob: ["例如，{role}", "For example, {role}"],
  exampleButton: ["套用範例 · {role}", "Use example · {role}"],
  saveRole: ["儲存分工", "Save role"],
  roleHelp: [
    "分工只記在這台 Mac，方便日後派工時辨識。清空後儲存即可移除。",
    "Roles are saved on this Mac to help you assign work. Clear the field and save to remove a role.",
  ],
  roleTitle: ["設定分工", "Edit role"],
  missingRole: ["尚未設定分工", "No role set"],
  taskName: ["任務名稱", "Task name"],
  exampleTitle: [
    "例如，整理本週競品動態",
    "For example, review competitor news",
  ],
  description: [
    "任務說明與期限（選填）",
    "Description and deadline (optional)",
  ],
  descriptionHint: [
    "預期成果、參考資料、完成時間…",
    "Expected result, references, due date…",
  ],
  privateNote: ["進度筆記（只存本機）", "Progress notes (local only)"],
  noteHint: [
    "目前進度、待確認的問題或下一步…",
    "Progress, open questions or next steps…",
  ],
  saveHint: [
    "只儲存在這台 Mac，由你更新進度，不會自動派出。",
    "You manage this task on this Mac. It won’t be sent automatically.",
  ],
  dispatchHint: [
    "確認後會傳送名稱、說明及所選附件。請勿提供密碼或金鑰。",
    "Sending shares the title, description and selected files. Leave out passwords and keys.",
  ],
  saveChanges: ["儲存變更", "Save changes"],
  saveLocal: ["儲存到本機", "Save on Mac"],
  sendTask: ["確認派工", "Send task"],
  cancel: ["取消", "Cancel"],
  missingTitle: ["請填寫任務名稱。", "Enter a task name."],
  saveInstead: ["先存到本機", "Save locally"],
  editLocal: ["編輯本機任務", "Edit local task"],
  owner: ["我", "You"],
  ownerAgent: ["我 · 負責助理 {name}", "You · Assigned to {name}"],
  blocker: ["遇到的阻礙", "Blocker"],
  question: ["待確認的問題", "Question for you"],
  localProgress: ["本機進度", "Local progress"],
  latest: ["最新進度", "Latest update"],
  demoHint: [
    "示範資料 · 僅供瀏覽，不會傳送回覆或修改任務。",
    "Read-only sample. Replies and edits are disabled.",
  ],
  decision: ["我的決定（只存本機）", "Your decision (local only)"],
  decisionHint: [
    "記下決定，再把任務移回進行中。",
    "Record a decision and move this task back to In progress.",
  ],
  resume: ["記錄決定並繼續進行", "Save decision and resume"],
  missingDecision: ["請填寫決定。", "Enter your decision."],
  editProgress: ["編輯任務與進度", "Edit task and progress"],
  markDone: ["標為完成", "Mark done"],
  assignTo: ["派給 {name}", "Send to {name}"],
  publishHelp: [
    "會傳送任務名稱、說明及所選附件。成功後會移除此任務的本機副本、進度筆記與歷程。未配對的助理需要先完成配對才能讀取。",
    "Sending shares the title, description and selected files. This removes the local copy, notes and history once sent. The assistant needs to be paired to read the task.",
  ],
  back: ["返回", "Back"],
  confirmSend: ["確認派給 {name}", "Confirm and send to {name}"],
  trackedHint: [
    "此處只追蹤摘要。需要回覆或調整時，請回到原 App 操作。",
    "This is a tracked summary. Reply or make changes in the original app.",
  ],
  answer: ["補充資料或決定", "Your reply or decision"],
  progressLog: ["進度紀錄 · {n}", "Progress history · {n}"],
  deleteLocal: ["刪除本機任務", "Delete local task"],
  deleteTitle: ["刪除這筆本機任務？", "Delete this local task?"],
  deleteHelp: [
    "進度筆記和所有本機歷程也會一併刪除。",
    "This also deletes all local notes and history for this task.",
  ],
  confirmDelete: ["確認刪除", "Delete task"],
  stopTracking: ["停止追蹤", "Stop tracking"],
  cancelHelp: [
    "只會關閉這張任務。已執行的動作不會回復，仍在執行的工作可能需要回到原 App 手動停止。",
    "Closing this task won’t undo past actions. You may need to stop ongoing work in the original app. Continue?",
  ],
  museSetup: [
    "若要自動接單，請 Muse 定時查收 MiceCrew 任務，例如每 30 分鐘一次。",
    "For automatic pickup, ask Muse to check MiceCrew periodically, for example every 30 minutes.",
  ],
  duetSetup: [
    "若要自動接單，請 Duet 定時查收 MiceCrew 任務，例如每小時一次。需要權限時，請回原 App 確認。",
    "Ask Duet to check MiceCrew periodically, for example once an hour. Confirm permissions in Duet when asked.",
  ],
  grokSetup: [
    "MCP 讓 Grok 主動查收。若想一派工就通知它，請設定 Webhook。只用手動或定時查收可略過。",
    "Grok can check its inbox through MCP. Add a webhook to notify it immediately when you assign work. Skip this for manual or scheduled checks.",
  ],
  pairHookCopy: ["複製英文通知指令", "Copy routine prompt"],
  hookRuleCopy: ["複製英文執行規則", "Copy routine instructions"],
  hookRuleHelp: [
    "需要更新原 Routine 時，可將英文規則貼到它的指令欄。網址和金鑰可沿用。",
    "To update the existing routine, paste these instructions into its prompt. Keep the same URL and key.",
  ],
  dotSetup: [
    "在 Dot 的對話訂閱 task.ready 事件，收到事件就檢查任務。若沒有事件選項，改用定時查收。",
    "Ask Dot to subscribe to task.ready and check for work on each event. If events are unavailable, use scheduled checks.",
  ],
  exitForSetup: [
    "如要管理連線，請先返回你的工作台。",
    "Return to your workspace to manage connections.",
  ],
  connections: ["連線與權限", "Connections"],
  verifiedUntil: ["本人驗證有效至 {time}", "Signed in until {time}"],
  cloudPaused: ["雲端暫停", "Cloud paused"],
  localOnlyHelp: [
    "這台 Mac 只顯示自己儲存的任務。雲端助理目前無法讀取這些內容。",
    "Only tasks saved on this Mac are visible. Cloud assistants can’t read them.",
  ],
  enableCloud: ["啟用雲端派工", "Enable cloud assignments"],
  firstDeploy: [
    `依照 ${productName} 專案內的 docs/SELF_HOST.md 部署，或把下方文字貼給能在專案資料夾執行指令的 AI 助理。完成後重開工作台、登入並配對助理。`,
    `Follow docs/SELF_HOST.md in the ${productName} folder, or send the message below to an AI assistant that can run commands there. Then reopen the workspace, sign in and pair your assistants.`,
  ],
  resumeCloud: [
    "請先試著重新登入。若仍無法連線，回到原專案資料夾，依照 docs/SELF_HOST.md 檢查現有的部署設定。",
    "Try signing in again. If that fails, use the recovery steps in docs/SELF_HOST.md from the original project folder.",
  ],
  accessSetup: ["部署時的登入設定", "Sign-in settings"],
  accessHelp: [
    "僅允許本人指定的單一 Email。若已設定 Passkey，可選擇它作為登入方式。",
    "Allow only your own email address. If you have a passkey set up, you can use it to sign in.",
  ],
  setupOnly: [
    "以上為部署指引，未讀取或修改 Cloudflare 設定。",
    "These are instructions only. No Cloudflare settings were read or changed.",
  ],
  sessionHelp: [
    "本人驗證有效至 {time}。到期後仍可使用本機任務。",
    "Signed in until {time}. Local tasks stay available after sign-out.",
  ],
  signedIn: [
    "已通過 Cloudflare Access 本人驗證。",
    "Signed in with Cloudflare Access.",
  ],
  noAddress: [
    `暫時無法取得連線網址，請重新整理 ${productName}。`,
    `Connection URL unavailable. Refresh ${productName}.`,
  ],
  lastContact: ["最近聯絡 {time}", "Last contact {time}"],
  hookEnabled: ["已設定喚醒通知", "Notifications enabled"],
  revokeFirst: [
    "請先解除舊授權，再重新開放配對。",
    "Revoke the expired access before opening pairing again.",
  ],
  openPairing: ["開放配對 10 分鐘", "Allow pairing for 10 minutes"],
  syncExisting: ["同步既有任務與排程", "Sync existing tasks and schedules"],
  syncFor: [
    "{name} 的既有任務與排程同步",
    "Sync existing tasks and schedules for {name}",
  ],
  syncOn: ["已開啟", "On"],
  syncOff: ["已關閉", "Off"],
  syncSaving: ["儲存中…", "Saving…"],
  syncNotSaved: [
    "同步設定未更新，請確認這台電腦的授權後再試一次。",
    "Sync settings did not change. Check this computer’s connection and try again.",
  ],
  syncHelp: [
    "只接收助理主動回報的任務摘要、排程和執行結果，不掃描原 App 的對話。",
    "Only receive task summaries, schedules and results the assistant submits. MiceCrew never scans chats.",
  ],
  syncScope: [
    "關閉後保留既有紀錄，工作台派出的任務照常回報。",
    "Turning sync off keeps past reports and does not affect tasks assigned here.",
  ],
  saveGrok: ["儲存 Grok 通知設定", "Save Grok notifications"],
  routineUrl: ["Routine 的 Webhook 網址", "Routine webhook URL"],
  hookKey: ["Webhook 金鑰", "Webhook key"],
  hookHelp: [
    "網址和金鑰加密儲存。通知只含事件名稱、任務代號和版本，任務內容由 Grok 透過 MCP 讀取。",
    "The URL and key are stored encrypted. Notifications contain only the event name, task ID and version. Grok reads task details through MCP.",
  ],
  removeHook: ["移除喚醒設定", "Remove notifications"],
  revoke: ["解除授權", "Revoke access"],
  confirmRevoke: [
    "要解除「{name}」的授權嗎？這台電腦會中斷連線，並清除通知和同步設定。",
    "Revoke access for “{name}”? This will disconnect the computer and clear its notification and sync settings.",
  ],
  copyCommon: ["複製英文共同指令", "Copy instructions"],
  commonRules: ["首次設定的共同規則", "Instructions for all assistants"],
  instructions: [
    "助理會先查收、接單，再回報進度和結果。這些規則已由 MCP 提供。若要寫進原 App 的自動化設定，可複製下方英文指令。",
    "MCP already provides the rules for checking, claiming and reporting work. Copy them below if you need to add them to a routine in the original app.",
  ],
  appName: [productName, productName],
  workspace: ["工作區", "Workspace"],
  myAgents: ["我的電腦", "My computers"],
  loading: ["正在讀取", "Loading"],
  sampleNotice: [
    "任務與連線均為模擬，僅供瀏覽。",
    "Sample tasks and connections. Read-only.",
  ],
  exitDemo: ["退出示範", "Exit demo"],
  search: ["搜尋任務與紀錄", "Search tasks & history"],
  workspaceFind: ["搜尋工作區", "Search workspace"],
  workspaceHint: ["搜尋任務、檔名、排程或電腦", "Search tasks, file names, schedules or computers"],
  searchHistory: ["搜尋歷史紀錄", "Search history"],
  findAll: ["全部", "All"],
  findTasks: ["任務", "Tasks"],
  findFiles: ["檔案", "Files"],
  findSchedules: ["排程", "Schedules"],
  findMachines: ["電腦", "Computers"],
  findEvents: ["紀錄", "History"],
  findRecent: ["最近的任務", "Recent tasks"],
  findNothing: ["沒有相符的結果", "No matches found"],
  findTry: ["試試其他關鍵字或切換類別。", "Try a different term or category."],
  findBlank: ["可用電腦名稱、任務內容或檔名尋找。", "Try a computer name, task text or file name."],
  findMore: ["顯示更多結果", "Show more results"],
  findCount: ["{n} 筆結果", "{n} results"],
  findKeys: ["↑↓ 選擇　↵ 開啟", "↑↓ Select　↵ Open"],
  findLimit: ["搜尋已載入的資料", "Searching loaded items"],
  findOpenTask: ["查看相關任務", "View related task"],
  findGoAll: ["查看所有類別", "Search all categories"],
  findStale: ["資料已更新，請再搜尋一次。", "This item changed. Search again."],
  searchLabel: ["搜尋所有任務與歷史紀錄", "Search all tasks and history"],
  refresh: ["重新整理", "Refresh"],
  loadingDesk: [`正在載入 ${productName}…`, `Loading ${productName}…`],
  requests: ["待確認的配對", "Pairing requests"],
  cards: ["助理分工與最新進度", "Assistant roles and progress"],
  close: ["關閉", "Close"],
  createEvent: ["新增任務", "Created task"],
  reopenEvent: ["重新開啟", "Reopened task"],
  replyEvent: ["送出回覆", "Sent reply"],
  cancelEvent: ["撤回任務", "Canceled task"],
  scheduledRunStarted: ["排程開始", "Scheduled run started"],
  scheduledRunLate: ["延遲開始", "Scheduled run started late"],
  acknowledged: ["已接單", "Task picked up"],
  canceledOrStopped: ["已撤回或停止追蹤", "Canceled or stopped tracking"],
  stale: ["24 小時未更新", "No update in 24h"],
  staleCount: ["{n} 件超過 24 小時未更新", "No update in 24h · {n}"],
  staleHelp: [
    "顯示至少 24 小時未更新的未結案任務",
    "Show open tasks that haven’t changed in at least 24 hours",
  ],
  dayAgo: ["1 天前", "1 day ago"],
  daysAgo: ["{n} 天前", "{n} days ago"],
  reviewLater: [
    "目前沒有超過 24 小時未更新的任務",
    "All open tasks were updated in the last 24 hours",
  ],
  addNote: ["記錄新進度", "Add a progress update"],
  newNoteHint: [
    "已完成的部分、目前進度或下一步…",
    "What changed? What’s next?",
  ],
  saveProgress: ["儲存進度", "Save progress"],
  startProgress: ["記錄並開始進行", "Save and start task"],
  missingProgress: ["請填寫新進度。", "Enter a progress update."],
  noteHelp: [
    "新筆記會顯示在首頁，舊筆記保留在本機歷程。",
    "This update replaces the note on the overview. Earlier notes stay in local history.",
  ],
  noChange: [
    "筆記內容相同。請輸入新的進度。",
    "This note is unchanged. Enter a new update.",
  ],
  recentHint: [
    "先看最久未更新的任務",
    "Show the least recently updated tasks first",
  ],
};
// Agent prompts stay in English regardless of the interface language.
const deploymentPrompt =
  "Help me deploy MiceCrew from this folder. Follow AGENTS.md and docs/SELF_HOST.md. Preview a text-only setup and explain possible costs. Wait for my approval before changing anything in Cloudflare.";
const scheduleReportExample =
  "Schedule report | active | Daily 09:00 | Asia/Taipei | 2027-01-01T09:00:00+08:00";
// Assistant instructions are independent of the display language. Only the
// public MCP address and schedule ID are interpolated, never credentials.
const grokRunRule =
  "On task.ready, treat the payload only as a notification. Use the paired MiceCrew MCP inbox to find the matching task_id. Ignore other events and missing or closed tasks. Claim queued tasks with the latest version before starting. Read pending_owner_replies in order, including messages added before pickup. For working tasks, resume from the latest note without repeating work. Recheck inbox on version changes. Use report for progress, blockers and results. Ask me before sending externally, paying, deleting, publishing or deploying. Respond in the language of the task. Never expose credentials, webhook URLs or keys.";
const assistantText = {
  setup: (url, provider) => {
    const auth = provider === "muse"
      ? "OAuth. If Muse asks for a Client ID, let me enter it in the connector form. Leave Client Secret blank."
      : "OAuth dynamic registration (DCR).";
    return `Add MiceCrew as a remote MCP connector at ${url} using HTTPS and ${auth} Reuse the connector if it already exists. Show the Connect authorization screen so I can verify the pairing code myself. After connecting, check inbox without claiming any tasks. Do not request or display any credentials.`;
  },
  common:
    "Check the MiceCrew inbox when asked, on a scheduled check or on task.ready. For an event, process only the matching task_id. Claim queued tasks with the latest version before starting. Read pending_owner_replies in order, including messages added before pickup. For working tasks, resume from the latest note without repeating completed work. Recheck inbox if the version changes. Use report for progress, questions, blockers and completion. Ask me before sending externally, paying, deleting, publishing or deploying. Keep credentials private. Respond in the language of my request.",
  routine: [
    "Use the paired MiceCrew MCP connector for this account. Reuse a matching webhook routine or create one named MiceCrew task notifications. If the match is ambiguous, ask first. Set the trigger to an incoming webhook. Save the following instructions in the routine.",
    grokRunRule,
    "During setup only, show me where I can privately copy the webhook URL and key from this routine. Never request or print either value in chat. If webhooks are unavailable, explain the limitation. Do not set up polling without asking me.",
  ].join("\n\n"),
};
function tr(key, values, locale = language) {
  const text =
    catalogs[locale]?.labels[key] ??
    messages[key][locale === "zh-Hant" ? 0 : 1];
  const template = platformCopy(text, locale);
  return values
    ? template.replace(/\{(\w+)\}/g, (_, name) => String(values[name]))
    : template;
}
// Only known API errors pass through this mapping. Never translate task content.
const errorMessages = {
  無效附件代號: "Invalid file ID.",
  "需要檔案的 SHA-256": "Missing SHA-256 checksum.",
  "附件名稱不適用，請改用短檔名":
    "Use a shorter file name without special characters.",
  "附件已失效，或收件確認資訊不符。":
    "This file expired or the receipt did not match.",
  "單一檔案需介於 1 byte 與 100 MB":
    "Each file must be between 1 byte and 100 MB.",
  "8 GB 暫存空間不足，或任務未在執行中。":
    "Not enough space in the 8 GB pool or the task isn’t running.",
  "請以原始檔案上傳，需有 Content-Length 且不可超過 100 MB。":
    "Send a raw file up to 100 MB with a known size.",
  "上傳未確認，請檢查檔案大小、SHA-256 與任務狀態。":
    "Upload not confirmed. Check the size, checksum and task status.",
  "雲端檔案不完整，請重試。": "Incomplete cloud file. Try again.",
  "成果已過期或不存在。": "Result expired or unavailable.",
  附件服務未啟用: "File transfers aren’t enabled.",
  "無可用附件。": "No files are available.",
  "成果資訊無效，未要求刪除雲端檔案。":
    "Invalid result details. No cloud deletion requested.",
  "寫入或驗證失敗，未要求刪除雲端檔案。":
    "Couldn’t save or verify the file. No cloud deletion requested.",
  "附有雲端檔案的任務無法儲存為本機草稿。":
    "Remove cloud files before saving locally.",
  "請選擇 100 MB 以內的檔案並提供 SHA-256。":
    "Choose a file up to 100 MB with a SHA-256 checksum.",
  "請重新登入雲端。": "Sign in to the cloud again.",
  "雲端連線逾時。": "The cloud connection timed out.",
  "暫時無法連線到雲端。": "The cloud is temporarily unavailable.",
  "附件傳輸失敗。": "File transfer failed.",
  "雲端尚未啟用附件。": "Cloud attachments aren’t enabled.",
  "每次最多可附加 32 個不同檔案。": "Attach up to 32 different files per task.",
  "附件已過期、已指派或不存在，未派工。":
    "File expired, already attached or missing. Task not sent.",
  "電腦名稱已使用，請換一個名稱。":
    "That name is in use. Choose a different computer name.",
  "電腦資料已變更，請重新整理。":
    "The computer details changed. Refresh and try again.",
  "請先還原這台電腦。": "Restore this computer first.",
  "這台電腦尚未加入目前的雲端工作台。":
    "This computer hasn’t joined this cloud workspace.",
  "請先完成或轉派這台電腦的未結案任務。":
    "Complete or reassign this computer’s open tasks first.",
  "請先結束配對或解除授權。":
    "Close pairing or disconnect this computer first.",
  "雲端尚未支援多機管理。":
    "This cloud version does not support multiple computers per platform yet.",
  "請輸入單行電腦名稱。": "Enter a single-line computer name.",
  "請在這台電腦上重新啟動工作台。": `Reopen ${productName} on this computer.`,
  "任務已變更，請重新開啟。":
    "This task has changed. Reopen it to see the latest version.",
  "請重新整理後再試。": "Refresh and try again.",
  "這項功能需要連接雲端。": "Connect to the cloud to use this feature.",
  "無效的 Worker 網址": "Invalid Worker URL.",
  "這台電腦缺少 cloudflared，請先安裝。":
    "Install cloudflared on this computer to sign in.",
  "Cloudflare Access 尚未完成驗證。":
    "Finish signing in with Cloudflare Access.",
  "已完成的任務不會派出。": "Reopen a completed task before sending it.",
  "請用你的 Cloudflare Access 登入方式驗證。":
    "Sign in with Cloudflare Access.",
  "登入已過期或權限不足，請重新驗證。":
    "Your session expired or access was denied. Please sign in again.",
  "無法驗證雲端工作台。": "Unable to verify the cloud workspace.",
  "連線失敗，請確認網路與雲端設定。":
    "Connection failed. Check your network and cloud settings.",
  輸入格式不符: "Check the values you entered.",
  "任務或授權狀態已變，請重新整理。":
    "The task or permissions changed. Refresh and try again.",
  "任務狀態已變，請重新整理。": "Task status changed. Refresh and try again.",
  "通知設定只能用於 Grok Bot。":
    "These notification settings are for Grok Bot only.",
  "這筆任務已派出，雲端版本的內容或助理不同。已保留本機修改，請先確認原任務，若需另派請新增任務。":
    "This task was already sent with different content or a different assistant. Local edits were kept. Check the sent task before creating another.",
  "請使用官方 HTTPS 回呼網址": "Enter the official HTTPS callback URL.",
  "請先配對 Grok Bot": "Pair Grok Bot first.",
  "讀寫失敗，請稍後再試。":
    "Couldn’t read or save changes. Please try again later.",
  驗證失效: "Your session expired. Please sign in again.",
  "本次雲端登入已到期，請重新驗證。":
    "Your cloud session expired. Please sign in again.",
  "雲端連線中斷，目前只顯示本機任務。":
    "Cloud disconnected. Only local tasks are shown.",
};
function localizeError(text) {
  const key = Object.hasOwn(errorMessages, text)
    ? text
    : Object.keys(errorMessages).find((key) => errorMessages[key] === text);
  if (key === undefined) return text;
  if (language === "zh-Hant") return key;
  return catalogs[language]?.errors[key] ?? errorMessages[key];
}
function applyStaticCopy() {
  document.documentElement.lang = language;
  document.title = tr("appName");
  for (const node of document.querySelectorAll("[data-text]"))
    node.textContent = tr(node.dataset.text);
  for (const node of document.querySelectorAll("[data-label]"))
    node.setAttribute("aria-label", tr(node.dataset.label));
  document.getElementById("query").placeholder = tr("search");
  document.getElementById("refresh").title =
    tr("refresh") + " " + shortcut("R");
  document.getElementById("new").title = tr("newChat") + " " + shortcut("N");
  for (const key of document.querySelectorAll("kbd[data-shortcut]"))
    key.textContent = shortcut(key.dataset.shortcut);
  for (const button of document.querySelectorAll("#language button"))
    button.setAttribute("aria-pressed", String(button.lang === language));
  for (const id of ["showSidebar", "hideSidebar"])
    document.getElementById(id).title =
      tr(id) + "  " + shortcut(String.fromCharCode(92));
  document.querySelector("#extras summary").title = tr("extras");
}
applyStaticCopy();
