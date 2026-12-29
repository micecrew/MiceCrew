// The calendar uses the same machine IDs, conversation turns, and download
// controls as the rest of the board. All execution and deadlines live in D1.
Object.assign(messages, {
  planNew: ["新增排程", "New schedule"],
  planMarks: [
    "請 AI 設定排程或查看任務標記",
    "AI schedule requests and task notes",
  ],
  planAlt: [
    "需要平日或每月執行？改請 AI 在原 App 設定",
    "For weekdays or a monthly schedule, ask the AI to set it up in its app",
  ],
  planCenter: ["排程", "Schedules"],
  planOverview: ["所有排程", "All schedules"],
  planEmpty: ["還沒有排程", "No schedules yet"],
  planFirst: [
    "把重複的工作交給 AI。設定一次，之後由工作台按時派工。",
    `Choose a computer and a repeat time. ${productName} will send the task on schedule.`,
  ],
  planFilter: ["搜尋排程", "Search schedules"],
  planAll: ["全部", "All"],
  planPaused: ["已暫停", "Paused"],
  planHealth: ["待處理", "Needs attention"],
  planNormal: ["已排定", "Scheduled"],
  planAlerts: ["有 {n} 個排程需要留意", "Schedules needing attention · {n}"],
  planSkip: ["排程未執行", "Skipped run"],
  planEdit: ["編輯排程", "Edit schedule"],
  planDevice: ["派給誰？", "Assign to"],
  planMonitorDevice: ["由哪台電腦回報？", "Reports from"],
  planByDesk: ["由 MiceCrew 定時派工", "Schedule with MiceCrew"],
  planByApp: ["請 AI 在原 App 設定", "Ask AI to schedule in its app"],
  planByReport: ["已有排程，只追蹤回報", "Track an existing schedule"],
  planDeskInfo: [
    "每次到點就送出新任務，Mac 關機也能派工。",
    "Send a new task each time, even when your Mac is off.",
  ],
  planAppInfo: [
    "只送一次設定要求，等 AI 確認，再逐次回報。",
    "Send one setup request. The AI confirms and reports each run.",
  ],
  planReportInfo: [
    "工作留在原 App 執行，漏報時提醒你。",
    "Keep it running in its app and get alerts for missed reports.",
  ],
  planSwitchMode: ["更改", "Change"],
  planAtTime: ["何時執行？", "When"],
  planReportTime: ["何時回報？", "Report due"],
  planLocalTime: [
    "時間依此 Mac 的時區 {zone}",
    "Times use this Mac’s time zone · {zone}",
  ],
  planMode: ["執行方式", "Run method"],
  planDispatch: ["自動派工", "Auto-dispatch"],
  planMonitor: ["只追蹤回報", "Track reports only"],
  planNative: ["原 App 排程＋回報", "Schedule in app + report"],
  planNativeNote: [
    "只送出一次設定要求。AI 確認登記後才會出現在排程清單。",
    "Sends one setup request. The schedule appears once the AI confirms registration.",
  ],
  planNativePrompt: [
    "預覽任務與英文 MCP 指令",
    "Preview task and English MCP instructions",
  ],
  planNativeSend: ["送出排程要求", "Send schedule request"],
  planNativeShifted: [
    "剛才的開始時間已過，已更新預覽。請確認下次時間再送出。",
    "The start time has passed. Check the updated preview before sending.",
  ],
  planNativePreview: [
    "{name} · 預計{time}開始，{repeat}執行並回報。",
    "{name} · Start {time}, run and report {repeat}.",
  ],
  planNativeAuth: [
    "請先在「連線與權限」配對這台電腦，再開啟「同步既有任務與排程」。",
    "Pair this computer and enable “Sync existing tasks and schedules” in Connections.",
  ],
  planNativePending: [
    "已送出設定要求。AI 確認登記後，這項排程才會出現在排程清單。",
    "Request sent. The schedule will appear once the AI registers it.",
  ],
  planDispatchNote: [
    "工作台會定時派工，Mac 可以關機。原 App 已有排程時，選「只追蹤回報」。",
    `${productName} sends tasks even when your Mac is off. If the other app already runs this task, choose “Track reports only”.`,
  ],
  planMonitorNote: [
    "原 App 負責執行。工作台只等 AI 回報，沒收到時會提醒你。",
    `The other app runs the task. ${productName} only tracks reports and flags missed ones.`,
  ],
  planSetup: [
    "複製回報指令到原 App",
    "Reporting instructions for the other app",
  ],
  planActivate: [
    "請在「連線與權限」為這台電腦開啟「同步既有任務與排程」。",
    "Turn on “Sync existing tasks and schedules” for this computer in Connections.",
  ],
  planAuth: [
    "這台電腦尚未連線。可先存為暫停，配對後再恢復。",
    "Save this schedule paused, then pair this computer and resume it.",
  ],
  planPoll: [
    "這台電腦沒有即時通知，請讓 AI 定期查收任務。",
    "This computer has no wake-up notification. Have the AI check its inbox regularly.",
  ],
  planTitle: ["名稱", "Name"],
  planText: ["要做什麼？", "What should the AI do?"],
  planFreq: ["重複", "Repeat"],
  planDifferent: [
    "你寫了「{phrase}」，目前設定為{current}",
    "You wrote “{phrase}”. Current setting is {current}.",
  ],
  planUseFrequency: ["改為{value}", "Use {value}"],
  planEveryM: ["每 {n} 分鐘", "Every {n} min"],
  planEveryH: ["每 {n} 小時", "Every {n} hours"],
  planHourly: ["每小時", "Hourly"],
  planDaily: ["每天", "Daily"],
  planWeekly: ["每週", "Weekly"],
  planCustom: ["自訂間隔", "Custom interval"],
  planMinutes: ["間隔（分鐘）", "Interval (min)"],
  planMore: ["更多設定", "More options"],
  planGrace: ["容許延遲（分鐘）", "Start grace (min)"],
  planTimeout: ["無進度提醒（分鐘）", "No update after (min)"],
  planZone: [
    "{zone} · 固定間隔，採用這台 Mac 的時間",
    "{zone} · Fixed intervals, shown in Mac time",
  ],
  planSave: ["儲存變更", "Save changes"],
  planSaveOff: ["儲存為暫停", "Save paused"],
  planSaved: ["已儲存排程", "Schedule saved"],
  planDetail: ["執行紀錄", "Run history"],
  planLast: ["最近一次", "Latest run"],
  planLastOK: ["上次完成", "Last completed"],
  planNoRun: ["還沒執行過", "No runs yet"],
  planMoreRuns: ["載入更早紀錄", "Load earlier runs"],
  planOpen: ["查看對話", "Open conversation"],
  planLoading: ["讀取執行紀錄…", "Loading runs…"],
  planFailed: ["無法讀取執行紀錄", "Could not load run history"],
  planIssue_offline: ["連線或授權失效", "Connection expired"],
  planIssue_sync_off: ["尚未開啟排程同步", "Schedule sync is off"],
  planIssue_overdue: ["已超過預定時間", "Overdue"],
  planIssue_missed: ["沒收到本次回報", "No report received"],
  planIssue_overlap: ["上一輪未結束，已跳過", "Skipped while busy"],
  planIssue_skipped: ["先前有漏跑", "Earlier slots missed"],
  planIssue_delivery_failed: ["無法通知 AI 接單", "Couldn’t notify the AI"],
  planIssue_unclaimed: ["AI 還沒接單", "Task not picked up"],
  planIssue_stalled: ["很久沒有新進度", "No recent progress"],
  planIssue_waiting: ["等你回覆", "Needs your reply"],
  planIssue_blocked: ["需要協助", "Needs help"],
  planGaps: ["先前另有 {n} 輪漏跑", "{n} earlier slots missed"],
  planDelay: [
    "延遲 {g} 分鐘或超過 {t} 分鐘沒有進度時提醒",
    "Alert after {g} min late or {t} min without progress",
  ],
  planNameHint: [
    "留空時使用任務第一行",
    "Defaults to the first line of the task",
  ],
  planTaskHint: [
    "描述每一輪要做的工作和希望收到的成果",
    "Describe what to do and deliver on every run",
  ],
  planPromptHint: [
    "已有排程在其他 App 執行？新增時選「只追蹤回報」，避免重複派工。",
    "Already scheduled in another app? Choose “Track reports only” to avoid duplicate runs.",
  ],
  planNoConnect: [
    "請先連線或開啟同步，再恢復這項排程。",
    "Connect or enable sync before resuming this schedule.",
  ],
  planTimeError: [
    "請選擇有效的日期和間隔，容許延遲不可超過間隔。",
    "Choose a valid time and keep the grace period within the interval.",
  ],
  planLiveHelp: [
    "暫停只停止未來派工，已送出的任務請到對話處理。",
    "Pausing stops future dispatches. Manage existing work in the conversation.",
  ],
  planMarksHelp: [
    "這裡保存請 AI 在原 App 設定的排程、AI 回報和你的標記。工作台不會依這些紀錄自動派工。",
    `These are requests to an AI, its reports and your own notes. ${productName} won’t dispatch tasks from these records.`,
  ],
  planExpected: ["要追蹤什麼工作？", "Which routine are you tracking?"],
  planExpectedHint: [
    "簡述原 App 已在執行的工作，方便日後辨識",
    "Describe the existing routine so you can recognize it later",
  ],
  planStartDispatch: ["建立排程", "Create schedule"],
  planStartMonitor: ["開始追蹤", "Track reports"],
  planPauseAuto: ["暫停派工", "Pause dispatch"],
  planResumeAuto: ["恢復派工", "Resume dispatch"],
  planPauseTrack: ["暫停追蹤", "Pause tracking"],
  planResumeTrack: ["恢復追蹤", "Resume tracking"],
  planTrackHelp: [
    "暫停追蹤不會停止原 App 的排程。",
    "Pausing tracking leaves the routine running in the original app.",
  ],
  planTrackPaused: [
    "追蹤已暫停，原 App 的排程仍可能執行。",
    "Tracking is paused. The other app may still run this routine.",
  ],
  planDispatchPaused: [
    "已暫停派工，不會送出新任務。",
    "Dispatch is paused. No new tasks will be sent.",
  ],
  planStillActive: [
    "已派出的任務仍在進行。",
    "An existing task is still open.",
  ],
  planPausedPreview: [
    "若現在恢復，預計{time} 派給 {name}。",
    "If resumed now, the next dispatch to {name} would be {time}.",
  ],
  planPreviewSend: [
    "預計{time} 派給 {name}，之後{repeat}派一次。",
    "Next dispatch to {name} · {time}. Repeats {repeat}.",
  ],
  planPreviewTrack: [
    "預計{time} 收到 {name} 的回報。工作台不會派工。",
    `Next report from {name} · {time}. ${productName} won’t dispatch this task.`,
  ],
  planPreviewHold: [
    "儲存後仍會暫停，等你手動恢復。",
    "This will stay paused until you resume it.",
  ],
  planPreviewPick: [
    "選擇電腦，就能預覽下次時間。",
    "Choose a computer to preview the next time.",
  ],
  planPreviewTime: [
    "請選擇有效的開始時間和重複間隔。",
    "Choose a valid start time and repeat interval.",
  ],
  planNowSlot: [
    "已到預定時間，等待工作台更新。",
    "The scheduled time has arrived. Waiting for an update.",
  ],
  planSlotDue: ["預定派工", "Scheduled dispatch"],
  planTrackDue: ["預定回報", "Expected report"],
  planNextAuto: ["下次派工", "Next dispatch"],
  planNextTrack: ["下次回報", "Next report"],
  planLastCancelled: ["上次取消", "Last canceled"],
  planNoReport: ["還沒收到回報", "No reports yet"],
  planToday: ["今天", "Today"],
  planTomorrow: ["明天", "Tomorrow"],
  planYesterday: ["昨天", "Yesterday"],
  planAt: ["{day} {clock}", "{day} at {clock}"],
  planDailyAt: ["每天 {clock}", "Daily at {clock}"],
  planWeeklyAt: ["每{day} {clock}", "Every {day} at {clock}"],
  planNoSend: ["目前不會自動派工", "No automatic tasks are scheduled"],
  planAllOff: [
    "選擇排程即可查看過去的成果，或恢復派工。",
    "Choose a schedule to see past results or resume dispatch.",
  ],
  planTrackingOnly: ["目前只追蹤回報", "Tracking reports only"],
  planWatchOff: ["追蹤已暫停", "Tracking is paused"],
  planOffMixed: ["派工和追蹤都已暫停", "Dispatch and tracking are paused"],
  planCountAttention: [
    "有 {n} 個排程需要你處理",
    "{n} schedules need attention",
  ],
  planOneAttention: ["有 1 個排程需要你處理", "One schedule needs attention"],
  planAttentionHelp: [
    "需要你處理的排程會排在最前面。",
    "Schedules needing attention come first.",
  ],
  planNextTitle: ["下次預定派工在{time}", "Next scheduled dispatch · {time}"],
  planNextTitleDue: ["已到派工時間", "A dispatch is due"],
  planActiveTitle: ["排程已啟用", "Schedules are active"],
  planEmptyFilter: ["目前沒有符合的排程", "No schedules match these filters"],
  planFiltered: ["符合條件的排程 · {n}", "Matching schedules · {n}"],
  planClear: ["清除篩選", "Clear filters"],
  planOK: ["目前沒有待處理的排程", "No schedules need attention"],
  planEmptyPaused: ["目前沒有暫停的排程", "No paused schedules"],
  planNoNext: ["時間待確認", "Time not confirmed"],
  planNoDuplicate: [
    "同一台電腦已有同名或內容相同的排程，請先確認是否重複。",
    "This computer has a schedule with the same name or instructions. Check for duplicates before saving.",
  ],
  planThisRun: ["這一輪", "Current run"],
  planReply: ["前往回覆", "Reply in chat"],
  planFix: ["查看問題", "Review task"],
  planInstructions: ["工作內容與提醒", "Task and reminders"],
  planSetupHelp: [
    "把下方指令加到原 App 已有的排程，AI 才能回報執行結果。",
    "Add these instructions to the existing routine so the AI can send reports.",
  ],
  planRunAt: ["{time} 排定", "Scheduled {time}"],
  planDoneAt: ["{time} 完成", "Completed {time}"],
  planSeeReport: ["查看回報", "View report"],
  planHistoryEmpty: [
    "第一次派工後，這裡會顯示進度與成果。",
    "Progress and results will appear after the first dispatch.",
  ],
  planHelp_waiting: [
    "打開對話，回覆 AI 提出的問題。",
    "Open the conversation to answer the AI’s question.",
  ],
  planHelp_blocked: [
    "這次工作遇到阻礙，請查看 AI 的回報。",
    "This run is blocked. Check the AI’s message.",
  ],
  planHelp_missed: [
    "請確認原 App 的排程有執行，並已加入回報指令。",
    "Check that the original routine ran and includes the reporting instructions.",
  ],
  planHelp_skipped: [
    "部分輪次未執行，請在下方查看紀錄。",
    "Some runs were skipped. Check the history below.",
  ],
  planHelp_overlap: [
    "這次已跳過，請先查看還沒結束的任務。",
    "This run was skipped. Check the previous task.",
  ],
  planHelp_overdue: [
    "排程已過預定時間，請重新整理，確認最近的進度。",
    "The scheduled time has passed. Refresh to check the latest progress.",
  ],
  planHelp_unclaimed: [
    "請確認 AI 有定期查收工作台的任務。",
    `Check that the AI is checking its ${productName} inbox.`,
  ],
  planHelp_delivery_failed: [
    "請到原 App 確認 AI 有定期查收工作台的任務。",
    `Check in the other app that the AI is polling its ${productName} inbox.`,
  ],
  planHelp_stalled: [
    "打開對話查看最後一次進度，再到原 App 確認是否仍在執行。",
    "Read the last update, then check in the original app whether the task is still running.",
  ],
  planHelp_offline: [
    "請在「連線與權限」重新連接這台電腦。",
    "Reconnect this computer in Connections.",
  ],
  planHelp_sync_off: [
    "請在「連線與權限」開啟「同步既有任務與排程」。",
    "Turn on “Sync existing tasks and schedules” in Connections.",
  ],
  planOneReply: ["{name} 正在等你回覆", "{name} needs your reply"],
  planStartDay: ["開始日期", "Start date"],
  planCustomDate: ["指定日期", "Pick a date"],
  planPendingHint: [
    "這一輪如果還沒結束，下次會跳過。",
    "If this run is still open, the next dispatch will be skipped.",
  ],
  planMonitorSetup: [
    "請確認原 App 的排程已加入回報指令，這裡只會追蹤進度。",
    `Add reporting instructions in the original app. ${productName} only tracks progress.`,
  ],
  planActiveHelp: [
    "工作台會自動派給 {name}，不需要開著 Mac。",
    `${productName} will send the task to {name} even when your Mac is off.`,
  ],
  planWatchOffHelp: [
    "工作台已停止等候回報，原 App 的排程仍可能執行。",
    `${productName} is not expecting reports. The original routine may still run.`,
  ],
  planMarksTitle: ["排程要求與標記", "Requests and notes"],
  planNotCloud: [
    "這裡只記錄排程要求和標記。登入支援排程的雲端工作台後，才能自動派工。",
    "This view records requests and notes. Sign in to a cloud workspace with scheduling to dispatch automatically.",
  ],
  planDemoHint: [
    "示範資料只供查看，不會自動派工。",
    "Sample schedules are read-only and send no tasks.",
  ],
  planRequestsOnly: ["排程要求", "Schedule request"],
  planOffThread: ["排程已暫停", "Schedule paused"],
  planEditNote: [
    "會依照下方的時間自動派工。若上一輪還沒結束，就會跳過一次。",
    `${productName} uses the times below. An unfinished task prevents the next dispatch.`,
  ],
  planNotConnected: ["未連線", "Not connected"],
  planWatching: ["追蹤中", "Tracking"],
});
function reportingInstructions(id, filesEnabled) {
  const guide = "When this routine runs in the original app, call my_schedules through this computer's paired MCP connection. For the enabled schedule " + id + ", pass its exact current_slot to begin_schedule_run as scheduled_for. Never repeat completed work. Use the returned task_id and latest version with report for progress, blockers and completion. ";
  return guide + (filesEnabled
    ? "For each authorized result file, use request_upload, complete the upload and verify with list_files before reporting done with a summary."
    : "This workspace is text-only. Report a final text summary.");
}
Object.assign(errorMessages, {
  "排程不存在，或設定已更新。請重新整理。": "This schedule is missing or has changed. Refresh the list.",
  "時間、間隔或版本不正確。": "Invalid time, interval or version.",
  "無效排程代號": "Invalid schedule ID.",
  "請提供含時區的 ISO 日期。": "Provide an ISO date with a time zone.",
  "首次時間請指定到整分鐘。": "Specify the first run on a whole minute.",
  "找不到可用電腦。": "No available computer found.",
  "請先配對這台電腦或重新授權。": "Pair this computer or renew its authorization first.",
  "請先在「連線與權限」允許這台電腦同步既有任務摘要。": "Enable sync for this computer in Connections first.",
  "排程代號重複、權限已變或已達每台 100 個的上限。": "The schedule ID is duplicated, permissions changed or the limit of 100 schedules per computer was reached.",
  "這個排程代號已用於其他設定。": "This schedule ID is already in use with different settings.",
  "請先由本人開啟同步既有任務摘要。": "The owner must enable sync for existing tasks first.",
  "需要原平台排程代號。": "Provide the original app's schedule ID.",
  "排程已暫停，請由本人檢查。": "This schedule is paused. Ask the owner to review it.",
  "排程未啟用或無權使用。": "This schedule is inactive or unavailable to this computer.",
  "時段不符。請以 my_schedules 的 current_slot 開始。": "The slot differs. Use current_slot from my_schedules.",
  "排程已變更。請重新查詢。": "This schedule changed. Refresh it before retrying.",
});
const planView = {};
function resetSchedules() {
  Object.assign(planView, {
    filter: "all",
    disclosures: new Set(),
    search: "",
    checkAfter: Infinity,
    legacy: false,
    agent: "",
    id: null,
    rows: [],
    cursor: null,
    loaded: false,
    pending: false,
    failed: false,
    rev: null,
    token: {},
  });
}
resetSchedules();
const plans = () => model?.schedules || [];
const scheduleAlertCount = () => plans().filter((s) => s.alerts.length).length;
const planIssue = (k) =>
  messages["planIssue_" + k] ? tr("planIssue_" + k) : tr("planHealth");
function cadence(n) {
  return n === 1440
    ? tr("planDaily")
    : n === 10080
      ? tr("planWeekly")
      : n === 60
        ? tr("planHourly")
        : n % 60 === 0
          ? tr("planEveryH", { n: n / 60 })
          : tr("planEveryM", { n });
}
const planMode = (s) =>
  tr(s.mode === "dispatch" ? "planDispatch" : "planMonitor");
function planReady(agent, mode) {
  return (
    authorized(agent) &&
    (mode === "dispatch" || model.tracking?.includes(agent))
  );
}
function planHint(agent, mode) {
  if (!authorized(agent))
    return tr(mode === "native" ? "planNativeAuth" : "planAuth");
  if (mode !== "dispatch" && !model.tracking?.includes(agent))
    return tr("planActivate");
  if (mode === "monitor") return "";
  return model.hooks?.some((x) => x.agent === agent && x.expires > Date.now())
    ? ""
    : tr("planPoll");
}
// Only use a forecast for the editor and for "if resumed now". Existing
// schedules and completed runs always display the server's actual timestamps.
function planTime(at, now = Date.now()) {
  if (!Number.isFinite(at)) return tr("planNoNext");
  const d = new Date(at);
  const day = new Date(now);
  const label = (offset) => {
    const other = new Date(day);
    other.setDate(day.getDate() + offset);
    return other.toDateString() === d.toDateString();
  };
  const stamp = label(0)
    ? tr("planToday")
    : label(1)
      ? tr("planTomorrow")
      : label(-1)
        ? tr("planYesterday")
        : d.toLocaleDateString(locale(), {
            month: "short",
            day: "numeric",
            year: day.getFullYear() !== d.getFullYear() ? "numeric" : undefined,
          });
  return tr("planAt", { day: stamp, clock: clock(at) });
}
function planRhythm(s) {
  const at = (s.enabled && s.next_due) || s.anchor;
  if (Number.isFinite(at)) {
    if (s.interval_minutes === 1440)
      return tr("planDailyAt", { clock: clock(at) });
    if (s.interval_minutes === 10080)
      return tr("planWeeklyAt", {
        day: new Date(at).toLocaleDateString(locale(), { weekday: "long" }),
        clock: clock(at),
      });
  }
  return cadence(s.interval_minutes);
}
function planForecast(anchor, minutes, now = Date.now()) {
  const step = minutes * 60000;
  return anchor + Math.max(0, Math.ceil((now - anchor) / step)) * step;
}
function planWhen(s) {
  const due =
    s.enabled && (s.active_run || (s.next_due && s.next_due <= Date.now()));
  return tr(
    s.mode === "monitor"
      ? due
        ? "planTrackDue"
        : "planNextTrack"
      : due
        ? "planSlotDue"
        : "planNextAuto",
  );
}
function planIdentity(s) {
  return [model.agents[s.agent], planRhythm(s), planMode(s)].join(" · ");
}
function planPreview(agent, mode, next, interval) {
  const name = model.agents[agent],
    stamp = planTime(next);
  if (!Number.isFinite(next)) return tr("planNoNext");
  if (next <= Date.now()) return tr("planNowSlot");
  return tr(mode === "monitor" ? "planPreviewTrack" : "planPreviewSend", {
    name,
    time: stamp,
    repeat: cadence(interval).toLocaleLowerCase(),
  });
}
// A relative day or a hypothetical restart can change even if rev does not.
function updateScheduleTimes() {
  content.querySelector(".cycle-form")?.refreshPreview?.();
  if (page !== "schedules" || !canPlan() || planView.legacy) return;
  const now = Date.now();
  if (now >= planView.checkAfter) renderSchedules();
}
function nextTimeBoundary() {
  const tomorrow = new Date();
  tomorrow.setHours(24, 0, 0, 0);
  let next = tomorrow.getTime();
  const now = Date.now();
  for (const s of plans()) {
    if (s.next_due > now) next = Math.min(next, s.next_due);
    if (s.id === planView.id && !s.enabled && s.mode === "dispatch")
      next = Math.min(
        next,
        planForecast(s.anchor, s.interval_minutes, now) + 1,
      );
  }
  return next;
}
// A local calendar date stays fixed while a form is open. Do not calculate
// "tomorrow" by adding 24 hours, which is wrong across clock changes.
function localDateValue(day) {
  return [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(2, "0"),
    String(day.getDate()).padStart(2, "0"),
  ].join("-");
}
function planStartFields(first) {
  const dates = field(tr("planStartDay"), "day", "select");
  const specific = field(tr("planCustomDate"), "date", "date");
  const at = field(tr("scheduleTime"), "clock", "time");
  const day = dates.lastChild,
    custom = specific.lastChild;
  const initial = localDateValue(first);
  custom.value = initial;
  custom.min = "2020-01-01";
  custom.max = "2100-01-01";
  custom.placeholder = "YYYY-MM-DD";
  at.lastChild.value = clock(first.getTime());
  at.lastChild.placeholder = "09:00";
  const buildDates = (selected) => {
    const list = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const label =
        i === 0
          ? tr("planToday")
          : i === 1
            ? tr("planTomorrow")
            : d.toLocaleDateString(locale(), { weekday: "short" });
      list.push(
        new Option(
          label +
            " · " +
            d.toLocaleDateString(locale(), {
              month: "numeric",
              day: "numeric",
            }),
          localDateValue(d),
        ),
      );
    }
    if (!list.some((o) => o.value === initial))
      list.unshift(new Option(first.toLocaleDateString(locale()), initial));
    list.push(new Option(tr("planCustomDate"), "custom"));
    if (selected !== "custom" && !list.some((o) => o.value === selected)) {
      custom.value = selected;
      selected = "custom";
    }
    day.replaceChildren(...list);
    day.value = selected;
    day.dataset.today = localDateValue(today);
  };
  buildDates(initial);
  const start = () => {
    if (day.dataset.today !== localDateValue(new Date())) buildDates(day.value);
    const other = day.value === "custom";
    specific.hidden = custom.disabled = !other;
    const ymd = other ? custom.value : day.value,
      hm = at.lastChild.value
        .trim()
        .replace(
          /^(\d{1,2}):?(\d{2})$/,
          (_, h, m) => h.padStart(2, "0") + ":" + m,
        );
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(ymd) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(hm)
    )
      return NaN;
    const stamp = new Date(ymd + "T" + hm);
    if (
      !Number.isFinite(+stamp) ||
      localDateValue(stamp) !== ymd ||
      clock(+stamp) !== hm
    )
      return NaN;
    return stamp.getTime();
  };
  return { dates, specific, at, start };
}
// "native" is a one-time setup request. It must never be saved through the
// recurring dispatch endpoint. The paired app registers the actual monitor.
function nativeScheduleRequest(instruction, title, startAt, minutes) {
  const first = new Date(startAt);
  const offset = -first.getTimezoneOffset();
  const pad = (n) => String(n).padStart(2, "0");
  const start =
    localDateValue(first) +
    "T" +
    clock(+first) +
    ":00" +
    (offset < 0 ? "-" : "+") +
    pad(Math.floor(Math.abs(offset) / 60)) +
    ":" +
    pad(Math.abs(offset) % 60);
  const { head, tail } = scheduleTemplate(
    "Every " + minutes + " min from " + start,
    systemZone,
    1,
    true,
    Boolean(model.storage),
  );
  return {
    title: title || taskParts(instruction).title,
    detail: [head, instruction, tail].join("\n\n"),
  };
}
// Offer only an interval, never schedule based on free text. The date and
// local time stay visible and editable. Ignore phrases inside the task body.
function suggestedCadence(text) {
  const start = text
    .trim()
    .normalize("NFKC")
    .replace(/^(?:請|请|please\b|por favor\b),?\s*/i, "");
  const simple =
    /^(每天|每日|每週|每周|每小[時时]|(?:daily|weekly|hourly|every day|every week|every hour|cada día|todos los días|cada semana|cada hora|diariamente|semanalmente)\b)/i.exec(
      start,
    );
  if (simple) {
    const phrase = simple[1];
    return {
      phrase,
      minutes: /週|周|week|semana/i.test(phrase)
        ? 10080
        : /小[時时]|hour|hora/i.test(phrase)
          ? 60
          : 1440,
    };
  }
  const number =
    /^(?:每(?:隔)?\s*|(?:every|cada)\s+)(\d{1,6})\s*(小[時时]|分[鐘钟]|(?:hours?|minutes?|horas?|minutos?)\b)/i.exec(
      start,
    );
  if (!number) return null;
  const minutes = Number(number[1]) * (/hour|hora|小[時时]/i.test(number[2]) ? 60 : 1);
  return minutes >= 10 && minutes <= 525600
    ? { phrase: number[0], minutes }
    : null;
}
function planEditor(existing = null, fromWriter = false) {
  if (!canPlan() || busy || dlg.open) return;
  const possible = availableMachines()
    .filter((m) => cloudTarget(m.agent))
    .sort((a, b) => Number(authorized(b.agent)) - Number(authorized(a.agent)));
  if (!possible.length) return setup();
  const id = existing?.id || crypto.randomUUID();
  const formNode = el("form", "", "cycle-form");
  const input = (key, name, type, max = 2000, required = true) =>
    field(tr(key), name, type, max, required);
  const target = input("planDevice", "agent", "select");
  const device = target.lastChild;
  for (const m of possible)
    device.add(
      new Option(
        model.agents[m.agent] +
          (authorized(m.agent) ? "" : " · " + tr("planNotConnected")),
        m.agent,
      ),
    );
  const preselected =
    existing?.agent ||
    (fromWriter && draftAgent) ||
    (possible.filter((x) => authorized(x.agent)).length === 1
      ? possible[0].agent
      : "");
  if (!preselected) device.prepend(new Option(tr("jumpTo"), ""));
  device.value = preselected;
  device.disabled = !!existing;
  const choice = el("details", "", "cycle-choice");
  const currentMode = el("b");
  const modeTitles = {
    dispatch: "planByDesk",
    native: "planByApp",
    monitor: "planByReport",
  };
  if (!existing) {
    const summary = el("summary");
    summary.append(
      icon("calendar"),
      currentMode,
      el("span", tr("planSwitchMode")),
      icon("down"),
    );
    const methods = el("fieldset", "", "cycle-options");
    methods.append(el("legend", tr("planMode")));
    for (const [value, description] of [
      ["dispatch", "planDeskInfo"],
      ["native", "planAppInfo"],
      ["monitor", "planReportInfo"],
    ]) {
      const radio = el("input");
      Object.assign(radio, {
        type: "radio",
        name: "mode",
        value,
        checked: value === "dispatch",
      });
      const label = el("label");
      const text = el("span");
      text.append(el("b", tr(modeTitles[value])), el("small", tr(description)));
      label.append(radio, text);
      methods.append(label);
    }
    choice.append(summary, methods);
    choice.ontoggle = () => {
      if (choice.open) choice.scrollIntoView({ block: "nearest" });
      else summary.scrollIntoView({ block: "nearest" });
    };
    methods.addEventListener("click", (event) => {
      if (event.target.type !== "radio") return;
      choice.open = false;
      summary.focus({ preventScroll: true });
    });
    formNode.append(target);
  }
  const method = () => existing?.mode || formNode.elements.mode.value;
  const title = input("planTitle", "title", "text", 140, false),
    body = input("planText", "instruction", "textarea", 4000);
  body.lastChild.rows = 3;
  body.lastChild.value =
    existing?.instruction || (fromWriter ? promptBox.value.trim() : "");
  title.lastChild.value = existing?.title || "";
  const nameFromContent = () =>
    Array.from(body.lastChild.value.trim().split("\n")[0])
      .slice(0, 48)
      .join("");
  const first = new Date(existing?.anchor ?? Date.now());
  if (!existing) {
    first.setHours(9, 0, 0, 0);
    if (first.getTime() <= Date.now()) first.setDate(first.getDate() + 1);
  }
  const { dates, specific, at, start } = planStartFields(first);
  const frequency = input("planFreq", "frequency", "select"),
    select = frequency.lastChild;
  const periods = [1440, 10080, 30, 60, 180, 360, 720];
  for (const minutes of periods)
    select.add(new Option(cadence(minutes), String(minutes)));
  select.add(new Option(tr("planCustom"), "custom"));
  const n = existing?.interval_minutes ?? 1440;
  select.value = periods.includes(n) ? String(n) : "custom";
  const numbers = (key, name, min, max, value) => {
    const x = input(key, name, "number");
    Object.assign(x.lastChild, { min, max, step: 1, value });
    return x;
  };
  const custom = numbers("planMinutes", "interval_minutes", 10, 525600, n);
  const grace = numbers(
    "planGrace",
    "grace_minutes",
    2,
    525600,
    existing?.grace_minutes ?? Math.min(15, n),
  );
  const timeout = numbers(
    "planTimeout",
    "timeout_minutes",
    5,
    43200,
    existing?.timeout_minutes ?? 180,
  );
  const details = el("details", "", "cycle-tuning");
  const two = (a, b) => {
    const e = el("div", "", "cycle-pair");
    e.append(a, b);
    return e;
  };
  const limits = two(grace, timeout);
  details.append(
    el("summary", tr("planMore")),
    title,
    limits,
    el(
      "small",
      tr("planZone", {
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    ),
  );
  const save = el("button", "", "primary");
  save.type = "submit";
  const note = el("small", "", "cycle-method"),
    hint = el("small", "", "cycle-warning"),
    connect = btn(tr("connections"), () => setup(device.value), "link"),
    previewLine = el("div", "", "cycle-preview"),
    summary = el("span"),
    duplicate = el("small", tr("planNoDuplicate"), "cycle-warning");
  previewLine.setAttribute("role", "status");
  previewLine.append(icon("calendar"), summary);
  const period = () =>
    Number(select.value === "custom" ? custom.lastChild.value : select.value);
  // Offer a correction only for a clear opening phrase. Never infer a time or save.
  const mismatch = el("div", "", "cycle-mismatch");
  const difference = el("span");
  difference.setAttribute("role", "status");
  const accept = btn(
    "",
    () => {
      const standard = periods.includes(Number(accept.value));
      if (!standard) custom.lastChild.value = accept.value;
      select.value = standard ? accept.value : "custom";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      select.focus();
      select.scrollIntoView({ block: "center" });
    },
    "link",
  );
  mismatch.append(difference, accept);
  const checkFrequency = (interval) => {
    const suggestion = !existing && suggestedCadence(body.lastChild.value);
    mismatch.hidden =
      !suggestion ||
      !Number.isInteger(interval) ||
      interval < 10 ||
      interval > 525600 ||
      interval === suggestion.minutes;
    if (mismatch.hidden) return;
    const { phrase, minutes: value } = suggestion;
    const copy = tr("planDifferent", { phrase, current: cadence(interval) });
    if (difference.textContent !== copy) difference.textContent = copy;
    accept.value = String(value);
    accept.textContent = tr("planUseFrequency", { value: cadence(value) });
  };

  const preview = el("details", "", "plan-preview");
  const message = el("div", "", "prompt-preview");
  message.tabIndex = 0;
  message.setAttribute("role", "region");
  message.setAttribute("aria-label", tr("planNativePrompt"));
  message.append(el("b"), el("p"));
  preview.append(el("summary", tr("planNativePrompt")), message);
  const lengthWarning = el("small", tr("scheduleLong"), "cycle-warning");
  let previewStart;
  const request = (startAt, interval) =>
    nativeScheduleRequest(
      body.lastChild.value.trim(),
      title.lastChild.value.trim(),
      startAt,
      interval,
    );

  const defaultGrace = Math.min(15, n);
  let graceChanged = !!existing && existing.grace_minutes !== defaultGrace;
  grace.lastChild.oninput = () => {
    graceChanged = true;
  };
  const change = () => {
    const mode = method();
    const monitor = mode === "monitor",
      native = mode === "native";
    const modeTitle = tr(modeTitles[mode]);
    if (currentMode.textContent !== modeTitle)
      currentMode.textContent = modeTitle;
    target.firstChild.textContent = tr(
      monitor ? "planMonitorDevice" : "planDevice",
    );
    timingTitle.textContent = tr(monitor ? "planReportTime" : "planAtTime");
    note.hidden = !existing && mode === "dispatch";
    const interval = period(),
      anchor = start();
    const valid =
      Number.isFinite(anchor) &&
      !(anchor % 60000) &&
      Number.isInteger(interval) &&
      interval >= 10 &&
      interval <= 525600;
    if (!graceChanged && valid) grace.lastChild.value = Math.min(15, interval);
    limits.hidden =
      grace.lastChild.disabled =
      timeout.lastChild.disabled =
        native;
    previewStart = native && valid ? planForecast(anchor, interval) : null;
    const setupTask = previewStart ? request(previewStart, interval) : null;
    formNode.querySelector(".cycle-alt")?.toggleAttribute("hidden", native);
    const tooLong = setupTask?.detail.length > 4000;
    preview.hidden = !setupTask;
    lengthWarning.hidden = !tooLong;
    fillSchedulePreview(message, setupTask);
    custom.hidden = custom.lastChild.disabled = select.value !== "custom";
    body.firstChild.textContent = tr(monitor ? "planExpected" : "planText");
    body.lastChild.placeholder = tr(
      monitor ? "planExpectedHint" : "planTaskHint",
    );
    note.textContent = tr(
      native
        ? "planNativeNote"
        : monitor
          ? "planMonitorNote"
          : existing
            ? "planEditNote"
            : "planDispatchNote",
    );
    hint.textContent = device.value ? planHint(device.value, mode) : "";
    const ready = planReady(device.value, mode);
    hint.hidden = !hint.textContent;
    connect.hidden = !device.value || ready;
    const defaultTitle = native
      ? taskParts(body.lastChild.value).title
      : nameFromContent();
    const name = title.lastChild.value.trim() || defaultTitle;
    title.lastChild.placeholder = defaultTitle || tr("planNameHint");
    duplicate.hidden =
      !name ||
      !plans().some(
        (s) =>
          s.id !== id &&
          s.agent === device.value &&
          (s.title === name || s.instruction === body.lastChild.value.trim()),
      );
    save.textContent = tr(
      native
        ? "planNativeSend"
        : existing
          ? "planSave"
          : device.value && !ready
            ? "planSaveOff"
            : monitor
              ? "planStartMonitor"
              : "planStartDispatch",
    );
    save.disabled =
      !device.value ||
      !valid ||
      !body.lastChild.value.trim() ||
      (!!existing?.enabled && !ready) ||
      (native && (!ready || tooLong));
    save.dataset.cadence =
      valid && device.value
        ? interval === 1440 || interval === 10080
          ? cadence(interval) + " " + clock(anchor)
          : cadence(interval)
        : "";
    checkFrequency(interval);
    if (!device.value) summary.textContent = tr("planPreviewPick");
    else if (!valid) summary.textContent = tr("planPreviewTime");
    else if (native)
      summary.textContent = tr("planNativePreview", {
        name: model.agents[device.value],
        time: planTime(previewStart),
        repeat: cadence(interval).toLocaleLowerCase(),
      });
    else if (!ready || (existing && !existing.enabled))
      summary.textContent = tr("planPreviewHold");
    else {
      const unchanged =
        existing &&
        existing.anchor === anchor &&
        existing.interval_minutes === interval;
      // New monitors also accept a report for a slot still in its grace period.
      const graceMs =
        monitor && !existing ? 60000 * Number(grace.lastChild.value) : 0;
      const next = unchanged
        ? existing.next_due
        : planForecast(anchor, interval, Date.now() - graceMs);
      summary.textContent = planPreview(device.value, mode, next, interval);
    }
  };
  formNode.addEventListener("input", change);
  formNode.addEventListener("change", change);
  formNode.refreshPreview = change;
  if (existing) {
    const selected = el("div", "", "cycle-fixed");
    selected.append(
      avatar(existing.agent),
      el("b", model.agents[existing.agent]),
      el("span", planMode(existing)),
    );
    formNode.append(selected);
  }
  const timing = el("div", "", "cycle-timing");
  timing.append(frequency, dates, at);
  const timingBlock = el("div", "", "cycle-when");
  const timingTitle = el("b");
  const zone = el("small", systemZone);
  zone.title = tr("planLocalTime", { zone: systemZone });
  const clockLabel = box(timingTitle, zone);
  timingBlock.append(clockLabel, timing, specific, custom);
  const footer = el("div", "", "cycle-footer");
  footer.append(mismatch, save);
  formNode.append(timingBlock, body);
  if (!existing) formNode.append(choice);
  formNode.append(
    note,
    previewLine,
    duplicate,
    hint,
    connect,
    lengthWarning,
    preview,
    details,
    footer,
  );
  if (fromWriter) {
    const alt = btn(
      tr("planAlt"),
      () => {
        promptBox.value = body.lastChild.value;
        if (device.value && authorized(device.value)) draftAgent = device.value;
        else draftAgent = "";
        dlg.close();
        renderWriter();
        editSchedule();
      },
      "link cycle-alt",
    );
    choice.append(alt);
  }
  change();
  formNode.addEventListener(
    "invalid",
    (event) => {
      if (details.contains(event.target)) details.open = true;
    },
    true,
  );
  formNode.onsubmit = async (e) => {
    e.preventDefault();
    const anchor = start(),
      interval_minutes = period(),
      grace_minutes = Number(grace.lastChild.value);
    if (
      !Number.isFinite(anchor) ||
      anchor < 1577836800000 ||
      anchor > 4102444800000
    )
      return error(tr("planPreviewTime"));
    const instruction = body.lastChild.value.trim();
    if (!device.value || !instruction) return error(tr("planTaskHint"));
    if (
      !Number.isInteger(interval_minutes) ||
      interval_minutes < 10 ||
      interval_minutes > 525600
    )
      return error(tr("planTimeError"));
    const mode = method();
    if (mode === "native") {
      if (!canPlan() || !planReady(device.value, mode)) {
        change();
        return error(planHint(device.value, mode) || tr("planNativeAuth"));
      }
      if (
        !Number.isInteger(interval_minutes) ||
        interval_minutes < 10 ||
        interval_minutes > 525600
      )
        return error(tr("planPreviewTime"));
      if (previewStart !== planForecast(anchor, interval_minutes)) {
        change();
        return error(tr("planNativeShifted"));
      }
      const parts = request(previewStart, interval_minutes);
      if (parts.detail.length > 4000) return error(tr("scheduleLong"));
      const result = await send(
        { op: "assign", agent: device.value, draft: id, ...parts },
        false,
        null,
        true,
      );
      if (!result?.ok || !canPlan()) return;
      if (content.firstChild === formNode && dlg.open) dlg.close();
      if (fromWriter) resetWriter();
      const task = fileTask("local-" + id);
      if (task) openThread(task);
      else if (page === "write") renderWriter();
      error(tr("planNativePending"));
      return;
    }
    if (grace_minutes > interval_minutes) {
      details.open = true;
      grace.lastChild.focus();
      return error(tr("planTimeError"));
    }
    if (existing?.enabled && !planReady(device.value, mode))
      return error(tr("planNoConnect"));
    const data = {
      title: title.lastChild.value.trim() || nameFromContent(),
      instruction,
      anchor,
      interval_minutes,
      grace_minutes,
      timeout_minutes: Number(timeout.lastChild.value),
    };
    const b = existing
      ? { op: "update_schedule", id, version: existing.version, ...data }
      : {
          op: "create_schedule",
          id,
          agent: device.value,
          mode,
          enabled: planReady(device.value, mode),
          ...data,
        };
    const result = await send(b);
    if (!result?.ok || !canPlan()) return;
    if (fromWriter) resetWriter();
    go("schedules");
    selectPlan(id);
    error(tr("planSaved"));
  };
  modal(tr(existing ? "planEdit" : "planNew"), formNode);
  if (!matchMedia("(max-height: 700px)").matches) {
    const initial = !device.value
      ? device
      : body.lastChild.value
        ? select
        : body.lastChild;
    initial.focus({ preventScroll: true });
  }
}
function selectPlan(id) {
  const { filter, agent } = planView;
  const previous = planView.id ? planView.search : $("query").value;
  resetSchedules();
  Object.assign(planView, { filter, agent, id, search: previous });
  $("query").value = id ? "" : previous || "";
  renderPage();
  window.scrollTo(0, 0);
}
function mainIssue(s) {
  return (
    ["waiting", "blocked"].find((k) => s.alerts.includes(k)) || s.alerts[0]
  );
}
function planState(s) {
  const issue = mainIssue(s);
  const x = el(
    "span",
    issue
      ? planIssue(issue)
      : !s.enabled
        ? tr("planOffThread")
        : s.active_run
          ? status[s.active_run.status]
          : tr(s.mode === "monitor" ? "planWatching" : "planNormal"),
    "cycle-state",
  );
  if (issue) x.classList.add("warning");
  else if (s.enabled) x.classList.add("on");
  return x;
}
function planToggle(s) {
  const tracking = s.mode === "monitor";
  const change = s.enabled
    ? tracking
      ? "planPauseTrack"
      : "planPauseAuto"
    : tracking
      ? "planResumeTrack"
      : "planResumeAuto";
  const connect = !s.enabled && !planReady(s.agent, s.mode);
  const action = btn(
    tr(connect ? "connections" : change),
    async () => {
      if (!s.enabled && !planReady(s.agent, s.mode)) return setup(s.agent);
      await send({
        op: "set_schedule_state",
        id: s.id,
        version: s.version,
        enabled: !s.enabled,
      });
    },
    s.enabled ? "" : "primary",
  );
  action.title = tr(
    connect ? "planNoConnect" : tracking ? "planTrackHelp" : "planLiveHelp",
  );
  return action;
}

const canPlan = () =>
  !!model && !model.local && !preview && Array.isArray(model.schedules);
function planNavigation(back = false) {
  const nav = el("div", "", "cycle-tabs");
  const count = scheduleIndex.size;
  const title = back
    ? tr("planOverview")
    : tr("planMarks") + (count ? " · " + count : "");
  const link = btn(
    title,
    () => {
      planView.legacy = !back;
      planView.id = null;
      planView.token = {};
      planView.pending = false;
      $("query").value = "";
      person = "";
      renderSchedules();
      window.scrollTo(0, 0);
    },
    "link",
  );
  if (back) link.prepend(icon("back"));
  else link.append(icon("arrow"));
  nav.append(link);
  return nav;
}
function planColumn(heading, value, cls = "") {
  const cell = el("span", "", "cycle-cell " + cls);
  cell.append(
    el("small", heading),
    typeof value === "string" ? el("span", value) : value,
  );
  return cell;
}
function recentPlanColumn(s) {
  const last = s.last_run,
    active = s.active_run;
  if (s.alerts.length)
    return planColumn(tr("planHealth"), planState(s), "cycle-issue");
  if (active)
    return planColumn(
      tr("planThisRun"),
      el("span", status[active.status], "cycle-state on"),
    );
  if (!last)
    return planColumn(
      tr("planLast"),
      tr(s.mode === "monitor" ? "planNoReport" : "planNoRun"),
    );
  if (last.skip_reason)
    return planColumn(tr("planLast"), planIssue(last.skip_reason));
  if (last.status === "done")
    return planColumn(
      tr("planLastOK"),
      planTime(last.updated || s.last_success),
    );
  if (last.status === "cancelled")
    return planColumn(tr("planLastCancelled"), planTime(last.updated));
  return planColumn(tr("planLast"), status[last.status] || tr("planNoReport"));
}
function nextPlanColumn(s) {
  const value = s.enabled
    ? el("span", planTime(s.next_due))
    : el("span", tr("planPaused"), "cycle-state");
  if (s.enabled && s.next_due) value.title = time(s.next_due);
  return planColumn(planWhen(s), value, "cycle-next");
}
function planRow(s) {
  const item = btn("", () => selectPlan(s.id), "cycle-row");
  const info = el("span", "", "cycle-info");
  const title = el("b", s.title, "cut"),
    meta = el("small", planIdentity(s));
  title.title = s.title;
  info.append(title, meta);
  item.append(
    avatar(s.agent),
    info,
    recentPlanColumn(s),
    nextPlanColumn(s),
    icon("arrow"),
  );
  return item;
}
function planIntro(rows) {
  const n = rows.filter((s) => s.alerts.length).length;
  const first = rows.find((s) => s.alerts.length);
  if (n === 1 && mainIssue(first) === "waiting")
    return [
      tr("planOneReply", { name: model.agents[first.agent] }),
      first.title,
    ];
  if (n === 1)
    return [
      tr("planOneAttention"),
      model.agents[first.agent] + " · " + planIssue(mainIssue(first)),
    ];
  if (n)
    return [
      tr(n === 1 ? "planOneAttention" : "planCountAttention", { n }),
      tr("planAttentionHelp"),
    ];
  const enabled = rows.filter((s) => s.enabled);
  const dispatch = enabled.filter((s) => s.mode === "dispatch");
  if (!enabled.length) {
    const track = rows.some((s) => s.mode === "monitor");
    if (track && rows.some((s) => s.mode === "dispatch"))
      return [tr("planOffMixed"), tr("planTrackHelp")];
    return track
      ? [tr("planWatchOff"), tr("planWatchOffHelp")]
      : [tr("planNoSend"), tr("planAllOff")];
  }
  if (!dispatch.length) return [tr("planTrackingOnly"), tr("planMonitorNote")];
  const next = dispatch
    .filter((s) => s.next_due)
    .sort((a, b) => a.next_due - b.next_due)[0];
  if (!next) return [tr("planActiveTitle"), ""];
  return [
    next.next_due <= Date.now()
      ? tr("planNextTitleDue")
      : tr("planNextTitle", { time: planTime(next.next_due) }),
    model.agents[next.agent] + " · " + next.title,
  ];
}
function renderSchedules() {
  const region = $("schedulePage");
  if (!canPlan() || planView.legacy) {
    renderScheduleMarks();
    if (!canPlan())
      region.prepend(
        el(
          "p",
          tr(preview ? "planDemoHint" : "planNotCloud"),
          "cycle-description",
        ),
      );
    else {
      $("headline").textContent = tr("planMarksTitle");
      region.prepend(
        planNavigation(true),
        el("p", tr("planMarksHelp"), "cycle-description"),
      );
    }
    return;
  }
  $("headline").textContent = tr("planCenter");
  $("query").placeholder = tr("planFilter");
  $("query").setAttribute("aria-label", tr("planFilter"));
  planView.checkAfter = nextTimeBoundary();
  const list = el("div", "", "cycle-list"),
    controls = el("div", "", "buttons"),
    toolbar = el("div", "", "cycle-toolbar"),
    intro = el("div", "", "cycle-intro"),
    heading = el("h2");
  list.id = "cycleList";
  controls.id = "cycleControls";
  heading.id = "cycleSection";
  intro.append(heading);
  toolbar.append(intro, controls);
  region.replaceChildren(toolbar, list);
  renderFileSummary();
  const q = query(),
    selected = !q && plans().find((s) => s.id === planView.id);
  $("pageFind").hidden = !!selected;
  if (selected) return planDetails(selected);

  const ids = [...new Set(plans().map((s) => s.agent))];
  if (!ids.includes(planView.agent)) planView.agent = "";
  const filtered = plans().filter(
    (s) =>
      (!planView.agent || s.agent === planView.agent) &&
      matches(
        q,
        s.title,
        s.instruction,
        planIdentity(s),
        s.external_id,
        s.last_run?.note,
        s.active_run?.note,
        s.alerts.map(planIssue).join(" "),
        !s.enabled ? tr("planPaused") : "",
      ),
  );
  const rows = filtered.filter(
    (s) =>
      planView.filter === "all" ||
      (planView.filter === "attention" ? s.alerts.length : !s.enabled),
  );
  const add = btn(tr("planNew"), () => planEditor(), "primary");
  add.prepend(icon("plus"));
  controls.append(add);
  if (!plans().length && !q) {
    const blank = el("div", "", "cycle-blank");
    blank.append(
      icon("calendar"),
      el("h3", tr("planEmpty")),
      el("p", tr("planFirst")),
      controls,
      el("small", tr("planPromptHint")),
    );
    toolbar.hidden = true;
    list.append(blank);
  } else {
    const focused = q || planView.agent || planView.filter !== "all";
    const [title, description] = focused
      ? [tr("planFiltered", { n: rows.length }), ""]
      : planIntro(rows);
    heading.textContent = title;
    if (description) {
      const desc = el("p", description, "cycle-description");
      intro.append(desc);
      const attention = rows.filter((s) => s.alerts.length);
      if (attention.length === 1) {
        const s = attention[0],
          live = s.active_run && fileTask(s.active_run.id);
        const reply = live && live.status === "waiting";
        const link = btn(
          tr(reply ? "planReply" : "planFix"),
          () => (reply ? openThread(live) : selectPlan(s.id)),
          "link cycle-direct",
        );
        link.append(icon("arrow"));
        desc.append(link);
      }
    }
    if (plans().length > 1 || focused) {
      const filters = el("div", "", "cycle-filters");
      const total = filtered.filter((s) => s.alerts.length).length;
      const group = segmented(
        [
          ["all", tr("planAll")],
          ["attention", tr("planHealth") + (total ? " " + total : "")],
          ["paused", tr("planPaused")],
        ],
        planView.filter,
        (k) => {
          planView.filter = k;
          renderSchedules();
        },
      );
      filters.append(group);
      if (ids.length > 1)
        filters.append(
          selectFilter(
            tr("byAgent"),
            [["", tr("allAgents")], ...ids.map((id) => [id, model.agents[id]])],
            planView.agent,
            (id) => {
              planView.agent = id;
              renderSchedules();
            },
          ),
        );
      list.before(filters);
    }
    if (!rows.length) {
      const empty = el("div", "", "cycle-blank");
      const none =
        q || planView.agent
          ? "planEmptyFilter"
          : planView.filter === "attention"
            ? "planOK"
            : "planEmptyPaused";
      empty.append(
        icon("calendar"),
        el("h3", tr(none)),
        btn(
          tr("planClear"),
          () => {
            resetSchedules();
            $("query").value = "";
            renderSchedules();
          },
          "link",
        ),
      );
      list.append(empty);
    }
    rows.sort(
      (a, b) =>
        Number(!!b.alerts.length) - Number(!!a.alerts.length) ||
        Number(b.enabled) - Number(a.enabled) ||
        a.next_due - b.next_due,
    );
    list.append(...rows.map(planRow));
  }
  region.append(planNavigation());
}

async function planHistory(id, before = null) {
  if (
    planView.pending ||
    !model ||
    model.local ||
    preview ||
    planView.id !== id
  )
    return;
  const token = planView.token,
    rev = model.rev;
  planView.pending = true;
  planView.failed = false;
  if (page === "schedules" && !query()) renderSchedules();
  try {
    const response = await api({ op: "schedule_runs", id, before, limit: 12 });
    if (token !== planView.token) return;
    const old = planView.rows;
    planView.rows = before ? old.concat(response.runs) : response.runs;
    planView.cursor = response.next_before;
    planView.rev = rev;
    planView.loaded = true;
  } catch (e) {
    if (token !== planView.token) return;
    if (e.code === 401) return localOnly(e.message);
    planView.failed = true;
    planView.failedCursor = before;
  } finally {
    if (token === planView.token) {
      planView.pending = false;
      if (model && page === "schedules" && !query()) renderSchedules();
    }
  }
}
function planActions(s) {
  const section = el("div", "", "cycle-action");
  const summary = el("div");
  const tracking = s.mode === "monitor";
  if (!s.enabled) {
    summary.append(
      el("b", tr(tracking ? "planTrackPaused" : "planDispatchPaused")),
    );
    if (s.active_run) summary.append(el("small", tr("planStillActive")));
    if (!tracking && planReady(s.agent, s.mode))
      summary.append(
        el(
          "small",
          tr("planPausedPreview", {
            name: model.agents[s.agent],
            time: planTime(planForecast(s.anchor, s.interval_minutes)),
          }),
        ),
      );
  } else {
    summary.append(
      el("b", planWhen(s) + " · " + planTime(s.next_due)),
      el(
        "small",
        tr(
          tracking
            ? "planMonitorSetup"
            : s.active_run
              ? "planPendingHint"
              : "planActiveHelp",
          { name: model.agents[s.agent] },
        ),
      ),
    );
  }
  section.append(summary, planToggle(s));
  return section;
}
function planAdvice(s) {
  const area = el("div", "", "cycle-advice");
  const active = s.active_run && fileTask(s.active_run.id);
  const issues = [...new Set([mainIssue(s), ...s.alerts].filter(Boolean))];
  const hasConnectionIssue = issues.some((k) =>
    ["offline", "sync_off"].includes(k),
  );
  for (const key of issues) {
    const line = el("div", "", "cycle-warning");
    line.append(el("b", planIssue(key)));
    if (Object.hasOwn(messages, "planHelp_" + key))
      line.append(el("span", tr("planHelp_" + key)));
    area.append(line);
  }
  if (!hasConnectionIssue) {
    const hint = planHint(s.agent, s.mode);
    if (
      hint &&
      (!planReady(s.agent, s.mode) ||
        (s.enabled && !issues.length && !s.last_run))
    )
      area.append(el("small", hint, "cycle-warning"));
  }
  if (s.enabled && (hasConnectionIssue || !planReady(s.agent, s.mode)))
    area.append(btn(tr("connections"), () => setup(s.agent), "link"));
  if (active) {
    const action =
      active.status === "waiting"
        ? "planReply"
        : active.status === "blocked"
          ? "planFix"
          : "planOpen";
    const open = btn(tr(action), () => openThread(active), "link");
    open.append(icon("arrow"));
    area.append(open);
  }
  return area;
}
function planDisclosure(caption, key) {
  const details = el("details", "", "cycle-disclosure");
  const saved = planView.disclosures;
  details.open = saved.has(key);
  details.ontoggle = () => {
    if (!details.isConnected) return;
    if (details.open) saved.add(key);
    else saved.delete(key);
  };
  const head = el("summary", caption);
  head.append(icon("down"));
  details.append(head);
  return details;
}
function planRun(s, entry) {
  const live = fileTask(entry.id);
  const r = live || entry;
  const run = el("article", "", "cycle-run");
  const scheduled = r.scheduled_for || entry.scheduled_for;
  const finish = r.status === "done" && r.updated;
  const outcome = r.skip_reason
    ? planIssue(r.skip_reason)
    : finish
      ? tr("planDoneAt", {
          time:
            new Date(scheduled).toDateString() ===
            new Date(finish).toDateString()
              ? clock(finish)
              : planTime(finish),
        })
      : status[r.status];
  const state = el(
    "span",
    outcome,
    "cycle-outcome " + (r.skip_reason ? "warning" : r.status),
  );
  if (finish && !r.skip_reason) state.prepend(icon("done"));
  const label = box(
    el("b", tr("planRunAt", { time: planTime(scheduled) })),
    state,
  );
  if (live && s.active_run?.id !== entry.id && !r.skip_reason)
    label.append(btn(tr("planOpen"), () => openThread(live), "link"));
  run.append(label);
  if (r.skipped_count)
    run.append(
      el("small", tr("planGaps", { n: r.skipped_count }), "cycle-warning"),
    );
  if (!r.skip_reason && r.note) {
    const turn = conversationLine(
      r.note,
      model.agents[s.agent],
      r.updated,
      false,
      avatar(s.agent),
    );
    if (needs(r) || !closed(r)) run.append(turn);
    else {
      const details = planDisclosure(tr("planSeeReport"), "run:" + r.id);
      details.append(turn);
      run.append(details);
    }
  }
  const files = taskFiles(r);
  if (files.length) {
    const bucket = el("div", "", "file-center");
    bucket.append(...files.map((f) => fileRow(f)));
    run.append(bucket);
  }
  return run;
}
function planDetails(s) {
  const list = $("cycleList"),
    controls = $("cycleControls");
  const back = btn(tr("planOverview"), () => selectPlan(null), "link");
  back.prepend(icon("back"));
  $("cycleSection").replaceChildren(back);
  controls.append(btn(tr("planEdit"), () => planEditor(s)));
  list.classList.add("cycle-log");
  const identity = el("div", "", "cycle-title");
  const name = el("div");
  name.append(el("h2", s.title), el("small", planIdentity(s)));
  identity.append(avatar(s.agent), name);
  list.append(identity, planActions(s), planAdvice(s));
  const info = planDisclosure(tr("planInstructions"), "instructions");
  info.append(
    conversationLine(s.instruction, s.title, 0, true, null, {
      scheduled: true,
    }),
    el("small", tr("planDelay", { g: s.grace_minutes, t: s.timeout_minutes })),
    el(
      "small",
      tr("planZone", {
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    ),
  );
  list.append(info);
  if (s.mode === "monitor") {
    const guide = planDisclosure(tr("planSetup"), "setup");
    guide.append(
      el("small", tr("planSetupHelp")),
      conversationLine(
        reportingInstructions(s.id, Boolean(model.storage)),
        tr("planSetup"),
        0,
        false,
        icon("calendar"),
      ),
    );
    list.append(guide);
  }
  const label = el("div", "", "cycle-log-label");
  label.append(el("h3", tr("planDetail")));
  if (s.last_success && s.last_run?.status !== "done")
    label.append(
      el("small", tr("planLastOK") + " · " + planTime(s.last_success)),
    );
  list.append(label);
  const stampKey = [
    s.last_run?.id,
    s.last_run?.version,
    s.active_run?.id,
    s.active_run?.version,
  ].join("/");
  if (
    !planView.pending &&
    !planView.failed &&
    (!planView.loaded || planView.stamp !== stampKey)
  ) {
    planView.stamp = stampKey;
    return void planHistory(s.id);
  }
  if (!planView.rows.length && !planView.pending && !planView.failed)
    list.append(
      el(
        "p",
        tr(
          s.mode === "monitor"
            ? "planNoReport"
            : s.enabled
              ? "planHistoryEmpty"
              : "planNoRun",
        ),
        "cycle-placeholder",
      ),
    );
  list.append(...planView.rows.map((entry) => planRun(s, entry)));
  if (planView.pending) list.append(el("small", tr("planLoading")));
  else if (planView.failed)
    list.append(
      el("p", tr("planFailed")),
      btn(tr("retry"), () => planHistory(s.id, planView.failedCursor), "link"),
    );
  else if (planView.cursor)
    list.append(
      btn(tr("planMoreRuns"), () => planHistory(s.id, planView.cursor), "link"),
    );
}
