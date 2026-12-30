const $ = (id) => document.getElementById(id);
const el = (name, text = "", cls = "") => {
  const e = document.createElement(name);
  e.className = cls;
  e.textContent = text;
  return e;
};
const box = (...items) => {
  const e = el("div", "", "row");
  e.append(...items);
  return e;
};
const btn = (text, fn, cls = "") => {
  let b = el("button", text, cls);
  b.type = "button";
  b.onclick = fn;
  return b;
};
const time = (n) =>
  new Date(n).toLocaleString(locale(), {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
const content = $("content"),
  dlg = $("dlg");

const needs = (t) => ["waiting", "blocked"].includes(t.status);
const closed = (t) => ["done", "cancelled"].includes(t.status);
const todo = (t) => ["draft", "queued"].includes(t.status);
const recent = (a, b) => b.updated - a.updated;
const completedToday = (t) =>
  t.status === "done" && new Date(t.updated).toDateString() === lastHomeDay;
const stale = (t) => !closed(t) && Date.now() - t.updated >= 86400000;
let lastHomeDay, lastStaleCount;
function staleCount() {
  return model.tasks.filter((t) => homeTask(t) && inScope(t.agent) && stale(t))
    .length;
}

let status, pages, groups, roleIdeas, eventNames;
function loadLabels() {
  status = {
    draft: tr("todo"),
    queued: tr("queued"),
    working: tr("working"),
    waiting: tr("waiting"),
    blocked: tr("blocked"),
    done: tr("done"),
    cancelled: tr("cancelled"),
  };
  pages = {
    home: [tr("home"), "grid"],
    inbox: [tr("inbox"), "question"],
    board: [tr("board"), "board"],
    history: [tr("history"), "history"],
    machines: [tr("machines"), "computers"],
    files: [tr("files"), "folder"],
    schedules: [tr("schedules"), "calendar"],
  };
  groups = [
    [tr("backlog"), "draft", todo],
    [tr("working"), "working", (t) => t.status === "working"],
    [tr("inbox"), "waiting", needs],
    [tr("closed"), "done", closed],
  ];
  roleIdeas = {
    muse: tr("museRole"),
    grok: tr("grokRole"),
    duet: tr("duetRole"),
    dot: tr("dotRole"),
  };
  eventNames = {
    snapshot: tr("snapshot"),
    create: tr("createEvent"),
    reassign: tr("reassign"),
    reopen: tr("reopenEvent"),
    stage: tr("stageChanged"),
    note: tr("noteChanged"),
    edit: tr("editTask"),
  };
}
loadLabels();
const shapes = {
  calendar:
    "M7 3v4m10-4v4M3 10h18M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM7 14h2m3 0h2m-7 3.5h2",
  pen: "M12.5 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6.5 M18.2 3a2 2 0 0 1 2.8 2.8l-9.4 9.4-3.9 1.1 1.2-3.9Z",
  up: "M12 20V4M5 11l7-7 7 7",
  back: "M20 12H4M11 5l-7 7 7 7",
  down: "M6 9l6 6 6-6",
  check: "M4 13l5 5L20 6",
  rail: "M6 4h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V7q0-3 3-3 M9 4v16",
  more: "M5 12h.2M12 12h.2M19 12h.2",

  folder:
    "M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18",
  attachment:
    "M20 11 11 20a6 6 0 0 1-8-9l9-8a4 4 0 0 1 6 6l-9 8a2 2 0 0 1-3-3l8-7",
  download: "M12 3v12M7 10l5 5 5-5M4 16v4h16v-4",
  upload: "M12 15V3M7 8l5-5 5 5M4 16v4h16v-4",
  copy: "M9 9h11v12H9zM5 16H3V3h11v2",
  photo:
    "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17l5-5 4 4 4-6 5 6M9 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
  sheet:
    "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 10h18M3 15h18M10 10v10",
  zip: "M5 3h10l4 4v14H5zM10 3h2m0 3h2m-4 3h2m0 3h2m-4 3h4v3h-4z",
  code: "M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  slides: "M3 4h18v13H3zM12 17v4M8 21h8M7 13v-3m5 3V8m5 5v-2",
  media: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM10 8l6 4-6 4z",
  document: "M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4",
  computers: "M3 4h18v12H3z M12 16v4 M8 20h8",
  archive: "M3 4h18v4H3z M5 8v12h14V8 M10 12h4",
  list: "M4 6h1 M9 6h11 M4 12h1 M9 12h11 M4 18h1 M9 18h11",
  globe:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  question: "M21 11a9 9 0 0 1-9 9H4l1-3a9 9 0 1 1 16-6 M12 7v5 M12 15v.3",
  todo: "M3 13l3-9h12l3 9v7H3z M3 13h5l2 3h4l2-3h5",
  done: "M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9 M8 12l3 3 5-6",
  gear: "M3 7h3m4 0h11M3 17h10m4 0h4 M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  demo: "M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9 M10 8v8l6-4z",
  board: "M3 4h7v16H3zM14 4h7v12h-7z",
  search: "M16 10A6.5 6.5 0 1 1 3 10a6.5 6.5 0 0 1 13 0M14.5 15l6 6",
  plus: "M12 5v14M5 12h14",
  arrow: "M9 6l6 6-6 6",
  history: "M3 5v5h5M3.3 10a9 9 0 1 1 1 7M12 7v5l3 2",
  edit: "M4 16 16.5 3.5a2 2 0 0 1 3 3L7 19l-4 1zM14 6l3 3M12 20h9",
  refresh:
    "M20 4v6h-6M4 20v-6h6M20 10A8.2 8.2 0 0 0 5 7M4 14a8.2 8.2 0 0 0 15 3",
  close: "M6 6l12 12M6 18 18 6",
  local: "M4 5h16v12H4zM2 20h20",
  cloud: "M7 18a5 5 0 1 1 0-10 6 6 0 0 1 11 2 4 4 0 1 1 0 8z",
  empty: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0",
  // MiceCrew avatars use original expressions in place of provider logos.
  muse: "M8 12v1m8-1v1",
  grok: "M6.3 11h11.4M7 11q.5 5.7 4.2 0m1.6 0q3.7 5.7 4.2 0",
  duet: "M6.7 13q1.5-2.7 3 0m4.6 0q1.5-2.7 3 0",
  dot: "M8 12v1m6.2-1.4 2.9 1-2.9.9",
};
function icon(n) {
  const ns = "http://www.w3.org/2000/svg",
    e = document.createElementNS(ns, "svg"),
    path = document.createElementNS(ns, "path");
  e.setAttribute("viewBox", "0 0 24 24");
  e.setAttribute("aria-hidden", "true");
  path.setAttribute("d", shapes[n]);
  e.append(path);
  if (["muse", "grok", "duet", "dot"].includes(n)) {
    const head = document.createElementNS(ns, "path");
    head.setAttribute(
      "d",
      "M4 11a4.7 4.7 0 1 1 6.4-5.2q1.6-.4 3.2 0A4.7 4.7 0 1 1 20 11C22 18 15.7 21 12 21S2 18 4 11ZM11 16h2l-1 1Z",
    );
    e.prepend(head);
    path.setAttribute("stroke-width", "2.35");
  }
  return e;
}
function avatar(a) {
  a = providerFor(a);
  let b = el("i", "", "avatar " + a);
  b.append(icon(a));
  return b;
}
function square(symbol, label, fn) {
  const b = btn("", fn, "square");
  b.title = label;
  b.setAttribute("aria-label", label);
  b.append(icon(symbol));
  return b;
}
function tag(t) {
  return el("span", status[t.status], "tag " + t.status);
}
function source(t) {
  return preview
    ? tr("sample")
    : t.personal
      ? tr("local")
      : t.ext
        ? tr("external")
        : tr("cloud");
}
function who(a) {
  const s = el("span", model.agents[a], "who");
  s.replaceChildren(avatar(a), computerLabel(a));
  s.title = model.agents[a];
  return s;
}
function clock(n) {
  return new Date(n).toLocaleTimeString(locale(), {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
function relative(n) {
  const mins = Math.floor((Date.now() - n) / 60000);
  if (mins < 1) return tr("now");
  if (mins < 60) return tr("minutesAgo", { n: mins });
  if (mins < 1440) return tr("hoursAgo", { n: Math.floor(mins / 60) });
  const days = Math.floor(mins / 1440);
  if (days === 1) return tr("dayAgo");
  if (days < 30) return tr("daysAgo", { n: days });
  return new Date(n).toLocaleDateString(locale(), {
    month: "short",
    day: "numeric",
    year:
      new Date(n).getFullYear() !== new Date().getFullYear()
        ? "numeric"
        : undefined,
  });
}
function stamp(n, compact = false) {
  const e = el("time", compact ? clock(n) : relative(n));
  if (!compact) e.dataset.relative = "";
  e.dateTime = new Date(n).toISOString();
  e.title = new Date(n).toLocaleString(locale());
  return e;
}
for (const [k, n] of Object.entries({
  hideSidebar: "rail",
  showSidebar: "rail",
  demo: "demo",
  refresh: "refresh",
  foldTasks: "list",
  new: "pen",
  quickWrite: "pen",
  findTask: "search",
  searchWorkspace: "search",
  backThread: "back",
  taskMore: "more",
  advanced: "edit",
  attach: "attachment",
  composePlus: "plus",
  sendReply: "up",
  close: "close",
}))
  $(k).prepend(icon(n));
$("pageFind").prepend(icon("search"));
const languageButton = $("languageButton"),
  languageList = $("language"),
  languageOptions = [...languageList.querySelectorAll("button")];
languageButton.prepend(icon("globe"));
languageButton.append(icon("arrow"));
for (const option of languageOptions) {
  option.append(icon("check"));
  option.onclick = () => changeLanguage(option.lang);
}
// Keep the choices beside the row, outside the scrolling preferences panel.
function placeLanguageList() {
  if (languageList.hidden) return;
  const row = languageButton.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = languageList;
  const beside = row.right + 12 + width <= innerWidth - 8;
  let top = row.top - 6;
  if (!beside) top = row.top >= height + 12 ? row.top - height - 4 : row.bottom + 4;
  const left = beside ? row.right + 12 : row.right - width;
  languageList.style.left = Math.max(8, left) + "px";
  languageList.style.top = Math.max(8, Math.min(top, innerHeight - height - 8)) + "px";
}
function showLanguages(open) {
  languageButton.setAttribute("aria-expanded", String(open));
  languageList.hidden = !open;
  if (open) placeLanguageList();
}
languageButton.onclick = () => showLanguages(languageList.hidden);
$("languagePicker").onkeydown = (event) => {
  const { key, target } = event;
  if (key === "ArrowLeft" && !languageList.hidden) {
    showLanguages(false);
    languageButton.focus({ preventScroll: true });
  } else if (["ArrowDown", "ArrowUp", "ArrowRight"].includes(key)) {
    showLanguages(true);
    let next = languageList.querySelector('[aria-pressed="true"]');
    if (target !== languageButton && key === "ArrowDown")
      next = target.nextElementSibling || languageList.firstElementChild;
    if (target !== languageButton && key === "ArrowUp")
      next = target.previousElementSibling || languageList.lastElementChild;
    next.focus({ preventScroll: true });
  } else return;
  event.preventDefault();
};

const extras = $("extras");
extras.querySelector("summary").append(icon("more"));
$("groupChoice").prepend(icon("grid"));
const preferences = extras.querySelector(".preferences");
extras.addEventListener("toggle", () => {
  if (!extras.open && !languageList.hidden) showLanguages(false);
});
window.addEventListener("resize", placeLanguageList);
preferences.addEventListener("scroll", placeLanguageList);
new ResizeObserver(placeLanguageList).observe(preferences);
function dismissPreferences(e) {
  if (!languageList.hidden && !$("languagePicker").contains(e.target))
    showLanguages(false);
  if (!extras.contains(e.target)) extras.open = false;
}
document.addEventListener("click", dismissPreferences);
document.addEventListener("focusin", dismissPreferences);
// Page zoom can reduce the effective width below the two-column layout.
// Keep the normal desktop sidebar preference when moving across that boundary.
const wideSidebar = matchMedia("(min-width:761px)");
const drawerOpen = () => document.body.classList.contains("drawer-open");
function showDrawer(open) {
  document.body.classList.toggle("drawer-open", open);
  $("showSidebar").setAttribute("aria-expanded", String(open));
  document.querySelector("main").inert = open;
  if (!open) extras.open = false;
}
function dismissDrawer() {
  if (!drawerOpen()) return;
  showDrawer(false);
  $("showSidebar").focus({ preventScroll: true });
}
function setSidebar(expanded) {
  if (wideSidebar.matches) {
    document.body.classList.toggle("collapsed", !expanded);
    $("showSidebar").setAttribute("aria-expanded", String(expanded));
  } else {
    if (expanded) {
      closeRecipient();
      closeComposeTools();
      document.querySelector(".side-scroll").scrollTop = 0;
    }
    showDrawer(expanded);
  }
  extras.open = false;
  $(expanded ? "hideSidebar" : "showSidebar").focus({ preventScroll: true });
}
$("drawerDismiss").onclick = dismissDrawer;
$("hideSidebar").onclick = () => setSidebar(false);
$("showSidebar").onclick = () => setSidebar(true);
$("quota").onclick = $("lowStorage").onclick = () => {
  extras.open = false;
  go("files");
};
let model,
  homeView = "activity",
  page = "write",
  person = "",
  scope = "open",
  searchMode = "tasks",
  sortBy = "priority",
  busy = false,
  loading = false,
  seq = 0,
  errTimer,
  preview = false,
  offline = false,
  reconnecting = false,
  reconnectTimer,
  lastInterruption,
  authError = "",
  expireTimer,
  lastRefresh,
  lastGrantCheck = 0,
  session = sessionStorage.getItem("mac-session");
const query = () => $("query").value.trim().toLocaleLowerCase();
function badge(n) {
  // Only send a count to the Mac Dock. Never include sample work.
  window.webkit?.messageHandlers?.pending?.postMessage(preview ? 0 : n);
}
function error(msg) {
  clearTimeout(errTimer);
  const target = dlg.open ? $("warning") : $("error");
  target.textContent = localizeError(msg);
  errTimer = setTimeout(() => (target.textContent = ""), 5200);
}
function showExpiry() {
  clearTimeout(expireTimer);
  const until = model?.sessionUntil;
  if (!Number.isFinite(until) || model.local || preview) return;
  $("syncDetail").textContent = tr("validUntil", { time: time(until) });
  expireTimer = setTimeout(
    () => {
      if (model?.sessionUntil !== until || preview) return;
      if (Date.now() >= until) localOnly(messages.expiredSession[0]);
      else showExpiry();
    },
    Math.max(0, Math.min(until - Date.now(), 43200000)),
  );
}
function resetView() {
  scheduleFilter = "all";
  homeView = "activity";
  resetMachines();
  fileTab = "output";
  page = "home";
  person = "";
  scope = "open";
  searchMode = "tasks";
  $("query").value = "";
  window.scrollTo(0, 0);
}
function clear() {
  stopReconnect();
  lastInterruption = null;
  dismissDrawer();
  clearTimeout(expireTimer);
  clearDrag();
  clearFileState();
  clearChat();
  resetSchedules();
  scheduleMarks.clear();
  delete $("transcript").dataset.task;
  scheduleIndex.clear();
  closeComposeTools();
  $("schedulePage").hidden = true;
  $("schedulePage").replaceChildren();
  $("threadPlan").replaceChildren();
  $("scheduleDraft").replaceChildren();
  $("scheduleDraft").removeAttribute("title");
  $("scheduleDraft").removeAttribute("aria-label");
  extras.open = false;
  $("quota").hidden = $("lowStorage").hidden = true;
  $("lowStorage").removeAttribute("title");
  $("quota").removeAttribute("title");
  $("quota").removeAttribute("aria-label");
  $("intro").className = "";
  $("pageFind").hidden = true;
  $("lastCheck").removeAttribute("title");
  document.querySelector(".state").removeAttribute("title");
  model = null;
  registry.clear();
  document.querySelector(".side-machines").hidden = true;
  $("groupChoice").hidden = true;
  $("addMachine").hidden = true;
  resetView();
  dlg.close();
  badge(0);
  for (const n of [
    "quickWrite",
    "findTask",
    "searchWorkspace",
    "new",
    "demo",
    "query",
    "refresh",
    "foldTasks",
  ])
    $(n).disabled = true;
  for (const n of [
    "list",
    "lastCheck",
    "manageSlot",
    "settingsMachines",
    "taskLinks",
    "lowStorage",
    "quota",
    "fleetTools",
    "machineResults",
    "tabs",
    "agents",
    "people",
    "pairs",
    "login",
    "foot",
    "intro",
    "controls",
    "count",
    "section",
    "error",
    "sync",
    "syncDetail",
    "device",
    "headline",
    "head",
    "content",
    "warning",
  ])
    $(n).replaceChildren();
}
async function api(b, route = "api", full = false) {
  const path =
    "/" +
    route +
    (!full && !b && route === "api" && model?.rev !== undefined
      ? "?rev=" + model.rev
      : "");
  const r = await fetch(path, {
    method: b ? "POST" : "GET",
    headers: { "X-Hub": session || "", "Content-Type": "application/json" },
    body: b ? JSON.stringify(b) : undefined,
  }).catch((e) => {
    if (!b && route === "api")
      throw Object.assign(Error(tr("unreachable")), { code: 0 });
    throw e;
  });
  const result = await r.json().catch(() => {
    throw Object.assign(Error(tr("unreachable")), { code: r.status });
  });
  if (!r.ok)
    throw Object.assign(Error(result.error || tr("unreachable")), {
      code: r.status,
    });
  return result;
}
function stopReconnect() {
  clearTimeout(reconnectTimer);
  reconnecting = false;
}
function retrySnapshot() {
  if (reconnecting && !offline) refresh();
}
function startReconnect(code) {
  lastInterruption = { code, at: Date.now() };
  if (reconnecting) return;
  reconnecting = true;
  // One early read on a brief outage, then reuse the regular 15s poll.
  // Rate limits wait for the regular poll. No login or POST from this path.
  if (code !== 429) reconnectTimer = setTimeout(retrySnapshot, 3000);
}
function showReconnect() {
  $("replyStatus").replaceChildren();
  $("sync").textContent = tr("reconnecting");
  connectionHint();
  $("login").replaceChildren(
    el("span", tr(model.local ? "retryLocal" : "retryCloud")),
    btn(tr("retry"), () => refresh(true)),
  );
}
async function localOnly(message, retryCode = null) {
  const tick = ++seq;
  const composing = page === "write";
  loading = false;
  clear();
  if (composing) page = "write";
  offline = retryCode === null;
  if (!offline) startReconnect(retryCode);
  showLocalMachines = false;
  authError = message;
  try {
    const local = await api(null, "local");
    if (tick !== seq) return;
    const marks = await readMarks(local);
    if (tick !== seq) return;
    scheduleMarks = marks;
    model = local;
    render();
  } catch (e) {
    $("intro").textContent = localizeError(e.message);
  }
}
async function login() {
  if (busy) return;
  busy = true;
  $("login").replaceChildren(el("p", tr("loginPrompt")));
  try {
    await api({}, "login");
    offline = false;
    authError = "";
    await refresh(true);
  } catch (e) {
    authError = e.message;
    render();
  } finally {
    busy = false;
  }
}
async function send(body, local = false, batch = null, inline = false) {
  if (busy || !model || preview) return;
  busy = true;
  const personal = local || model.local;
  const dialogBody = content.firstChild;
  dlg.setAttribute("aria-busy", "true");
  const generation = fileSession;
  try {
    const result = batch
      ? await batch.submit(body)
      : await api(body, personal ? "local" : "api");
    if (generation !== fileSession) return;
    if (body.op === "saveMachine") {
      if (page === "machines") {
        clearGroup();
        archiveView = false;
        $("query").value = "";
      } else if (!body.agent) {
        resetView();
        if (model.local) {
          showLocalMachines = true;
          person = result.agent;
          scope = "all";
        } else page = "machines";
      }
    }
    if (body.op === "setArchive" || body.op === "archiveMachine") {
      if (page !== "machines") {
        resetView();
        page = "machines";
      }
      clearGroup();
      archiveView = body.archived;
      $("query").value = "";
    }
    if (
      page === "machines" &&
      (body.op === "createMachine" || body.op === "revoke" ||
        (body.op === "saveMachine" && !authorized(result.agent)) ||
        (["setArchive", "archiveMachine"].includes(body.op) && !body.archived))
    )
      otherMachinesOpen = true;
    // Clear only a successfully submitted routine, never drafts for other accounts.
    if (["grok", "unhook"].includes(body.op)) {
      for (const form of dialogBody?.querySelectorAll(".hook-form") || []) {
        if (form.dataset.machine !== body.agent) continue;
        form.reset();
        const editor = form.closest(".hook-edit");
        if (editor) editor.open = false;
      }
    }
    // A pairing action advances the open settings panel in place.
    if (
      !["track", "arm", "closePairing", "approve", "grok", "unhook"].includes(body.op) &&
      content.firstChild === dialogBody
    )
      dlg.close();
    if (!inline && ["assign", "publishDraft"].includes(body.op)) {
      if (dialogBody?.dataset.fromWriter) resetWriter();
      if (page !== "board" || query()) resetView();
      if (body.agent && !inScope(body.agent)) {
        person = "";
        clearGroup();
      }
      if (body.stage === "done") scope = "closed";
    }
    if (["removeDraft", "publishDraft", "reply"].includes(body.op)) {
      const key = (body.op === "reply" ? "cloud:" : "local:") + body.id;
      if (!inline) replyDrafts.delete(key);
      if (body.op === "removeDraft" && page === "thread" && key === threadKey)
        leaveThread();
    }
    await refresh(true);
    if (body.op === "saveMachine" && page === "machines" && result.agent) {
      const row = Array.from($("list").querySelectorAll(".machine-line")).find(
        (x) => x.dataset.machine === result.agent,
      );
      row?.scrollIntoView({ block: "nearest" });
      row?.querySelector(".device-info")?.focus({ preventScroll: true });
    }
    const msg = {
      assign: personal ? tr("savedLocal") : tr("queuedCloud"),
      edit: tr("updatedLocal"),
      role: tr("roleSaved"),
      saveMachine: tr("machineSaved"),
      setArchive: tr("archiveSaved"),
      createMachine: tr("registered"),
      renameMachine: tr("renameSent"),
      archiveMachine: tr("archiveSaved"),
      reply: inline ? "" : tr("replySent"),
      removeDraft: tr("removedLocal"),
      publishDraft: tr("taskSent"),
    }[body.op];
    if (result.keptLocal) error(tr("keptLocal"));
    else if (msg && model) error(msg);
    return result;
  } catch (e) {
    if (generation !== fileSession) return;
    if (e.code === 401) await localOnly(e.message);
    else if (batch) batch.failed(e);
    else {
      // The inline composer reconciles any unconfirmed replies after refresh.
      if (!(inline && body.op === "reply")) error(e.message);
      if (body.op === "track" || e.code === 400 || e.code === 409)
        await refresh(true);
      else if (inline && body.draft && !personal && body.op === "assign") {
        // A lost POST response doesn't indicate whether the assistant got a task.
        // Reconcile by exact ID and content. A retry keeps the same key.
        await refresh(true, true);
        if (generation !== fileSession || !model) return;
        const t = fileTask("local-" + body.draft);
        if (
          t &&
          t.agent === body.agent &&
          t.title === body.title &&
          t.detail === body.detail
        ) {
          error(tr("queuedCloud"));
          return { ok: true };
        }
        error(tr("sendUncertain"));
      }
    }
  } finally {
    busy = false;
    dlg.removeAttribute("aria-busy");
  }
}
async function refresh(force = false, keepOnNetworkError = false) {
  if (preview || (!force && (loading || busy || document.hidden))) return;
  // The local server may have dropped its remote machine map after a failed read.
  // Fetch the full snapshot even if the database revision did not change.
  force = force || reconnecting;
  const tick = ++seq;
  loading = true;
  $("refresh").classList.add("spinning");
  try {
    // Per-agent expiry is computed at read time and need not change rev.
    const checkGrants =
      model?.connections.length > 0 && Date.now() - lastGrantCheck >= 60000;
    const next = await api(
      null,
      offline ? "local" : "api",
      force || checkGrants,
    );
    if (tick !== seq) return;
    const recovered = reconnecting;
    stopReconnect();
    lastRefresh = Date.now();
    if (!next.unchanged) {
      if (
        !force &&
        next.local &&
        JSON.stringify(next) === JSON.stringify(model)
      ) {
        updateTimes();
        return;
      }
      const marks = await readMarks(next);
      if (tick !== seq) return;
      scheduleMarks = marks;
      model = next;
      lastGrantCheck = Date.now();
      render();
    } else if (model) {
      model.sessionUntil = next.sessionUntil;
      if (recovered) render();
      showExpiry();
      updateTimes();
      const now = Date.now();
      if (
        model.requests.some((x) => x.until <= now) ||
        model.authorizing?.some((x) => x.until <= now) ||
        model.armed.some((x) => x.armed <= now) ||
        model.hooks.some((x) => x.expires <= now)
      )
        return refresh(true);
    }
  } catch (e) {
    if (tick !== seq) return;
    if (e.code === 403 || offline) {
      clear();
      $("intro").textContent =
        e.code === 403 ? localizeError(e.message) : tr("serviceStopped");
      return;
    }
    if ([0, 408, 429].includes(e.code) || e.code >= 500) {
      // Only a still-valid session may keep its last cloud view. The
      // existing hard expiry timer continues to run throughout the outage.
      if (!model) return await localOnly("", e.code);
      if (model.local || model.sessionUntil > Date.now()) {
        startReconnect(e.code);
        showReconnect();
        return;
      }
      return await localOnly(messages.expiredSession[0]);
    }
    if (
      (keepOnNetworkError ||
        (page === "write" && draftBatch?.selected()) ||
        (dlg.open && content.querySelector(".queued-file"))) &&
      e.code !== 401
    ) {
      error(tr("fileRefreshFailed"));
      return;
    }
    await localOnly(e.code === 401 ? e.message : messages.disconnected[0]);
  } finally {
    if (tick === seq) loading = false;
    if (!loading) $("refresh").classList.remove("spinning");
  }
}
function updateTimes() {
  updateScheduleTimes();
  for (const item of document.querySelectorAll("[data-next]")) {
    if (Number(item.dataset.next) <= Date.now())
      item.textContent = tr("schedOld");
  }
  if (
    page === "home" &&
    !query() &&
    (new Date().toDateString() !== lastHomeDay ||
      staleCount() !== lastStaleCount)
  )
    renderPage();
  document
    .querySelectorAll("time[data-relative]")
    .forEach((t) => (t.textContent = relative(Date.parse(t.dateTime))));
  for (const link of document.querySelectorAll(".connection[data-agent]")) {
    const a = link.dataset.agent;
    const state = connection(a)[0];
    if (link.classList.contains("split")) setContact(link, a, state);
    else link.textContent = state;
  }
  const checked = clock(lastRefresh);
  $("refresh").title = tr("updatedAt", { time: checked });
  const cloud = !model.local && !preview;
  for (const item of document.querySelectorAll(
    ".activity-row [data-contact]",
  )) {
    item.textContent = tr("lastContact", {
      time: relative(Number(item.dataset.contact)),
    });
  }
  $("lastCheck").textContent = cloud ? (language.startsWith("zh") ? tr("synced", { time: checked }) : checked) : "";
  $("lastCheck").title = cloud ? tr("synced", { time: checked }) : "";
  connectionHint();
  document.querySelector(".state").classList.toggle("synced", cloud);
}
function connectionHint() {
  const lines = [tr("extras")];
  if (!model.local && !preview)
    lines.push([$("syncDetail").textContent, tr("cloudFoot")].join(" · "));
  if (lastInterruption && !preview) {
    const { code, at } = lastInterruption;
    const reason =
      code === 0
        ? tr("localUnreachable")
        : [408, 504].includes(code)
          ? tr("readTimedOut")
          : code === 429
            ? tr("readLimited")
            : tr("readFailed", { code });
    lines.push(tr("lastInterruption", { time: time(at), reason }));
  }
  document.querySelector(".state").title = lines.join("\n");
}
async function start() {
  $("new").disabled = true;
  if (location.hash) {
    const value = location.hash.slice(1);
    history.replaceState(null, "", "/");
    const r = await fetch("/start", {
      method: "POST",
      headers: { "X-Boot": value },
    });
    if (r.ok) {
      session = (await r.json()).session;
      sessionStorage.setItem("mac-session", session);
    }
  }
  await refresh(true);
  if (page === "write" && document.activeElement === document.body)
    $("prompt").focus({ preventScroll: true });
}

function go(next = "home", a = "", keepGroup = false) {
  if (!model || dlg.open || quickSending || (next === "files" && !hasFiles()))
    return;
  extras.open = false;
  dismissDrawer();
  // Reopening the directory from either shortcut keeps its filters and scroll.
  if (next === "machines" && page === next) return;
  if (next === "schedules") resetSchedules();
  const previous = [platformFilter, projectFilter];
  resetView();
  if (keepGroup) [platformFilter, projectFilter] = previous;
  page = next;
  person = a;
  if (a && next === "home") {
    homeView = "tasks";
    scope = "all";
  }
  render();
}
function nav(title, glyph, selected, fn, count) {
  const b = btn(title, fn, "nav");
  if (selected) b.setAttribute("aria-current", "page");
  b.prepend(glyph);
  if (count !== undefined) b.append(el("span", String(count), "counter"));
  return b;
}

// The Mac changes loopback port on launch. Store only the three disclosure
// preferences in the app. Demo changes stay within the demo session.
const sideDefaults = { taskLinks: false, people: true, recentBody: true };
const sideSections = Object.keys(sideDefaults);
const sectionTrigger = (id) =>
  document.querySelector('#sidebar [aria-controls="' + id + '"]');
function setSideSection(id, expanded) {
  $(id).hidden = !expanded;
  sectionTrigger(id).setAttribute("aria-expanded", String(expanded));
}
// Keep both the trigger and the first options in view without moving the
// open conversation. This also works when page zoom turns the rail into a drawer.
function revealSideSection(id) {
  const scroller = document.querySelector(".side-scroll");
  const trigger = sectionTrigger(id).getBoundingClientRect();
  const area = scroller.getBoundingClientRect();
  const target = $(id).getBoundingClientRect();
  const clipped = target.bottom - area.bottom + 10;
  if (clipped > 0)
    scroller.scrollTop += Math.max(0, Math.min(trigger.top - area.top, clipped));
}
function restoreSections() {
  for (const id of sideSections) {
    const local = localStorage.getItem("micecrew.side." + id);
    const saved = window.miceCrewSidebar?.[id] ??
      (local === null ? sideDefaults[id] : local === "true");
    setSideSection(id, preview ? sideDefaults[id] : saved);
  }
}
for (const id of sideSections) {
  const trigger = sectionTrigger(id);
  trigger.append(icon("down"));
  trigger.onclick = () => {
    const expand = $(id).hidden;
    setSideSection(id, expand);
    if (expand) revealSideSection(id);
    if (preview) return;
    const bridge = window.webkit?.messageHandlers?.sidebar;
    if (bridge) {
      window.miceCrewSidebar[id] = expand;
      bridge.postMessage({ id, expanded: expand });
    } else localStorage.setItem("micecrew.side." + id, String(expand));
  };
}
restoreSections();

function pageLink(key, count, label = pages[key][0]) {
  const [name, glyph] = pages[key];
  const chosen = page === key && !(key === "home" && person);
  const b = nav(label, icon(glyph), chosen, () => go(key), count || undefined);
  b.dataset.page = key;
  const number = Object.keys(pages).indexOf(key) + 1;
  b.title = name + " " + shortcut(number);
  b.setAttribute("aria-keyshortcuts", (windowsUI ? "Alt+" : "Meta+") + number);
  return b;
}
function renderNav() {
  const open = model.tasks.filter((t) => !closed(t));
  const waiting = open.filter(needs).length;
  const pending = pendingResults().length;
  const alerts = scheduleAlertCount();
  badge(
    waiting +
      pending +
      plans().filter(
        (s) => s.alerts.length && (!s.active_run || !needs(s.active_run)),
      ).length,
  );
  // Visual order is independent of the stable ⌘1–7 shortcuts.
  $("tabs").replaceChildren(
    pageLink("inbox", waiting),
    pageLink("schedules", alerts),
  );
  if (hasFiles()) $("tabs").append(pageLink("files", pending, tr("sideFiles")));
  const views = ["home", "board", "history"];
  $("foldTasks").disabled = false;
  $("foldTasks").title = views.map((key) => pages[key][0]).join(" · ");
  $("taskLinks").replaceChildren(...views.map((key) => pageLink(key)));
  machinesNav();
  renderRecents();
  $("settingsMachines").replaceChildren(pageLink("machines"));
  const empty = document.querySelector(".side-machines").hidden;
  $("manageSlot").replaceChildren();
  if (empty) $("tabs").append(pageLink("machines"));
  else {
    const item = pageLink("machines", 0, tr("sideManage"));
    item.setAttribute("aria-label", tr("machines"));
    $("manageSlot").append(item);
  }
}
wideSidebar.addEventListener("change", () => {
  showDrawer(false);
  $("showSidebar").setAttribute(
    "aria-expanded",
    String(
      wideSidebar.matches
        ? !document.body.classList.contains("collapsed")
        : drawerOpen(),
    ),
  );
  if (model) renderNav();
});
function navigatePage(index) {
  const target = Object.keys(pages)[index];
  if (target && model && !dlg.open) go(target);
}

function render() {
  if (!model) return;
  indexMachines();
  indexSchedules();
  if (page === "files" && !hasFiles()) resetView();
  window.webkit?.messageHandlers?.filesAvailable?.postMessage(hasFiles());
  const m = model;
  for (const n of [
    "quickWrite",
    "findTask",
    "searchWorkspace",
    "new",
    "demo",
    "query",
    "refresh",
  ])
    $(n).disabled = false;
  $("demo").disabled = transfers.size > 0;
  document.body.classList.toggle("sample", preview);
  $("sampleBar").hidden = !preview;
  $("new").hidden = $("refresh").hidden = preview;
  $("sync").textContent = preview
    ? tr("demoMode")
    : m.local
      ? tr("localMode")
      : tr("cloudMode");
  $("lastCheck").textContent = "";
  document.querySelector(".state").classList.remove("synced");
  $("syncDetail").textContent = preview
    ? tr("readOnly")
    : offline
      ? tr("locked")
      : m.local
        ? tr("onDevice")
        : tr("automatic");
  $("device").replaceChildren(
    icon(preview ? "demo" : m.local ? "local" : "cloud"),
  );
  $("demo").replaceChildren(
    icon(preview ? "grid" : "demo"),
    preview ? tr("backToDesk") : tr("demoBoard"),
  );
  showExpiry();
  $("login").replaceChildren();
  if (reconnecting && !preview) showReconnect();
  if (offline && !preview)
    $("login").append(
      el("span", localizeError(authError)),
      btn(tr("signIn"), login, "primary"),
      btn(tr("retry"), () => {
        offline = false;
        refresh(true);
      }),
    );
  const requestList = el("details", "", "pair-list");
  requestList.open = !!$("pairs").querySelector("details[open]");
  requestList.append(
    el("summary", tr("pairNotice", { n: m.requests.length })),
    ...m.requests.map((r) => {
      const row = box(
        el("b", tr("pairRequest", { name: m.agents[r.agent], code: r.label })),
        el("small", r.callback),
        btn(tr("compareCode"), () => setup(r.agent)),
      );
      row.classList.add("pair");
      return row;
    }),
  );
  $("pairs").replaceChildren(...(m.requests.length ? [requestList] : []));
  renderNav();
  renderPage();
  syncFileDialog(false);
  syncAuthorizationDialogs();
  $("workspaceSearch")?.refreshResults();
  if (!preview && lastRefresh) updateTimes();
}
function connection(a) {
  const m = model;
  if (isArchived(a)) return [tr("archived"), ""];
  if (preview) return [tr("mockLink"), "sample-link"];
  if (!m.local && !cloudTarget(a)) return [tr("localTarget"), ""];
  if (m.local) return [offline ? tr("offline") : tr("notConnected"), ""];
  if (m.expired.includes(a)) return [tr("expired"), "warn"];
  if (m.requests.some((r) => r.agent === a))
    return [tr("approvalPending"), "warn"];
  if (m.authorizing?.some((r) => r.agent === a))
    return [tr("pairFinishing"), "warn"];
  if (m.armed.some((r) => r.agent === a)) return [tr("pairing"), "warn"];
  if (!authorized(a)) return [tr("unpaired"), ""];
  const seen = m.seen.find((x) => x.agent === a)?.seen;
  return [seen ? tr("pairedAt", { time: relative(seen) }) : tr("paired"), "ok"];
}
function setContact(link, a, state) {
  const seen = model.seen?.find((x) => x.agent === a)?.seen;
  if (seen && authorized(a)) {
    link.classList.add("split");
    const age = relative(seen);
    link.replaceChildren(
      tr("paired"),
      el("span", tr("lastContact", { time: age })),
    );
  } else link.textContent = state;
}
function recentTask(t) {
  const task = btn(
    "",
    () => openThread(t),
    stale(t) ? "spotlight stale" : "spotlight",
  );
  const title = el("b", t.title);
  if (taskFiles(t).length) title.prepend(icon("attachment"));
  if (scheduleOf(t)) title.prepend(scheduleIcon(t));
  const note = el("small", delivery(t));
  task.title = t.title + "\n" + note.textContent;
  const meta = box(tag(t), stamp(t.updated));
  if (!model.local && !preview && (t.personal || t.ext))
    meta.firstChild.append(" · " + source(t));
  task.append(title, note, meta);
  return task;
}
function agentCard(a, compact, solo) {
  const m = model,
    name = m.agents[a];
  const own = m.tasks.filter((t) => t.agent === a).sort(recent);
  const active = own.filter((t) => !closed(t));
  const priority = (t) => (needs(t) ? 0 : t.status === "working" ? 1 : 2);
  active.sort((x, y) => priority(x) - priority(y));
  const visible = (active.length ? active : own).slice(0, solo ? 3 : 1);
  const card = el("article", "", "agent");
  card.dataset.machine = a;
  const [state, kind] = connection(a);
  const top = box(),
    nameLine = el("div", "", "identity");
  const title = btn(
    name,
    () => (person === a ? chooseHomeView("tasks", "all") : go("home", a)),
    "person",
  );
  title.replaceChildren(computerLabel(a));
  title.title = tr("viewAgent", { name });
  const link = preview ? el("span", state) : btn(state, () => setup(a));
  link.dataset.agent = a;
  link.className = "connection " + kind;
  const seen = m.seen?.find((x) => x.agent === a)?.seen;
  link.title =
    state +
    (seen ? tr("lastSeenSuffix", { time: time(seen) }) : "") +
    (preview ? "" : tr("connectionSuffix"));
  if (kind === "ok" && !compact && !solo) setContact(link, a, state);
  const job = preview
    ? el("span", m.roles[a])
    : btn(m.roles[a] || tr("setRole"), () => role(a));
  job.className = "job" + (!m.roles[a] ? " unset" : "");
  const project = machineById(a).project;
  job.title =
    [m.roles[a] || tr("setRole"), project].filter(Boolean).join(" · ") +
    (preview ? "" : tr("editRoleHint"));
  if (project) job.append(el("span", project, "project-name"));
  if (!preview) job.append(icon("edit"));
  nameLine.append(title, compact ? link : job);
  top.append(avatar(a), nameLine);
  if (!compact) top.append(link);
  if (!preview && (!solo || (!person && overviewMachines().length > 1)))
    top.append(square("plus", tr("newFor", { name }), () => openWriter(a)));
  card.append(top);
  if (compact) card.append(job);
  if (visible.length) {
    if (active.length > visible.length) {
      const rest = active.length - visible.length;
      const more = el("span", "+" + rest, "rest");
      more.title = tr("viewRest", { n: rest });
      title.append(more);
      title.setAttribute("aria-label", title.title + " · " + more.title);
    }
    for (const t of visible) card.append(recentTask(t));
  } else {
    const none = el("div", tr("noTasks"), "no-task");
    none.prepend(icon("empty"));
    card.append(none);
  }
  return card;
}
function delivery(t) {
  if (t.skip_reason) return planIssue(t.skip_reason);
  if (!t.personal && t.who === t.agent && t.status !== "cancelled") {
    const report = reportLine(t.note, t.updated);
    if (report) return reportProse(t.note) || scheduleStatus(report);
    if (t.status === "done" && t.note) {
      const summary = fileReportPreview(t.note);
      if (summary) return summary;
    }
  }
  if (t.personal)
    return t.note || (needs(t) ? t.detail || tr("needsNext") : tr("noNotes"));
  if (t.ext) return t.note || tr("trackingOnly");
  if (closed(t))
    return t.note || (t.status === "done" ? tr("delivered") : tr("cancelled"));
  if (needs(t)) return t.note || tr("nextStep");
  if (t.delivery === "failed") return tr("notificationFailed");
  if (t.status === "working" && t.answer && t.who === "owner")
    return tr("yourReply", { answer: t.answer });
  if (t.delivery === "sent") return tr("notified");
  if (t.status === "queued")
    return (
      t.note ||
      (authorized(t.agent) || preview ? tr("awaitingClaim") : tr("held"))
    );
  return t.note || tr("claimed");
}
// Overview has two views of the same work. Only build the active one.
function chooseHomeView(view, filter = "open") {
  homeView = view;
  scope = filter;
  renderPage();
  const selected =
    $("fleetTools").querySelector(".view-switch [aria-pressed=true]") ||
    $("section");
  selected?.focus({ preventScroll: true });
  selected?.scrollIntoView({ block: "nearest" });
}
function homeViews() {
  const views = el("div", "", "view-switch");
  views.setAttribute("role", "group");
  views.setAttribute("aria-label", tr("homeView"));
  for (const id of ["activity", "tasks"]) {
    const item = btn(tr(id), () => {
      if (homeView === id) return;
      chooseHomeView(id, id === "tasks" ? "all" : "open");
    });
    item.setAttribute("aria-pressed", String(homeView === id));
    item.dataset.view = id;
    views.append(item);
  }
  return views;
}

function renderOverview(intro, open, waiting) {
  const today = new Date();
  lastHomeDay = today.toDateString();
  lastStaleCount = staleCount();
  const local = model.local && !preview;
  const count = overviewMachines().length;
  const noGrant = !preview && !local && !count;
  const done = model.tasks.filter(
    (t) => homeTask(t) && inScope(t.agent) && completedToday(t),
  ).length;
  const working = open.filter((t) => t.status === "working").length;
  const details = el("div", "", "day-details");
  const reviewTasks = (filter) => chooseHomeView("tasks", filter);
  if (person) {
    const back = btn(tr("backOverview"), () => go(), "back-home");
    back.prepend(icon("arrow"));
    details.append(back);
    if (!preview)
      details.append(
        btn(
          tr("editMachine"),
          () => editMachine(machineById(person)),
          "edit-device",
        ),
      );
  } else if (local) {
    const toggle = btn(
      tr(showLocalMachines ? "hideLocalCards" : "showLocalCards"),
      () => {
        showLocalMachines = !showLocalMachines;
        clearGroup();
        homeView = "activity";
        scope = "open";
        renderNav();
        renderPage();
      },
      "local-cards",
    );
    toggle.setAttribute("aria-expanded", String(showLocalMachines));
    toggle.prepend(icon("computers"));
    details.append(toggle);
  } else if (!preview && count) {
    const grants = btn(
      tr("grantCount", { n: count }),
      () => setup(),
      "grant-count verified",
    );
    grants.title = tr("grantHint");
    details.append(grants);
  } else if (preview) {
    details.append(
      el(
        "span",
        tr("workSummary", { n: overviewMachines().filter(grouped).length }),
      ),
    );
  }
  const primary = (key, n, action, cls = "") => {
    const text = tr(key + (n === 1 ? "One" : ""), { n });
    if (!action) return el("strong", text, "focus-line");
    const target = btn(text, action, "focus-line " + cls);
    target.append(icon("arrow"));
    return target;
  };
  let focus;
  if (waiting) {
    focus = primary(
      "focusWaiting",
      waiting,
      () => go("inbox", person, true),
      "attention",
    );
  } else if (working) {
    focus = primary("focusWorking", working, () => reviewTasks("working"));
  } else if (open.length) {
    focus = primary("focusQueued", open.length, () => reviewTasks("todo"));
  } else if (done) {
    focus = primary("focusDone", done, () => reviewTasks("today"));
  } else if (!noGrant && (count || model.tasks.length)) {
    if (
      model.tasks.some(homeTask) ||
      local ||
      preview ||
      platformFilter ||
      projectFilter
    )
      focus = primary("focusFree", 0);
    else focus = primary("focusNew", 0, () => openWriter(person));
  }
  if (waiting && open.length && open.length !== waiting)
    details.append(
      btn(tr("openCount", { n: open.length }), () => reviewTasks("open")),
    );
  else if (!waiting && working && open.length > working)
    details.append(
      btn(tr("viewRest", { n: open.length - working }), () =>
        reviewTasks("todo"),
      ),
    );
  if (done && (open.length || waiting) && !lastStaleCount)
    details.append(
      btn(tr("remainingToday", { n: done }), () => reviewTasks("today")),
    );
  if (lastStaleCount || scope === "stale") {
    const review = btn(
      tr("staleCount", { n: lastStaleCount }),
      () =>
        scope === "stale" ? chooseHomeView("activity") : reviewTasks("stale"),
      "review",
    );
    review.setAttribute("aria-pressed", String(scope === "stale"));
    review.title = tr("staleHelp");
    review.prepend(icon("history"));
    details.append(review);
  }
  if (
    !person &&
    model.tasks.some((t) => !homeTask(t)) &&
    (noGrant || homeView === "tasks")
  )
    details.append(btn(tr("allOnBoard"), () => go("board")));
  if (focus) {
    const date = el(
      "span",
      today.toLocaleDateString(locale(), {
        weekday: "long",
        month: "long",
        day: "numeric",
      }),
      "day-date",
    );
    if (local) date.append("  ·  " + tr("localOnlyView"));
    const copy = el("div", "", "day-copy");
    copy.append(date, focus, details);
    intro.className = "day";
    intro.append(copy);
  } else if (details.childElementCount) intro.append(details);
}

function renderPage() {
  const m = model,
    q = query();
  const home = !q && page === "home";
  $("pageFind").hidden = !["files", "schedules", "machines", "history"].includes(page) && !q;
  const chat = !q && (page === "write" || page === "thread");
  setChatVisibility(chat);
  const title =
    q && page !== "machines" && page !== "files"
      ? tr("searchResults")
      : home && person
        ? m.agents[person]
        : chat
          ? ""
          : pages[page][0];
  $("headline").textContent = title;
  const intro = $("intro");
  intro.replaceChildren();
  intro.className = "";
  const open = m.tasks.filter(
    (t) => homeTask(t) && !closed(t) && inScope(t.agent),
  );
  // The inbox keeps requests for disconnected machines. Avoid showing
  // an all-clear message while the inbox still needs the owner's attention.
  const waiting = m.tasks.filter((t) => needs(t) && inScope(t.agent)).length;
  if (chat || page === "schedules") {
    renderChatPage();
    return;
  }
  if (page === "machines") {
    if (preview) intro.append(el("span", tr("demoBoardHint")));
    else if (m.local)
      intro.append(
        btn(tr(offline ? "cloudPaused" : "enableCloud"), () => setup(), "link cloud-help"),
      );
  } else if (q && page !== "files") {
    intro.append(
      el("span", tr("searchScope")),
      btn(tr("clearSearch"), clearSearch, "link"),
    );
  } else if (home) {
    renderOverview(intro, open, waiting);
  } else if (page !== "files") {
    intro.append(
      el(
        "span",
        {
          board: preview
            ? tr("demoBoardHint")
            : m.tasks.some((t) => t.personal)
              ? tr("boardHint")
              : tr("cloudBoardHint"),
          inbox: tr("inboxHint"),
          history: tr("historyHint"),
        }[page],
      ),
    );
  }
  const hasActivity = home && overviewMachines().length > 0;
  const showActivity = hasActivity && homeView === "activity";
  $("panel").hidden = showActivity;
  $("panel").classList.toggle("home-tasks", hasActivity && !showActivity);
  document.querySelector("main").classList.toggle("overview", home);
  renderMachines(home, q);
  // Keep the board filters together, without changing the keyboard order of the tabs.
  const tools = $("fleetTools");
  if (page === "machines") $("controls").after(tools);
  else if (!q && page === "board") $("controls").before(tools);
  else if (tools.closest(".toolbar")) $("machineResults").before(tools);
  renderFileSummary();
  if (page === "files") {
    $("query").placeholder = tr("searchFiles");
    $("query").setAttribute("aria-label", tr("findFile"));
  } else if (page === "history") {
    $("query").placeholder = tr("searchHistory");
    $("query").setAttribute("aria-label", tr("searchHistory"));
  }
  $("foot").textContent = preview
    ? tr("demoFoot")
    : !q && page === "history"
      ? (m.local ? tr("localLimit") : tr("cloudLimit")) + tr("historyRemoval")
      : m.local
        ? tr("localFoot")
        : tr("cloudFoot");
  $("foot").hidden = !preview && !m.local && page !== "history";
  if (showActivity) {
    // Do not keep a second copy of the same tasks in a hidden table.
    for (const id of ["list", "controls", "section", "count"])
      $(id).replaceChildren();
    $("list").className = "";
  } else renderList();
}

function segmented(items, value, choose) {
  const group = el("div", "", "seg");
  for (const [v, label] of items) {
    const b = btn(label, () => choose(v));
    b.setAttribute("aria-pressed", String(v === value));
    group.append(b);
  }
  return group;
}
function selectFilter(label, items, value, choose) {
  const menu = el("select", "", "filter");
  menu.setAttribute("aria-label", label);
  for (const [v, name] of items) menu.add(new Option(name, v));
  menu.value = value;
  menu.onchange = () => choose(menu.value);
  return menu;
}

function eventName(h) {
  if (h.who === "system") return tr("planSkip");
  if (h.personal) return eventNames[h.kind] || tr("updatedTask");
  if (h.who !== "owner")
    return h.status === "done" ? tr("completedTask") : tr("reported");
  return h.status === "queued" && !h.queued_reply
    ? tr("dispatched")
    : h.status === "cancelled"
      ? tr("cancelEvent")
      : tr("replyEvent");
}
function matches(q, ...values) {
  return !q || values.join(" ").toLocaleLowerCase().includes(q);
}
function eventNote(h) {
  if (h.who === "system" && h.note.includes(" · "))
    return planIssue(h.note.split(" · ").at(-1));
  // The cloud emits these two fixed messages on claim and cancellation.
  if (
    !h.personal &&
    h.who === "owner" &&
    h.status === "cancelled" &&
    messages.canceledOrStopped.includes(h.note)
  )
    return tr("canceledOrStopped");
  if (
    !h.personal &&
    h.who !== "owner" &&
    h.status === "working" &&
    messages.acknowledged.includes(h.note)
  )
    return tr("acknowledged");
  if (!h.personal && h.who !== "owner" && h.status === "working") {
    if (messages.scheduledRunStarted.includes(h.note))
      return tr("scheduledRunStarted");
    if (messages.scheduledRunLate.includes(h.note))
      return tr("scheduledRunLate");
  }
  return h.note;
}
function historyRows(q, agent) {
  const tasks = new Map(model.tasks.map((t) => [t.id, t]));
  return model.history.flatMap((h) => {
    const task = tasks.get(h.task);
    const a = h.agent || task?.agent || (model.agents[h.who] ? h.who : "");
    const title = h.title || task?.title || tr("earlier");
    if ((agent && agent !== a) || (!q && !inScope(a))) return [];
    if (
      !matches(
        q,
        title,
        task?.title,
        eventNote(h),
        model.agents[a],
        keywords(a),
        status[h.status],
        eventName(h),
        source(task || h),
      )
    )
      return [];
    return [{ h, a, task, title }];
  });
}
function renderList() {
  if (!model) return;
  const m = model,
    q = query(),
    list = $("list"),
    controls = $("controls");
  if (page === "machines") return managerList(q);
  if (page === "files") return renderFileCenter(q);
  const isHistory = q ? searchMode === "history" : page === "history";
  const board = !q && page === "board",
    inbox = !q && page === "inbox";
  const rows = isHistory || q ? historyRows(q, q ? "" : person) : [];
  let tasks = m.tasks.filter((t) =>
    q
      ? matches(
          q,
          t.title,
          m.agents[t.agent],
          t.note,
          t.detail,
          t.answer,
          scheduleWords(t),
          taskFiles(t)
            .map((f) => f.name)
            .join(" "),
          keywords(t.agent),
          status[t.status],
          source(t),
        )
      : homeTask(t) && inScope(t.agent) && (!inbox || needs(t)),
  );
  controls.replaceChildren();
  list.replaceChildren();
  list.className = "";
  if (q) {
    controls.append(
      segmented(
        [
          ["tasks", tr("taskMatches", { n: tasks.length })],
          ["history", tr("eventMatches", { n: rows.length })],
        ],
        searchMode,
        (v) => {
          searchMode = v;
          renderList();
        },
      ),
    );
  } else {
    if (page !== "home")
      controls.append(
        selectFilter(
          tr("byAgent"),
          [
            ["", tr("allAgents")],
            ...machines()
              .filter((x) => grouped(x) && (!inbox || !x.archived))
              .map((x) => [
                x.agent,
                x.archived
                  ? tr("archivedLabel", { name: m.agents[x.agent] })
                  : m.agents[x.agent],
              ]),
          ],
          person,
          (v) => {
            person = v;
            renderNav();
            renderList();
          },
        ),
      );
    if (
      inbox ||
      (!board && !isHistory && (m.tasks.some(homeTask) || scope !== "open"))
    ) {
      const options = inbox
        ? [
            ["open", tr("all"), needs],
            ["waiting", tr("waiting"), (t) => t.status === "waiting"],
            ["blocked", tr("blocked"), (t) => t.status === "blocked"],
          ]
        : [
            ["open", tr("open"), (t) => !closed(t)],
            ["waiting", tr("inbox"), needs],
            ["working", tr("working"), (t) => t.status === "working"],
            ["todo", tr("todo"), todo],
            ["closed", tr("closed"), closed],
            ["all", tr("all"), () => true],
          ];
      if (scope === "today")
        options.push(["today", tr("doneToday"), completedToday]);
      if (page === "home" && overviewMachines().length) {
        if (scope === "stale") options.push(["stale", tr("stale"), stale]);
        controls.append(
          selectFilter(tr("taskScope"), options, scope, (v) => {
            scope = v;
            renderPage();
          }),
        );
      } else {
        controls.append(
          segmented(options, scope, (v) => {
            scope = v;
            if (page === "home") renderPage();
            else renderList();
          }),
        );
      }
      const selected = options.find(([key]) => key === scope);
      tasks = tasks.filter(
        !inbox && scope === "stale" ? stale : (selected || options[0])[2],
      );
    }
  }
  tasks.sort((a, b) => {
    if (q || sortBy === "recent") return recent(a, b);
    if (inbox || (scope === "stale" && !board)) return a.updated - b.updated;
    return (
      Number(closed(a)) - Number(closed(b)) ||
      Number(needs(b)) - Number(needs(a)) ||
      recent(a, b)
    );
  });
  $("section").textContent = isHistory
    ? tr("timeline")
    : !q && page === "home" && scope === "stale"
      ? tr("stale")
      : board
        ? tr("byStatus")
        : inbox
          ? tr("forReview")
          : q
            ? tr("matchedTasks")
            : person
              ? tr("assigned")
              : tr("tasks");
  if (document.querySelector(".home-tasks") && scope !== "stale" && !person)
    $("section").textContent = tr("taskTotal", { n: tasks.length });
  $("count").textContent = String(isHistory ? rows.length : tasks.length);
  if (board) {
    renderBoard(tasks);
  } else if (isHistory && rows.length) {
    renderHistory(rows);
  } else if (isHistory || !tasks.length) {
    renderEmpty(q, isHistory, inbox, rows.length);
  } else {
    const head = el("div", "", "item labels");
    head.append(
      el("span", inbox ? tr("questionColumn") : tr("progressColumn")),
      el("span", tr("assistant")),
      el("span", tr("status")),
    );
    if (q) head.append(el("span", tr("updated")));
    else {
      const sort = btn(
        sortBy === "recent"
          ? tr("newest")
          : inbox || scope === "stale"
            ? tr("oldest")
            : tr("updatedSort"),
        () => {
          sortBy = sortBy === "recent" ? "priority" : "recent";
          renderList();
        },
        "sort",
      );
      sort.title =
        sortBy === "recent"
          ? inbox
            ? tr("waitingFirst")
            : scope === "stale"
              ? tr("recentHint")
              : tr("priorityFirst")
          : tr("latestFirst");
      head.append(sort);
    }
    list.className = "table" + (inbox ? " inbox" : "");
    list.append(head, ...tasks.map((t) => taskButton(t, false, inbox)));
  }
}
function taskButton(t, tile, inbox = false) {
  const b = btn("", () => openThread(t), tile ? "tile" : "item");
  const info = el("div", "", "info");
  const name = el("b", t.title);
  if (!preview && !model.local && (t.personal || t.ext))
    name.prepend(el("span", source(t), "origin"));
  const files = taskFiles(t);
  if (files.length) {
    const clip = el("span", "", "attachment-count");
    clip.append(icon("attachment"), String(files.length));
    clip.title = files.map((f) => f.name).join("\n");
    name.prepend(clip);
  }
  const plan = scheduleOf(t);
  if (plan) name.prepend(scheduleIcon(t));
  info.append(name, el("small", delivery(t)));
  if (plan) {
    const mini = el(
      "span",
      [plan.summary, scheduleStatus(plan)].join(" · "),
      "plan-mini",
    );
    mini.title = scheduleCaption(plan);
    info.append(mini);
  }
  b.title = t.title + "\n" + delivery(t);
  if (stale(t)) b.classList.add("stale");
  if (tile) {
    // Columns provide the common status. Keep exceptions visible on the card.
    if (["blocked", "cancelled", "queued", "draft"].includes(t.status))
      b.append(tag(t));
    b.append(info, box(who(t.agent), stamp(t.updated)));
    b.setAttribute(
      "aria-label",
      [
        t.title,
        model.agents[t.agent],
        status[t.status],
        delivery(t),
        ...(scheduleOf(t) ? [scheduleCaption(scheduleOf(t))] : []),
        time(t.updated),
      ].join(" · "),
    );
    if (t.personal && !preview && !isArchived(t.agent)) {
      b.draggable = true;
      b.ondragstart = (e) => {
        moving = t;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("application/x-micecrew", "local");
      };
      b.ondragend = clearDrag;
    }
  } else {
    const action =
      inbox && !preview
        ? el(
            "span",
            t.personal ? tr("decide") : t.ext ? tr("view") : tr("reply"),
            "action",
          )
        : icon("arrow");
    b.append(info, who(t.agent), tag(t), stamp(t.updated), action);
  }
  return b;
}
let moving;
function clearDrag() {
  moving = null;
  document
    .querySelectorAll(".drag-over")
    .forEach((c) => c.classList.remove("drag-over"));
}
function renderBoard(tasks) {
  const list = $("list");
  list.className = "board";
  for (const [label, stage, match] of groups) {
    const group = tasks.filter(match);
    const col = el("section", "", "column");
    col.dataset.stage = stage;
    const head = box(
      el("b", label),
      el("span", String(group.length), "counter"),
    );
    if (!preview && !isArchived(person) && (model.local || stage === "draft")) {
      head.append(
        square("plus", tr("addTo", { group: label }), () =>
          assign(person, null, stage),
        ),
      );
    }
    col.append(head, ...group.map((t) => taskButton(t, true)));
    if (!group.length) col.append(el("small", tr("noTasks"), "blank-col"));
    col.ondragover = (e) => {
      if (!moving || !moving.personal || preview || match(moving)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      col.classList.add("drag-over");
    };
    col.ondragleave = (e) => {
      if (!col.contains(e.relatedTarget)) col.classList.remove("drag-over");
    };
    col.ondrop = (e) => {
      e.preventDefault();
      const t = moving;
      clearDrag();
      if (t?.personal && !match(t) && !preview) changeStage(t, stage);
    };
    list.append(col);
  }
}
function renderHistory(rows) {
  const list = $("list");
  list.className = "timeline";
  let day = "";
  const formatter = new Intl.DateTimeFormat(locale(), {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  });
  for (const { h, a, task, title } of rows) {
    const date = formatter.format(h.stamp);
    if (day !== date) {
      list.append(el("h3", date));
      day = date;
    }
    const b = btn(
      "",
      () =>
        task
          ? detail(task)
          : modal(title, historyEntry(h), el("small", tr("outOfRange"))),
      "event",
    );
    const info = el("div", "", "info");
    const original = eventNote(h);
    const note =
      !h.personal && h.who === a && h.status === "done" && original
        ? fileReportPreview(original) || original
        : original;
    const action = (h.who === "owner" ? tr("ownerPrefix") : "") + eventName(h);
    info.append(
      el("b", title),
      el("small", action + (note && note !== title ? " · " + note : "")),
    );
    const agent = computerLabel(a);
    agent.classList.add("actor");
    agent.title = model.agents[a] || tr("unknownAgent");
    b.append(
      stamp(h.stamp, true),
      a ? avatar(a) : icon("history"),
      info,
      agent,
      tag(h),
      el("span", source(task || h), "source"),
      icon("arrow"),
    );
    list.append(b);
  }
}
function renderEmpty(q, isHistory, inbox, events) {
  const list = $("list"),
    empty = el("div", "", "empty");
  if (
    !q &&
    page === "home" &&
    !preview &&
    !model.local &&
    !overviewMachines().length
  ) {
    empty.classList.add("grant-empty");
    empty.append(
      icon("computers"),
      el("h3", tr("grantEmpty")),
      el("p", tr("grantStart")),
      btn(tr("connectOne"), () => setup(), "primary"),
    );
  } else if (
    !q &&
    !inbox &&
    !isHistory &&
    !person &&
    !model.tasks.some(homeTask) &&
    !preview
  ) {
    empty.classList.add("first-run");
    empty.append(
      $("blank-art").content.cloneNode(true),
      el("h3", tr("startTask")),
      el("p", model.local ? tr("localStart") : tr("cloudStart")),
    );
    const actions = box(
      btn(tr("newTask"), () => openWriter(), "primary"),
      btn(tr("tryDemo"), demo),
    );
    actions.firstChild.prepend(icon("plus"));
    actions.lastChild.prepend(icon("demo"));
    empty.append(actions);
  } else {
    const fresh = inbox && scope === "open" && !q;
    empty.append(
      icon(q ? "search" : fresh ? "done" : isHistory ? "history" : "todo"),
      el(
        "h3",
        q
          ? tr("noMatch", {
              type: isHistory ? tr("eventsLower") : tr("tasksLower"),
            })
          : fresh
            ? tr("emptyInbox")
            : isHistory
              ? tr("noHistory")
              : scope === "stale"
                ? tr("reviewLater")
                : tr("noTasksFiltered"),
      ),
    );
    if (q && !isHistory && events)
      empty.append(
        btn(
          tr("showEvents", { n: events }),
          () => {
            searchMode = "history";
            renderList();
          },
          "link",
        ),
      );
    else if (q) empty.append(btn(tr("clearSearch"), clearSearch, "link"));
    else if (person && !inbox && !isHistory && !preview)
      empty.append(btn(tr("newTask"), () => openWriter(person), "link"));
    else if (!inbox && !isHistory && scope !== "all")
      empty.append(
        btn(
          tr("allTasks"),
          () => {
            scope = "all";
            renderPage();
          },
          "link",
        ),
      );
    else empty.append(btn(tr("goHome"), () => go(), "link"));
  }
  list.append(empty);
}

let demoStart, savedLayout;
async function demo() {
  if (busy || !model || transfers.size) return;
  if (!preview && hasUnsentText() && !confirm(tr("discardDraft"))) return;
  seq++;
  loading = false;
  clear();
  preview = !preview;
  restoreSections();
  if (!preview) {
    [layoutChoice, grouping] = savedLayout;
    document.body.classList.remove("sample");
    $("sampleBar").hidden = true;
    await refresh(true);
    return;
  }
  savedLayout = [layoutChoice, grouping];
  layoutChoice = "";
  grouping = "provider";
  demoStart = Date.now();
  loadDemo();
  render();
}
function loadDemo() {
  // This catalogue is deliberately independent of real machines and aliases.
  const agents = {
    muse: "Muse 01",
    grok: "Grok Bot 01",
    duet: "Claude Duet",
    dot: "Dot 01",
    dot2: "Dot 02",
    grok2: "Grok Bot 02",
    muse2: "Muse 02",
  };
  const projects = {
    muse: "demoGroupOne",
    grok: "demoGroupThree",
    duet: "demoGroupTwo",
    dot: "demoGroupTwo",
    dot2: "demoGroupThree",
    grok2: "demoGroupTwo",
    muse2: "demoGroupOne",
  };
  model = {
    agents,
    machines: Object.entries(agents).map(([agent, name]) => ({
      agent,
      name,
      provider: agent.replace(/2$/, ""),
      project: tr(projects[agent]),
      remote: false,
      archived: false,
    })),
    roles: {
      ...roleIdeas,
      dot2: tr("demoRoleResearch"),
      grok2: tr("demoRoleInsights"),
      muse2: tr("demoRoleBrand"),
    },
    requests: [],
    connections: Object.keys(agents),
    history: [],
    tasks: [
      ["duet", tr("demoLogin"), "waiting", tr("demoLoginNote"), 3],
      ["muse", tr("demoHero"), "blocked", tr("demoHeroNote"), 11],
      ["grok", tr("demoMarket"), "working", tr("demoMarketNote"), 14],
      ["dot", tr("demoRelease"), "working", tr("demoReleaseNote"), 20],
      ["duet", tr("demoLayout"), "working", tr("demoLayoutNote"), 42],
      ["grok2", tr("demoFeedback"), "queued", tr("awaitingClaim"), 1590],
      ["muse2", tr("demoPost"), "queued", tr("awaitingClaim"), 67],
      ["dot2", tr("demoInterview"), "done", tr("demoInterviewNote"), 125],
    ].map(([agent, title, status, note, mins], id) => ({
      agent,
      title,
      status,
      note,
      id,
      detail: tr("demoDetail", { title }),
      updated: demoStart - mins * 60000,
    })),
  };
  model.tasks[2].schedule = {
    state: "active",
    summary: tr("schedWeekdays") + " 09:00",
    timezone: "Asia/Taipei",
    reported_at: model.tasks[2].updated,
  };
  model.tasks[3].schedule = {
    state: "paused",
    summary: tr("schedDaily") + " 18:00",
    timezone: "Asia/Taipei",
    reported_at: model.tasks[3].updated,
  };
  model.history = model.tasks
    .flatMap((t) => {
      const created = {
        task: t.id,
        stamp: t.updated - 90 * 60000,
        who: "owner",
        note: t.title,
        status: "queued",
      };
      if (t.status === "queued") return [{ ...created, stamp: t.updated }];
      return [
        {
          task: t.id,
          stamp: t.updated,
          who: t.agent,
          note: t.note,
          status: t.status,
        },
        created,
      ];
    })
    .sort((a, b) => b.stamp - a.stamp);
}

function changeLanguage(next) {
  if (dlg.open || busy || !supportedLanguages.includes(next)) return;
  const previous = language;
  if (extras.open) {
    showLanguages(false);
    extras.open = false;
    extras.querySelector("summary").focus({ preventScroll: true });
  }
  // Explicitly choosing the detected language also pins it for future launches.
  const bridge = window.webkit?.messageHandlers?.language;
  if (bridge) bridge.postMessage(next);
  else localStorage.setItem("micecrew.language", next);
  if (next === language) return;
  language = next;
  $("error").textContent = "";
  applyStaticCopy();
  loadLabels();
  if (!model) return;
  if (preview) {
    const group = ["demoGroupOne", "demoGroupTwo", "demoGroupThree"].find(
      (key) => tr(key, undefined, previous) === projectFilter,
    );
    if (group) projectFilter = tr(group);
    loadDemo();
  }
  render();
}

function clearSearch() {
  $("query").value = "";
  renderNav();
  renderPage();
}
$("query").oninput = () => {
  searchMode = page === "history" ? "history" : "tasks";
  renderNav();
  renderPage();
  window.scrollTo(0, 0);
};
$("new").onclick = () => {
  if (preview) return error(tr("exitFirst"));
  const t = page === "thread" && !query() ? activeTask() : null;
  if (t && !t.ext && eligible(t.agent, !!t.personal))
    return openWriter(t.agent, !!t.personal);
  openWriter(query() || isArchived(person) ? "" : person);
};
$("exit").onclick = $("demo").onclick = demo;
$("refresh").onclick = () => refresh(true);
document.addEventListener("keydown", (e) => {
  if (dlg.open || !model || e.isComposing) return;
  if (e.key === "Escape" && !$("composeMenu").hidden) {
    closeComposeTools(true);
    return;
  }
  if (e.key === "Escape" && !$("recipientMenu").hidden) {
    closeRecipient(true);
    return;
  }
  if (e.key === "Escape" && extras.open) {
    if (!languageList.hidden) {
      showLanguages(false);
      languageButton.focus({ preventScroll: true });
      return;
    }
    extras.open = false;
    extras.querySelector("summary").focus();
    return;
  }
  if (e.key === "Escape" && drawerOpen()) {
    dismissDrawer();
    return;
  }
  if (e.key === "Escape" && $("query").value) {
    clearSearch();
    if (page === "write") $("prompt").focus({ preventScroll: true });
    return;
  }
  if (
    e.key === "Escape" &&
    page === "thread" &&
    !query() &&
    e.target !== $("query")
  ) {
    leaveThread();
    return;
  }
  // Ctrl+N and Ctrl+1…7 are reserved by Windows browsers. Avoid AltGr input.
  const windowsShortcut =
    windowsUI && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;
  if (windowsUI && e.altKey && !windowsShortcut) return;
  if (!windowsShortcut && !e.metaKey && !e.ctrlKey) return;
  if (e.code === "Backslash" || e.key === "\\") {
    e.preventDefault();
    if (!quickSending)
      setSidebar(
        wideSidebar.matches
          ? document.body.classList.contains("collapsed")
          : !drawerOpen(),
      );
    return;
  }
  if (["f", "k"].includes(e.key.toLowerCase())) {
    e.preventDefault();
    if (e.key.toLowerCase() === "f") focusPageSearch();
    else focusSearch();
  }
  if (e.key === "n") {
    e.preventDefault();
    $("new").click();
  }
  if (e.key === "r") {
    e.preventDefault();
    refresh(true);
  }
  if ((windowsShortcut || e.metaKey) && /^[1-7]$/.test(e.key)) {
    e.preventDefault();
    navigatePage(Number(e.key) - 1);
  }
});
document.addEventListener("DOMContentLoaded", () => {
  start().catch(() => ($("intro").textContent = tr("relaunch")));
  setInterval(() => refresh(), 15000);
  window.addEventListener("online", retrySnapshot);
  setInterval(() => {
    updateFileTimes();
    if (dlg.open) content.querySelector(".connection-settings")?.tick();
  }, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      if (model?.sessionUntil <= Date.now())
        localOnly(messages.expiredSession[0]);
      else refresh(true);
    }
  });
});

// File metadata comes from the current cloud snapshot. A receipt is proof of
// a completed local download in this session. Absence from a snapshot is not.
let fileSession = 0,
  fileTab = "output",
  lastSaved = "",
  nextFileBoundary = Infinity;
const receipts = new Map(),
  transfers = new Set(),
  downloadErrors = new Map();
const dayMs = 86400000;
function hasFiles() {
  const s = model?.storage;
  return !!(
    session &&
    !preview &&
    !offline &&
    !model?.local &&
    s &&
    Number.isSafeInteger(s.used) &&
    s.used >= 0 &&
    s.limit > 0 &&
    s.maxFile > 0 &&
    Array.isArray(model.files) &&
    (!model.sessionUntil || model.sessionUntil > Date.now())
  );
}
function canAttach(agent) {
  return hasFiles() && authorized(agent);
}
function clearFileState() {
  fileSession++;
  nextFileBoundary = Infinity;
  receipts.clear();
  transfers.clear();
  downloadErrors.clear();
  lastSaved = "";
  $("fileSummary").replaceChildren();
  $("fileSummary").hidden = true;
  window.webkit?.messageHandlers?.filesAvailable?.postMessage(false);
}
function fileSize(bytes) {
  const unit = bytes >= 1e9 ? 3 : bytes >= 1e6 ? 2 : bytes >= 1e3 ? 1 : 0;
  return (
    (bytes / 1000 ** unit).toLocaleString(locale(), {
      maximumFractionDigits: 2,
    }) +
    " " +
    ["B", "KB", "MB", "GB"][unit]
  );
}
function fileTask(id) {
  return model.tasks.find((t) => !t.personal && t.id === id);
}
function currentFiles() {
  return hasFiles()
    ? model.files.filter(
        (f) =>
          f.task_id &&
          (f.direction === "output" || f.direction === "input") &&
          !receipts.has(f.id),
      )
    : [];
}
function taskFiles(t) {
  if (!hasFiles() || t.personal) return [];
  return [...currentFiles(), ...receipts.values()].filter(
    (f) => f.task_id === t.id,
  );
}
function pendingResults() {
  return currentFiles().filter(
    (f) => f.direction === "output" && f.expires > Date.now(),
  );
}
function countdown(expires) {
  const ms = expires - Date.now();
  if (!(ms > 0)) return tr("fileExpired");
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return tr("secondsLeft", { n: Math.ceil(ms / 1000) });
  if (minutes < 60) return tr("minutesLeft", { n: minutes });
  return tr("hoursLeft", { h: Math.floor(minutes / 60), m: minutes % 60 });
}
function updateFileTimes() {
  if (!model || preview || model.local) return;
  if (model.sessionUntil && model.sessionUntil <= Date.now())
    return localOnly(messages.expiredSession[0]);
  if (!hasFiles()) return;
  if (Date.now() >= nextFileBoundary) {
    renderNav();
    renderFileSummary();
    if (page === "files") renderList();
    if (page === "schedules") renderSchedules();
    $("workspaceSearch")?.refreshResults();
    syncFileDialog();
  }
  for (const node of document.querySelectorAll("[data-expires]")) {
    const text = countdown(Number(node.dataset.expires));
    if (node.textContent !== text) node.textContent = text;
  }
}
function storageMeter() {
  const { used, limit } = model.storage,
    ratio = used / limit;
  const meter = el("div", "", "storage-meter" + (ratio >= 0.8 ? " high" : ""));
  const bar = el("progress");
  bar.max = limit;
  bar.value = used;
  bar.setAttribute("aria-label", tr("storage"));
  const head = box(
    el("b", tr("storage")),
    el("span", tr("usage", { used: fileSize(used), limit: fileSize(limit) })),
  );
  const foot = box(
    el("span", tr("spaceLeft", { n: fileSize(Math.max(0, limit - used)) })),
    el(
      "b",
      tr(ratio >= 0.8 ? "spaceWarning" : "usedPct", {
        n: Math.floor(ratio * 100),
      }),
    ),
  );
  meter.append(head, bar, foot);
  return meter;
}
function renderFileSummary() {
  const panel = $("fileSummary");
  panel.replaceChildren();
  nextFileBoundary = Infinity;
  const now = Date.now();
  const quota = $("quota");
  const warning = $("lowStorage");
  warning.hidden = true;
  quota.hidden = !hasFiles() || page === "files";
  quota.replaceChildren();
  if (!quota.hidden) {
    const meter = storageMeter();
    const { used, limit } = model.storage;
    quota.title = [
      tr("storage"),
      tr("usage", { used: fileSize(used), limit: fileSize(limit) }),
      tr("spaceLeft", { n: fileSize(Math.max(0, limit - used)) }),
    ].join(" · ");
    quota.setAttribute("aria-label", quota.title + " · " + tr("files"));
    meter.querySelector("b").textContent = tr("lightStorage");
    meter.querySelector(".row span").textContent =
      fileSize(used) + " / " + fileSize(limit);
    quota.append(meter);
    if (meter.classList.contains("high")) {
      warning.replaceChildren(
        icon("cloud"), tr("spaceWarning", { n: Math.floor(used / limit * 100) }),
      );
      warning.title = quota.title;
      warning.hidden = false;
    }
  } else {
    quota.removeAttribute("title");
    quota.removeAttribute("aria-label");
  }
  for (const f of currentFiles()) {
    if (f.expires > now)
      nextFileBoundary = Math.min(nextFileBoundary, f.expires);
    if (f.expires - dayMs >= now)
      nextFileBoundary = Math.min(nextFileBoundary, f.expires - dayMs + 1);
  }
  if (page === "write" && !query()) {
    panel.classList.remove("compact-summary");
    renderAttention(panel, now);
    return;
  }
  panel.hidden = !hasFiles() || !["home", "inbox"].includes(page) || !!query();
  if (panel.hidden) return;
  const pending = pendingResults(),
    urgent = pending.filter((f) => f.expires - now < dayMs).length;
  panel.classList.add("compact-summary");
  const { used, limit } = model.storage;
  if (pending.length) {
    const summary = btn(
      "",
      () => go("files"),
      "file-summary-link" + (urgent ? " urgent" : ""),
    );
    const badge = el("span", "", "file-icon");
    badge.append(icon(urgent ? "history" : "download"));
    const info = el("span");
    info.append(el("b", tr("pendingShort", { n: pending.length })));
    if (urgent) info.append(el("small", tr("urgentResults", { n: urgent })));
    summary.append(badge, info, icon("arrow"));
    panel.append(summary);
  }
  if (used >= limit * 0.8) {
    const warning = btn(
      tr("spaceWarning", { n: Math.floor((used / limit) * 100) }),
      () => go("files"),
      "space-notice",
    );
    warning.prepend(icon("cloud"));
    panel.append(warning);
  }
  panel.hidden = !panel.childElementCount;
}
function expiryLabel(file) {
  const remaining = file.expires - Date.now();
  const wrap = el(
    "div",
    "",
    "expiry" +
      (!(remaining > 0) ? " elapsed" : remaining < dayMs ? " soon" : ""),
  );
  const label = el("b", countdown(file.expires));
  label.dataset.expires = file.expires;
  wrap.append(
    label,
    el("small", tr("expiresAt", { time: time(file.expires) })),
  );
  return wrap;
}
const visiblePaths = new WeakSet();
function renderReceipt(file) {
  const area = el("div", "", "receipt");
  const state =
    file.cloud === "deleted"
      ? "cloudDeleted"
      : file.cloud === "pending"
        ? "cloudPending"
        : "cloudUnknown";
  const note = el(
    "b",
    tr(state),
    file.cloud === "deleted" ? "verified" : "uncertain",
  );
  note.prepend(icon("done"));
  const path = el("code", file.path, "result-path");
  path.tabIndex = 0;
  const show = disclosure(
    path,
    (open, button) => {
      button.title = tr(open ? "hidePath" : "showPath");
      button.setAttribute("aria-label", tr(state) + " · " + button.title);
      path.hidden = !open;
      if (open) visiblePaths.add(file);
      else visiblePaths.delete(file);
    },
    visiblePaths.has(file),
  );
  show.classList.add("path-toggle");
  show.prepend(note);
  const copy = btn(
    tr("copyPath"),
    async () => {
      try {
        await navigator.clipboard.writeText(file.path);
        copy.textContent = tr("pathCopied");
      } catch {
        const range = document.createRange();
        if (path.hidden) show.click();
        range.selectNodeContents(path);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        copy.textContent = tr("manualCopy");
      }
    },
    "copy-path",
  );
  copy.prepend(icon("copy"));
  area.append(show, copy, path);
  return area;
}
// File badges use the name alone. No remote file, thumbnail or preview is
// requested to draw a row or to show the attachments in an unsent draft.
const fileTypes = [
  ["pdf", /\.pdf$/i],
  ["photo", /\.(png|jpe?g|gif|avif|webp|heic|bmp|tiff?|svg|psd)$/i],
  ["sheet", /\.(csv|tsv|xlsx?|numbers|ods)$/i],
  ["zip", /\.(zip|rar|tar|gz|7z)$/i],
  ["slides", /\.(pptx?|key|odp)$/i],
  ["media", /\.(mp[34]|m4[av]|mov|wav|webm|avi|aac)$/i],
  ["code", /\.(json|jsx?|tsx?|py|html?|css|swift|yml|yaml|sql|xml)$/i],
];
function fileKind(name) {
  return fileTypes.find(([, pattern]) => pattern.test(name))?.[0] || "document";
}
function fileBadge(name) {
  const kind = fileKind(name);
  const badge = el("i", "", "file-icon file-kind");
  badge.dataset.kind = kind;
  badge.setAttribute("aria-hidden", "true");
  badge.append(icon(kind === "pdf" ? "document" : kind));
  return badge;
}
function fileRow(file, withTask = false) {
  const output = file.direction === "output",
    saved = receipts.has(file.id);
  const row = el("article", "", "file-item" + (saved ? " saved" : ""));
  row.dataset.file = file.id;
  const glyph = fileBadge(file.name);
  const info = el("div", "", "file-info");
  const name = el("b", file.name);
  name.dir = "auto";
  name.title = file.name;
  info.append(name);
  if (withTask) {
    const meta = el("div", "", "file-meta");
    meta.append(el("small", fileSize(file.bytes)));
    info.append(meta);
    const t = fileTask(file.task_id);
    if (t) {
      const ref = btn("", () => detail(t), "file-task link");
      ref.append(
        avatar(t.agent),
        computerLabel(t.agent),
        el("span", "·"),
        el("span", t.title, "cut"),
      );
      ref.title = model.agents[t.agent] + " · " + t.title;
      meta.append(ref);
    } else meta.append(el("small", tr("earlier")));
  } else
    info.append(
      el(
        "small",
        tr(output ? "outputFile" : "inputFile") + " · " + fileSize(file.bytes),
      ),
    );
  row.append(glyph, info);
  if (saved) row.append(renderReceipt(file));
  else {
    row.append(expiryLabel(file));
    if (output) {
      const running = transfers.has(file.id),
        reason = downloadErrors.get(file.id);
      const action = btn(
        tr(running ? "savingFile" : reason ? "retryDownload" : "downloadMac"),
        () => downloadResult(file),
        "download-mac",
      );
      action.title = action.textContent + " · " + file.name;
      action.setAttribute("aria-label", action.title);
      action.replaceChildren(
        icon(running ? "refresh" : "download"),
        el("span", action.textContent),
      );
      action.disabled = running || !(file.expires > Date.now());
      if (running) action.setAttribute("aria-busy", "true");
      row.append(action);
      if (reason)
        row.append(el("small", localizeError(reason), "transfer-error"));
    }
  }
  return row;
}
function syncFileDialog(includeThread = true) {
  if (includeThread && page === "thread" && !query()) renderThreadFiles();
  const section = $("taskFiles");
  if (section) {
    const task = fileTask(section.dataset.task);
    const files = task ? taskFiles(task) : [];
    const previous = section.childElementCount;
    section.replaceChildren();
    section.hidden = !files.length && !previous;
    if (files.length) {
      section.append(
        el("h3", tr("attachments")),
        ...files.map((f) => fileRow(f)),
      );
      if (files.some((f) => f.direction === "input"))
        section.append(el("small", tr("inputHelp")));
      if (files.some((f) => f.direction === "output" && !receipts.has(f.id)))
        section.append(el("small", tr("resultsHelp")));
    } else if (previous) section.append(el("small", tr("filesGone")));
  }
  content.querySelector(".attachment-picker")?.updateAvailability();
}
function openFileTab(value) {
  fileTab = value;
  renderPage();
  $("controls")
    .querySelector('[aria-pressed="true"]')
    ?.focus({ preventScroll: true });
}
function fileControls(sets) {
  const controls = $("controls");
  const expanded = $("fileFilters")?.hidden === false;
  const tabs = segmented(
    Object.keys(sets).map((key) => [key, tr("tab_" + key)]),
    fileTab,
    openFileTab,
  );
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", tr("files"));
  Object.keys(sets).forEach((key, index) => {
    const n =
      key === "output"
        ? sets.output.filter((file) => file.expires > Date.now()).length
        : sets[key].length;
    if (n) tabs.children[index].append(el("span", String(n)));
  });
  const filters = el("div", "", "library-filters");
  filters.id = "fileFilters";
  filters.hidden = !expanded;
  const selected = [person, platformFilter, projectFilter].filter(
    Boolean,
  ).length;
  const toggle = btn(
    tr("filterFiles"),
    () => {
      filters.hidden = !filters.hidden;
      toggle.setAttribute("aria-expanded", String(!filters.hidden));
    },
    "filter-files",
  );
  toggle.prepend(icon("gear"));
  if (selected) toggle.append(el("span", String(selected)));
  toggle.setAttribute("aria-controls", filters.id);
  toggle.setAttribute("aria-expanded", String(expanded));
  const byComputer = selectFilter(
    tr("byAgent"),
    [
      ["", tr("allAgents")],
      ...machines()
        .filter(grouped)
        .map((m) => [m.agent, model.agents[m.agent]]),
    ],
    person,
    (id) => {
      person = id;
      renderPage();
    },
  );
  filters.append(filterMachines(machines(), false), byComputer);
  controls.replaceChildren(tabs, toggle, filters);
  if (selected) {
    const reset = square("close", tr("clearFilters"), () => {
      person = "";
      clearGroup();
      renderPage();
      $("controls")
        .querySelector(".filter-files")
        .focus({ preventScroll: true });
    });
    toggle.after(reset);
  }
}
function libraryCapacity() {
  const { used, limit } = model.storage;
  const high = used >= limit * 0.8;
  const section = el("details", "", "library-capacity" + (high ? " high" : ""));
  section.open = !!document.querySelector(".library-capacity[open]");
  const summary = el("summary");
  const bar = el("progress");
  bar.max = limit;
  bar.value = used;
  bar.setAttribute("aria-label", tr("storage"));
  summary.append(
    icon("cloud"),
    el("span", tr("usage", { used: fileSize(used), limit: fileSize(limit) })),
    bar,
    el("span", tr("spaceLeft", { n: fileSize(Math.max(0, limit - used)) })),
  );
  if (high)
    summary.append(
      el("b", tr("spaceWarning", { n: Math.floor((used / limit) * 100) })),
    );
  summary.append(icon("down"));
  section.append(summary, el("p", tr("filesFoot")));
  return section;
}

function renderFileCenter(q) {
  const list = $("list");
  const source = [...currentFiles(), ...receipts.values()].filter((f) => {
    const t = fileTask(f.task_id);
    return (
      inScope(t?.agent) && matches(q, f.name, t?.title, keywords(t?.agent))
    );
  });
  const sets = {
    output: source.filter(
      (f) => !receipts.has(f.id) && f.direction === "output",
    ),
    input: source.filter((f) => f.direction === "input"),
    saved: source.filter((f) => receipts.has(f.id)).reverse(),
  };
  const rows = sets[fileTab];
  if (fileTab !== "saved")
    rows.sort(
      (a, b) =>
        Number(a.expires <= Date.now()) - Number(b.expires <= Date.now()) ||
        a.expires - b.expires,
    );
  $("section").textContent = tr(
    { output: "resultList", input: "inputList", saved: "savedList" }[fileTab],
  );
  $("count").textContent = String(rows.length);
  fileControls(sets);
  const capacity = libraryCapacity();
  list.className = "file-center";
  list.replaceChildren();
  if (capacity.classList.contains("high")) list.append(capacity);
  const filtered = !!(q || person || platformFilter || projectFilter);
  const hint = tr(
    { output: "resultsHelp", input: "inputHelp", saved: "savedHelp" }[fileTab],
  );
  if (fileTab === "output" && sets.saved.some((f) => f.id === lastSaved)) {
    const recent = fileRow(receipts.get(lastSaved), true);
    recent.append(
      square("close", tr("close"), () => {
        lastSaved = "";
        renderList();
      }),
    );
    list.append(recent);
  }
  if (!rows.length) {
    const empty = el("div", "", "empty");
    const matchesElsewhere = q
      ? Object.entries(sets).filter(
          ([key, files]) => key !== fileTab && files.length,
        )
      : [];
    empty.append(
      icon(filtered ? "search" : fileTab === "output" ? "done" : "folder"),
      el(
        "h3",
        tr(
          matchesElsewhere.length
            ? "matchesOtherTab"
            : filtered
              ? "noMatchingFiles"
              : { output: "noResults", input: "noInputs", saved: "noSaved" }[
                  fileTab
                ],
        ),
      ),
    );
    for (const [key, files] of matchesElsewhere) {
      const action = btn(
        tr("showFileTab", { tab: tr("tab_" + key), n: files.length }),
        () => openFileTab(key),
        "file-other-tab",
      );
      action.append(icon("arrow"));
      empty.append(action);
    }
    if (!filtered)
      empty.append(el("p", fileTab === "output" ? tr("emptyDownloads") : hint));
    if (filtered)
      empty.append(
        btn(
          tr("clearFilters"),
          () => {
            clearGroup();
            person = "";
            clearSearch();
          },
          "link",
        ),
      );
    list.append(empty);
  }
  for (const f of rows) list.append(fileRow(f, true));
  if (rows.length) list.append(el("p", hint, "file-help"));
  if (!capacity.parentElement) list.append(capacity);
}
function redrawDownloads() {
  $("demo").disabled = transfers.size > 0;
  renderNav();
  renderFileSummary();
  if (page === "files") renderList();
  $("workspaceSearch")?.refreshResults();
  if (page === "schedules") renderSchedules();
  syncFileDialog();
}
// This handler has one entry point, the explicit button in fileRow.
async function downloadResult(file) {
  if (!hasFiles() || transfers.has(file.id) || receipts.has(file.id)) return;
  const live = model.files.find(
    (f) =>
      f.id === file.id &&
      f.task_id === file.task_id &&
      f.direction === "output",
  );
  if (!live || !(live.expires > Date.now())) {
    redrawDownloads();
    return;
  }
  const generation = fileSession;
  transfers.add(file.id);
  downloadErrors.delete(file.id);
  redrawDownloads();
  try {
    const result = await api({ id: file.id }, "files/download");
    if (generation !== fileSession || !hasFiles()) return;
    if (!result.ok || typeof result.path !== "string" || !result.path)
      throw Error(tr("downloadFailed"));
    receipts.set(file.id, { ...live, path: result.path, cloud: result.cloud });
    lastSaved = file.id;
    redrawDownloads();
    await refresh(true, true);
  } catch (e) {
    if (generation !== fileSession) return;
    if (e.code === 401) return localOnly(e.message);
    downloadErrors.set(file.id, e.message || tr("downloadFailed"));
  } finally {
    if (generation === fileSession) {
      transfers.delete(file.id);
      if (hasFiles()) redrawDownloads();
    }
  }
}

// A conversation is a view over one task, scoped to its data source. A
// local draft can share an ID with a cloud record without sharing replies.
let threadKey = "",
  previousView = null;
const replyDrafts = new Map();
let outgoingReplies = null;
const taskKey = (t) => (t.personal ? "local:" : "cloud:") + t.id;
const activeTask = () => model?.tasks.find((t) => taskKey(t) === threadKey);
function clearChat() {
  showMoreRecent = false;
  resetWriter();
  closeRecipient();
  threadKey = "";
  previousView = null;
  replyDrafts.clear();
  if (outgoingReplies) lockChat(false);
  outgoingReplies = null;
  for (const id of [
    "recentList",
    "highlights",
    "transcript",
    "replyStatus",
    "turnActions",
    "threadFiles",
    "recipientMenu",
    "draftHint",
  ])
    $(id).replaceChildren();
  $("quickReply").value = "";
  $("quickReply").placeholder = "";
  $("quickReply").removeAttribute("aria-label");
  $("recipient").replaceChildren();
  for (const id of ["recipient", "attach", "sendQuick", "sendReply"]) {
    $(id).removeAttribute("title");
    $(id).removeAttribute("aria-label");
  }
  for (const id of [
    "recents",
    "thread",
    "writer",
    "backThread",
    "taskMore",
    "memoryHint",
  ])
    $(id).hidden = true;
  document.querySelector("main").classList.remove("writing", "reading");
}
// Only group completed results when their full run history is available.
// Unresolved tasks, different machines and equal titles stay independent.
function recentThreads() {
  const cycles = new Map(plans().map((plan) => [plan.id, plan]));
  const groups = new Map(),
    rows = [];
  const eligible = model.tasks
    .filter(
      (t) =>
        !isArchived(t.agent) && (preview || model.local || authorized(t.agent)),
    )
    .sort(recent);
  for (const t of eligible) {
    const plan =
      !t.personal && t.status === "done" && t.schedule_id
        ? cycles.get(t.schedule_id)
        : null;
    if (!plan || plan.agent !== t.agent) {
      rows.push({ t });
      continue;
    }
    const current = groups.get(plan.id);
    if (current) {
      current.count++;
      if (page === "thread" && taskKey(t) === threadKey) current.t = t;
    } else {
      const row = { t, plan, count: 1 };
      groups.set(plan.id, row);
      rows.push(row);
    }
  }
  return rows;
}
function viewRuns(id) {
  go("schedules");
  if (page === "schedules") selectPlan(id);
}
let showMoreRecent = false;
const recentLimit = 5;
$("moreRecents").onclick = () => {
  showMoreRecent = !showMoreRecent;
  renderRecents();
  // Leave the viewport at the first newly available conversation.
  if (showMoreRecent) {
    const next = $("recentList").children[recentLimit];
    const link = next?.matches("button") ? next : next?.querySelector("button");
    link?.focus({ preventScroll: true });
    link?.scrollIntoView({ block: "nearest" });
  } else $("foldRecents").scrollIntoView({ block: "nearest" });
};
function renderRecents() {
  const writing = !query() && page === "write";
  if (writing) $("new").setAttribute("aria-current", "page");
  else $("new").removeAttribute("aria-current");
  $("quickWrite").hidden = preview || writing;
  $("quickWrite").title = $("new").title;
  $("findTask").title = $("searchWorkspace").title = tr("workspaceFind") + " " + shortcut("K");
  const rows = recentThreads();
  if (rows.length <= recentLimit) showMoreRecent = false;
  const tasks = showMoreRecent ? rows : rows.slice(0, recentLimit);
  if (!showMoreRecent && page === "thread") {
    const active = rows.find((row) => taskKey(row.t) === threadKey);
    if (active && !tasks.includes(active)) tasks[tasks.length - 1] = active;
  }
  const more = $("moreRecents");
  more.hidden = rows.length <= recentLimit;
  more.setAttribute("aria-expanded", String(showMoreRecent));
  more.replaceChildren(tr(showMoreRecent ? "fewerRecents" : "moreRecents"), icon("down"));
  $("recents").hidden = !tasks.length;
  $("recentList").replaceChildren(
    ...tasks.map(({ t, plan, count }) => {
      const item = btn("", () => openThread(t), "nav recent");
      item.dataset.task = t.id;
      item.title = [
        model.agents[t.agent],
        t.title,
        status[t.status],
        source(t),
      ].join(" · ");
      item.append(el("span", t.title, "cut"));
      if (plan) item.prepend(icon("calendar"));
      else if (scheduleOf(t)) item.append(scheduleIcon(t));
      if (t.personal && !model.local) item.append(icon("local"));
      if (needs(t)) item.append(el("small", status[t.status], "needs-reply"));
      if (page === "thread" && !query() && taskKey(t) === threadKey)
        item.setAttribute("aria-current", "page");
      if (count > 1) {
        const group = el("div", "", "recent-runs");
        const runs = btn(
          tr("recentRuns", { n: count }),
          () => viewRuns(plan.id),
          "run-group-open",
        );
        runs.title = tr("recentRunLabel", { title: plan.title, n: count });
        runs.setAttribute("aria-label", runs.title);
        group.append(item, runs);
        return group;
      }
      return item;
    }),
  );
}
function setChatVisibility(chat) {
  const main = document.querySelector("main");
  $("schedulePage").hidden = page !== "schedules";
  if (page !== "schedules") $("schedulePage").replaceChildren();
  if (page !== "thread" || query()) $("threadPlan").replaceChildren();
  const writing = chat && page === "write",
    reading = chat && page === "thread";
  main.classList.toggle("writing", writing);
  main.classList.toggle("reading", reading);
  $("writer").hidden = !writing;
  $("thread").hidden = $("backThread").hidden = $("taskMore").hidden = !reading;
  $("headline").hidden = writing;
  if (!writing) {
    closeComposeTools();
    closeRecipient();
    $("highlights").replaceChildren();
    $("recipient").replaceChildren();
    $("recipient").removeAttribute("title");
    $("recipient").removeAttribute("aria-label");
    draftBatch?.root.remove();
  }
  if (!reading) {
    $("memoryHint").hidden = true;
    $("quickReply").removeAttribute("aria-describedby");
    $("transcript").replaceChildren();
    $("replyStatus").replaceChildren();
    $("threadFiles").replaceChildren();
    $("turnActions").replaceChildren();
    $("quickReply").value = "";
    $("quickReply").placeholder = "";
    $("quickReply").removeAttribute("aria-label");
    $("replyBox").hidden = true;
  }
  // Keep input focus intact when a poll updates the surrounding list.
  if (writing && $("fileSummary").parentElement !== $("writer"))
    $("highlights").before($("fileSummary"));
  if (!writing && $("fileSummary").parentElement === $("writer"))
    $("pairs").before($("fileSummary"));
}
function renderChatPage() {
  document.querySelector("main").classList.remove("overview");
  $("query").placeholder = tr("search");
  $("query").setAttribute("aria-label", tr("searchLabel"));
  for (const id of [
    "agents",
    "fleetTools",
    "machineResults",
    "list",
    "controls",
    "section",
    "count",
  ])
    $(id).replaceChildren();
  for (const id of [
    "addMachine",
    "panel",
    "foot",
    "agents",
    "fleetTools",
    "machineResults",
  ])
    $(id).hidden = true;
  $("list").className = "";
  renderFileSummary();
  if (page === "write") renderWriter();
  else if (page === "schedules") renderSchedules();
  else renderThread();
}
function openThread(t) {
  if (!model || busy || dlg.open || !t) return;
  if (page !== "thread" || query()) {
    previousView = {
      page,
      person,
      homeView,
      scope,
      platformFilter,
      projectFilter,
      archiveView,
      fileTab,
      searchMode,
      threadKey,
      scheduleFilter,
      search: $("query").value,
      scroll: window.scrollY,
    };
  }
  threadKey = taskKey(t);
  go("thread");
  if (!$("replyBox").hidden) $("quickReply").focus({ preventScroll: true });
  else $("backThread").focus({ preventScroll: true });
  window.scrollTo(0, document.documentElement.scrollHeight);
}
function leaveThread() {
  if (!model || dlg.open || quickSending) return;
  const prev = previousView;
  threadKey = "";
  previousView = null;
  if (!prev) return go(preview ? "home" : "write");
  ({
    page,
    person,
    homeView,
    scope,
    platformFilter,
    projectFilter,
    archiveView,
    fileTab,
    searchMode,
    threadKey,
    scheduleFilter,
  } = prev);
  $("query").value = prev.search;
  render();
  window.scrollTo(0, prev.scroll);
  if (page === "write" && !query()) $("prompt").focus({ preventScroll: true });
}
$("backThread").onclick = leaveThread;
$("taskMore").onclick = () => {
  const t = activeTask();
  if (t && !busy) detail(t);
};
$("quickWrite").onclick = () => $("new").click();
$("findTask").onclick = $("searchWorkspace").onclick = () => focusSearch();

function renderThreadFiles() {
  const t = activeTask(),
    region = $("threadFiles");
  const files = t ? taskFiles(t) : [];
  region.replaceChildren(...files.map((f) => fileRow(f)));
  region.hidden = !files.length;
}
// A report is text, not proof of a download. The card alone describes saving
// and cloud cleanup. Keep unfamiliar notes, errors and requests in full.
function fileReportPreview(text, files = []) {
  const hash = /(?:[|｜]|\n)\s*sha-?256[ \t:：=]+[a-f\d]{64}(?![a-f\d])/i.exec(
    text,
  );
  if (!hash) return "";
  const fields = text
    .slice(0, hash.index)
    .trim()
    .split(/[|｜\n]/)
    .map((s) => s.trim());
  if (/^[a-f\d-]{6,36}$/i.test(fields[0])) fields.shift();
  const name = fields.shift();
  if (
    !/^[^/\\\r\n。!?！？:：]{1,240}\.[a-z0-9]{1,10}$/i.test(name) ||
    /\.\s/.test(name)
  )
    return "";

  let bytes, dimensions;
  for (const field of fields) {
    const size = field.match(/^(\d+|\d{1,3}(?:,\d{3})+)\s*(?:bytes?|位元組)$/i);
    const pixels = field.match(
      /^([1-9]\d{0,5})\s*[x×]\s*([1-9]\d{0,5})(?:\s+(?:px|rgba?|cmyk|png|jpe?g|gif|webp|heic|avif|tiff?))*$/i,
    );
    if (size && bytes === undefined)
      bytes = Number(size[1].replaceAll(",", ""));
    else if (pixels && !dimensions) dimensions = pixels[1] + " × " + pixels[2];
    else return "";
  }
  if (!Number.isSafeInteger(bytes) || bytes <= 0) return "";
  const tail = text.slice(hash.index + hash[0].length);
  if (
    tail
      .split(/[。；;\n]|\.(?:\s|$)/)
      .some((s) => s.trim() && !isTransferDetail(s.trim()))
  )
    return "";

  const outputs = files.filter((f) => f.direction === "output");
  if (
    dimensions &&
    fileKind(name) === "photo" &&
    outputs.length === 1 &&
    outputs[0].name === name &&
    outputs[0].bytes === bytes
  ) {
    const type = name.split(".").at(-1).toUpperCase();
    return tr("imageReturned", { type }) + " · " + dimensions;
  }
  return [name, dimensions, fileSize(bytes)].filter(Boolean).join(" · ");
}
function isTransferDetail(line) {
  if (
    /^HTTP(?:\/[\d.]+)?\s+2\d\d(?:\s+OK)?(?:\s*[,，]\s*ok\s*=\s*true)?$|^ok\s*=\s*true$/i.test(
      line,
    )
  )
    return true;
  if (
    /^list_files\s*(?:證實|確認|核對|已核對|verified|confirmed)\s*(?:檔名[、和與及]?大小一致|(?:file)?name and size)$/i.test(
      line,
    )
  )
    return true;
  if (!/\bhttps?\s+put\b/i.test(line)) return false;
  // Only fold a transport description made of known metadata and qualifiers.
  const rest = line.replace(
    /(?:https?\s+put|content-length|user-agent|headers?|micecrew\/[\d.]+|\d+|with|all|original|file|no redirects?|已以|使用|完整|授權|含|指定|直接|原檔|不跟隨轉址|[\s,，、()（）:：=-])/gi,
    "",
  );
  return !rest;
}

// Take an exact prefix. Count full-width text and pasted line breaks so both
// languages get a similar amount of space without splitting emoji.
function requestPreview(text) {
  if (!Intl.Segmenter || (text.length < 110 && text.split("\n").length <= 4))
    return "";
  const segments = new Intl.Segmenter(locale(), { granularity: "grapheme" });
  let width = 0,
    cut = 0,
    stop = 0;
  for (const { index, segment } of segments.segment(text)) {
    if (width >= 132 && !cut) cut = index;
    if (
      !cut &&
      (/[。！？\n]/.test(segment) ||
        (/[.!?]/.test(segment) && /\s/.test(text[index + 1])))
    )
      stop = index + segment.length;
    width += segment === "\n" ? 72 : /[^\x00-\x7f]/.test(segment) ? 2 : 1;
    if (width > 210 && cut) {
      const end = stop >= 18 ? stop : cut;
      const prefix = text.slice(0, end).trimEnd();
      return /[。！？.!?]$/.test(prefix) ? prefix : prefix + "…";
    }
  }
  return "";
}

let disclosureId = 0;
function disclosure(target, onChange, open = false) {
  const control = btn(
    "",
    () => setOpen(control.getAttribute("aria-expanded") !== "true"),
    "disclosure",
  );
  target.id = "disclosure-" + ++disclosureId;
  control.setAttribute("aria-controls", target.id);
  function setOpen(value) {
    control.setAttribute("aria-expanded", String(value));
    onChange(value, control);
  }
  control.append(icon("down"));
  setOpen(open);
  return control;
}
function conversationLine(
  text,
  author,
  stampAt,
  owner,
  glyph,
  { botEvent, files, expanded, scheduled } = {},
) {
  const line = el("article", "", owner ? "turn mine" : "turn");
  const label = el("div", "", "turn-meta");
  if (glyph) label.append(glyph);
  label.append(el("b", author));
  if (stampAt) label.append(stamp(stampAt));
  const words = el("p", text);
  words.dir = "auto";
  const report = botEvent && reportLine(text, stampAt);
  const preview =
    scheduled || report
      ? ""
      : owner
        ? requestPreview(text)
        : botEvent?.status === "done"
          ? fileReportPreview(text, files)
          : "";
  const tools = el("div", "", "turn-tools");
  let reveal;
  if (preview) {
    const key = JSON.stringify([owner, stampAt, text]);
    line.turnKey = key;
    const caption = el("span");
    reveal = disclosure(
      words,
      (open) => {
        caption.textContent = tr(
          open
            ? "closePreview"
            : owner
              ? "showFullMessage"
              : "technicalDetails",
        );
        words.textContent = open ? text : preview;
        line.classList.toggle("expanded", open);
      },
      expanded?.has(key),
    );
    reveal.prepend(caption);
    tools.append(reveal);
  }
  const copy = square(
    "copy",
    tr(preview ? "copyOriginal" : "copyText"),
    async () => {
      try {
        await navigator.clipboard.writeText(text);
        error(tr("copiedText"));
      } catch {
        if (reveal && !line.classList.contains("expanded")) reveal.click();
        const range = document.createRange();
        range.selectNodeContents(words);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        error(tr("manualCopy"));
      }
    },
  );
  tools.append(copy);
  line.append(label, words, tools);
  if (report) {
    words.textContent = displayedReport(text, report);
    const details = el("details", "", "request-details");
    details.append(el("summary", tr("schedReportRaw")), el("div", text));
    tools.before(details);
  }
  return line;
}
// A notification isn't a pickup. A claim has no report yet, and a follow-up
// keeps the previous report in t.note until the assistant responds again.
function replyStatusLabel(t) {
  if (
    t.personal ||
    t.ext ||
    t.schedule_id ||
    reconnecting ||
    t.delivery === "failed" ||
    !authorized(t.agent)
  )
    return "";
  if (t.status === "queued")
    return tr(t.delivery === "sent" ? "notifiedPickup" : "waitingPickup");
  if (t.status === "working" && (t.who === "owner" || !t.note))
    return tr("waitingReply");
  return "";
}
function renderReplyStatus(t, label) {
  const row = $("replyStatus");
  if (!label) return row.replaceChildren();
  // Keep the animation and live region stable across unrelated refreshes.
  if ($("transcript").dataset.task === taskKey(t) && row.textContent === label)
    return;
  const dots = el("span", "", "reply-dots");
  dots.setAttribute("aria-hidden", "true");
  dots.append(el("span"), el("span"), el("span"));
  row.replaceChildren(avatar(t.agent), dots, el("span", label));
}
function buildTranscript(t) {
  const feed = $("transcript");
  const events = model.history
    .filter((h) => h.task === t.id && !!h.personal === !!t.personal)
    .reverse();
  // Old events may have rolled out of the snapshot. Always show the request
  // once. Do not invent a timestamp or attribute tracked work to the owner.
  const start = events.find((h) =>
    t.personal
      ? h.kind === "create"
      : h.who === "owner" && h.status === "queued" && !h.queued_reply,
  );
  const expanded = new Set();
  if (feed.dataset.task === taskKey(t)) {
    for (const line of feed.querySelectorAll(".turn.expanded"))
      expanded.add(line.turnKey);
  }
  const files = taskFiles(t);
  const scheduled = splitScheduledText(t);
  const request = messageBody(t.title, t.detail);
  const first = conversationLine(
    request,
    t.ext ? tr("external") : tr("owner"),
    start?.stamp,
    !t.ext,
    t.ext ? icon("document") : null,
    { expanded, scheduled },
  );
  if (scheduled) {
    first.querySelector("p").textContent = scheduled.includesTitle
      ? scheduled.body
      : messageBody(t.title, scheduled.body);
    const details = el("details", "", "request-details");
    details.open =
      !!feed.querySelector(".mine .request-details[open]") &&
      feed.dataset.task === taskKey(t);
    details.append(
      el("summary", tr("schedExpand") + " · " + scheduleOf(t).request.summary),
      el("div", scheduled.template),
    );
    first.lastChild.before(details);
  }
  const parts = [first];
  let lastNote = "";
  for (const h of events) {
    if (!t.personal && h === start) continue;
    if (t.personal) {
      const label = [tr("localEntry"), eventName(h), status[h.status]].join(
        " · ",
      );
      if (h.note)
        parts.push(
          conversationLine(h.note, label, h.stamp, false, icon("local")),
        );
      else if (h !== start)
        parts.push(el("div", label + " · " + time(h.stamp), "turn-event"));
    } else if (
      h.status === "cancelled" ||
      (h.status === "working" &&
        messages.acknowledged.includes(h.note) &&
        h.who !== "owner")
    ) {
      parts.push(el("div", eventNote(h) + " · " + time(h.stamp), "turn-event"));
    } else if (h.note) {
      const mine = h.who === "owner";
      parts.push(
        conversationLine(
          eventNote(h),
          mine ? tr("owner") : model.agents[h.who] || model.agents[t.agent],
          h.stamp,
          mine,
          mine ? null : avatar(t.agent),
          { botEvent: h.who === t.agent ? h : null, files, expanded },
        ),
      );
    }
    if (h.note) lastNote = h.note;
  }
  const ownerReply =
    !t.personal && t.who === "owner" && t.status === "working" && t.answer;
  if (ownerReply && t.answer !== lastNote)
    parts.push(
      conversationLine(t.answer, tr("owner"), t.updated, true, null, {
        expanded,
      }),
    );
  else if (
    !ownerReply &&
    t.note &&
    t.status !== "cancelled" &&
    !events.some((h) => h.note === t.note && (t.personal || h.who !== "owner"))
  ) {
    parts.push(
      conversationLine(
        t.note,
        t.personal ? tr("localEntry") : model.agents[t.agent],
        t.updated,
        false,
        t.personal ? icon("local") : avatar(t.agent),
        {
          botEvent: !t.personal && t.who === t.agent ? t : null,
          files,
          expanded,
        },
      ),
    );
  }
  const sending = sendingTo(t);
  const waiting = sending ? "" : replyStatusLabel(t);
  renderReplyStatus(t, waiting);
  if (sending) {
    // A refresh may already include the first queued line while its POST is
    // completing. It must never appear twice.
    const seen = includesFirstReply(t, sending);
    for (const message of sending.messages.slice(seen ? 1 : 0)) {
      const row = conversationLine(message, tr("owner"), 0, true, null, {
        expanded,
      });
      row.querySelector(".turn-meta").append(el("time", tr("sendingReply")));
      parts.push(row);
    }
  } else if (
    !waiting &&
    !t.personal &&
    !closed(t) &&
    !t.ext &&
    (t.status === "queued" ||
      t.delivery === "failed" ||
      (!ownerReply && !t.note && !events.some((h) => h.who !== "owner")))
  )
    parts.push(
      el(
        "div",
        t.delivery === "failed"
          ? tr("notificationFailed")
          : t.status === "working"
            ? tr("pendingReport")
            : delivery(t),
        "turn-event",
      ),
    );
  feed.dataset.task = taskKey(t);
  feed.replaceChildren(...parts);
}
// Keep replies on the same task. A follow-up is a deliberate transition only
// for a paired, direct assignment, never a tracked task or scheduled run.
const directConversation = (t) =>
  !!t &&
  !t.personal &&
  !t.ext &&
  !t.schedule_id &&
  t.status !== "cancelled" &&
  !!model?.supportsFollowUp &&
  authorized(t.agent);
const sendingTo = (t) =>
  t && outgoingReplies?.key === taskKey(t) && outgoingReplies.agent === t.agent
    ? outgoingReplies
    : null;
// A claim is the only agent transition with an empty note. It adds one
// version without changing the owner's instructions or introducing a report.
const justClaimed = (t) =>
  directConversation(t) &&
  t.status === "working" &&
  t.who === t.agent &&
  !t.note;
const includesFirstReply = (t, queue) =>
  sendingTo(t) === queue &&
  t.answer === queue.messages[0] &&
  ((t.version === queue.version + 1 && t.who === "owner") ||
    (t.version === queue.version + 2 && justClaimed(t)));
const followUp = (t) =>
  directConversation(t) &&
  ((["working", "done"].includes(t.status) && t.who === t.agent) ||
    (model.supportsConsecutiveReplies &&
      ["queued", "working"].includes(t.status) &&
      t.who === "owner"));
const canReplyTo = (t) =>
  !!t &&
  !preview &&
  !isArchived(t.agent) &&
  (t.personal ? !closed(t) : (!t.ext && needs(t)) || followUp(t));
function renderThread() {
  const t = activeTask();
  const actions = $("turnActions"),
    reply = $("quickReply"),
    sendButton = $("sendReply");
  actions.replaceChildren();
  $("backThread").title = tr("back");
  $("taskMore").title = tr("taskInfo");
  $("taskMore").hidden = !t;
  const memory = $("memoryHint");
  memory.hidden = !directConversation(t);
  memory.title = tr("memoryHelp");
  if (memory.hidden) reply.removeAttribute("aria-describedby");
  else reply.setAttribute("aria-describedby", "memoryHint");
  renderScheduleThread(t);
  $("replyBox").hidden = !canReplyTo(t);
  if ($("replyBox").hidden) {
    reply.value = "";
    reply.placeholder = "";
    reply.removeAttribute("aria-label");
  }
  if (!t) {
    $("headline").textContent = tr("recents");
    $("transcript").replaceChildren(el("p", tr("noLongerListed")));
    $("replyStatus").replaceChildren();
    $("threadFiles").replaceChildren();
    return;
  }
  const title = el("span", t.title, "cut");
  title.title = t.title;
  const heading = markedAvatar(t.agent);
  heading.title = model.agents[t.agent];
  $("headline").replaceChildren(heading, title, tag(t));
  if (t.personal || t.ext)
    $("headline").append(el("small", source(t), "thread-source"));
  const old = $("transcript");
  const following =
    old.childElementCount &&
    window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 30;
  buildTranscript(t);
  renderThreadFiles();
  const draft = replyDrafts.get(threadKey);
  if (canReplyTo(t)) {
    const continuing = followUp(t);
    const placeholder = t.personal
      ? tr(needs(t) ? "decisionHint" : "newNoteHint")
      : tr(continuing ? "followUp" : "quickReply", {
          name: model.agents[t.agent],
        });
    reply.placeholder = placeholder;
    reply.setAttribute("aria-label", placeholder);
    if (reply.value !== (draft?.value || "")) reply.value = draft?.value || "";
    autosize(reply);
    sendButton.title = tr(
      t.personal
        ? needs(t)
          ? "resume"
          : t.status === "draft"
            ? "startProgress"
            : "saveProgress"
        : "sendReply",
    );
    sendButton.setAttribute("aria-label", sendButton.title);
    const sending = sendingTo(t);
    if (
      draft &&
      ((draft.version + 1 === t.version && justClaimed(t)) ||
        (sending &&
          draft.version === sending.version &&
          includesFirstReply(t, sending)))
    )
      draft.version = t.version;
    const changed = draft && draft.version !== t.version;
    sendButton.disabled =
      (quickSending && !sending) ||
      !!changed ||
      !reply.value.trim() ||
      reply.value.length > 2000;
    if (changed)
      actions.append(
        el("span", tr("unsentVersion")),
        btn(
          tr("confirmLatest"),
          () => {
            draft.version = t.version;
            renderThread();
            reply.focus();
          },
          "link",
        ),
      );
    else
      actions.append(
        el(
          "span",
          reply.value.length > 2000
            ? tr("limitText", { n: 2000 })
            : t.personal
              ? tr("notAssigned")
              : tr(
                  continuing && t.status === "done"
                    ? "followUpKey"
                    : "replyKey",
                ),
        ),
      );
  } else if (preview) actions.append(el("span", tr("demoHint")));
  else if (
    t.schedule_id &&
    closed(t) &&
    plans().some((p) => p.id === t.schedule_id && p.agent === t.agent) &&
    !draft?.value
  ) {
    const runs = btn(
      tr("runHistoryLink"),
      () => viewRuns(t.schedule_id),
      "link run-history-link",
    );
    runs.append(icon("arrow"));
    actions.append(el("span", tr("runContext")), runs);
  } else if (t.ext) actions.append(el("span", tr("trackedHint")));
  else if (draft?.value) {
    const copy = el("textarea");
    copy.readOnly = true;
    copy.value = draft.value;
    copy.setAttribute("aria-label", tr("answer"));
    actions.append(
      el("span", tr("taskEnded")),
      copy,
      btn(tr("dropReply"), () => {
        replyDrafts.delete(threadKey);
        renderThread();
      }),
    );
  }
  if (!preview && t.personal && !isArchived(t.agent)) {
    actions.append(
      btn(
        tr(t.status === "done" ? "reopen" : "markDone"),
        () => changeStage(t, t.status === "done" ? "draft" : "done"),
        "link",
      ),
    );
    if (!closed(t) && cloudTarget(t.agent))
      actions.append(
        btn(
          tr("assignTo", { name: model.agents[t.agent] }),
          () => publishDialog(t),
          "link",
        ),
      );
  }
  if (following)
    requestAnimationFrame(() => {
      if (page === "thread" && !query())
        window.scrollTo(0, document.documentElement.scrollHeight);
    });
}
$("quickReply").oninput = () => {
  const t = activeTask(),
    reply = $("quickReply");
  if (!canReplyTo(t)) return;
  const prior = replyDrafts.get(threadKey);
  if (reply.value)
    replyDrafts.set(threadKey, {
      value: reply.value,
      version: prior?.version ?? t.version,
    });
  else replyDrafts.delete(threadKey);
  autosize(reply);
  if (
    (prior?.version !== undefined && prior.version !== t.version) ||
    reply.value.length > 2000 !== prior?.value.length > 2000
  )
    renderThread();
  else
    $("sendReply").disabled = reply.value.length > 2000 || !reply.value.trim();
};

// Only one versioned POST runs at a time. Accept more turns during that POST
// and its refresh without letting them spill into a different task/session.
async function queueReply(t, value) {
  const field = $("quickReply");
  const existing = sendingTo(t);
  const queue = existing || {
    key: taskKey(t),
    agent: t.agent,
    version: t.version,
    messages: [],
    session: fileSession,
  };
  outgoingReplies = queue;
  queue.messages.push(value);
  replyDrafts.delete(queue.key);
  if (!existing) lockChat(true);
  field.readOnly = false;
  field.value = "";
  renderThread();
  field.focus({ preventScroll: true });
  window.scrollTo(0, document.documentElement.scrollHeight);
  if (existing) return;
  const sameSession = () =>
    outgoingReplies === queue && queue.session === fileSession;
  try {
    while (sameSession() && queue.messages.length) {
      const current = activeTask();
      if (
        sendingTo(current) !== queue ||
        !directConversation(current) ||
        !canReplyTo(current) ||
        current.version !== queue.version
      )
        break;
      const answer = queue.messages[0];
      const result = await send(
        {
          op: "reply",
          id: current.id,
          version: queue.version,
          answer,
          ...(followUp(current)
            ? { follow_up: true, agent: current.agent }
            : {}),
        },
        false,
        null,
        true,
      );
      if (!sameSession()) return;
      if (!result?.ok) await refresh(true, true);
      if (!sameSession()) return;
      const remote = activeTask();
      const recorded = includesFirstReply(remote, queue);
      if (!result?.ok && !recorded) {
        // Retry only if the claim won the version race. The old request
        // cannot have committed in this case, even if its response was lost.
        if (
          current.status === "queued" &&
          sendingTo(remote) === queue &&
          justClaimed(remote) &&
          remote.version === queue.version + 1 &&
          remote.answer === current.answer
        ) {
          queue.version = remote.version;
          continue;
        }
        break;
      }
      queue.messages.shift();
      const draft = replyDrafts.get(queue.key);
      const next = recorded ? remote.version : queue.version + 1;
      if (draft?.version === queue.version) draft.version = next;
      queue.version = next;
    }
  } finally {
    if (sameSession()) {
      if (queue.messages.length) {
        const draft = replyDrafts.get(queue.key);
        replyDrafts.set(queue.key, {
          value: [...queue.messages, draft?.value].filter(Boolean).join("\n"),
          version: queue.version,
        });
        error(tr("checkUnsent"));
      }
      outgoingReplies = null;
      lockChat(false);
      if (page === "thread" && !query()) renderThread();
    }
  }
}
$("sendReply").onclick = async () => {
  const t = activeTask(),
    key = threadKey,
    reply = $("quickReply");
  const value = reply.value.trim(),
    draft = replyDrafts.get(key);
  if (
    (busy && !sendingTo(t)) ||
    dlg.open ||
    !canReplyTo(t) ||
    page !== "thread" ||
    query() ||
    !value ||
    reply.value.length > 2000
  )
    return;
  if (!draft || draft.version !== t.version) return error(tr("unsentVersion"));
  if (directConversation(t) && model.supportsConsecutiveReplies)
    return queueReply(t, value);
  if (t.personal && t.status === "working" && t.note === value)
    return error(tr("noChange"));
  const generation = fileSession;
  lockChat(true);
  try {
    const result = await (t.personal
      ? changeStage(t, "working", value)
      : send({
          op: "reply",
          id: t.id,
          version: t.version,
          answer: value,
          ...(followUp(t) ? { follow_up: true, agent: t.agent } : {}),
        }));
    if (result?.ok && generation === fileSession) {
      replyDrafts.delete(key);
      if (page === "thread" && key === threadKey) {
        renderThread();
        window.scrollTo(0, document.documentElement.scrollHeight);
      }
    }
  } finally {
    lockChat(false);
    if (page === "thread" && !query()) renderThread();
  }
};

// No poll, wakeup, tracked ID or wording in a task title can establish a
// schedule. Keep the three sources independent for display and filtering.
let draftSchedule = null,
  scheduleFilter = "all",
  scheduleMarks = new Map(),
  markRevision = 0;
const markStore = window.webkit?.messageHandlers?.scheduleMarks;
const systemZone =
  new Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const markKey = (t, m = model) =>
  JSON.stringify(
    t.personal ? ["local", t.id] : ["cloud", m.origin, t.agent, t.id],
  );
function validZone(zone) {
  if (typeof zone !== "string" || zone.length > 80 || !/^[\w+\-/]+$/.test(zone))
    return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
function validSummary(s) {
  return (
    typeof s === "string" &&
    !!s.trim() &&
    s.length <= 100 &&
    !/[|｜\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s)
  );
}
function scheduleSummary(p, locale = language) {
  const label = (key, values) => tr(key, values, locale);
  if (!p) return "";
  if (p.freq === "custom") return p.spec;
  if (p.freq === "interval")
    return p.interval === 60
      ? label("everyHour")
      : p.interval < 60
        ? label("everyMinutes", { n: p.interval })
        : label("everyHours", { n: p.interval / 60 });
  let day;
  if (p.freq === "weekly")
    day = label("eachWeekday", {
      day: locale.startsWith("zh")
        ? "一二三四五六日"[p.day - 1]
        : new Date(Date.UTC(2024, 0, p.day)).toLocaleDateString(
            locales[locale],
            {
              weekday: "long",
              timeZone: "UTC",
            },
          ),
    });
  else if (p.freq === "monthly") day = label("eachDay", { n: p.day });
  else day = label(p.freq === "daily" ? "schedDaily" : "schedWeekdays");
  return day + " " + p.clock;
}
const scheduleIntervals = [15, 30, 60, 120, 180, 240, 360, 480, 720];
function validPlan(p) {
  if (!p || !validZone(p.zone)) return false;
  if (p.freq === "custom") return validSummary(p.spec);
  if (p.freq === "interval") return scheduleIntervals.includes(p.interval);
  if (
    typeof p.clock !== "string" ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(p.clock)
  )
    return false;
  return (
    ["daily", "weekdays"].includes(p.freq) ||
    ((p.freq === "weekly" || p.freq === "monthly") &&
      Number.isInteger(p.day) &&
      p.day >= 1 &&
      p.day <= (p.freq === "weekly" ? 7 : 31))
  );
}
async function readMarks(m) {
  const revision = markRevision;
  const results = new Map();
  const keys = m.tasks.map((t) => markKey(t, m));
  try {
    const values = markStore
      ? await markStore.postMessage({ action: "read", keys })
      : Object.fromEntries(
          keys.map((k) => [k, sessionStorage.getItem("schedule:" + k)]),
        );
    for (const k of keys) {
      if (!values[k]) continue;
      try {
        const p = JSON.parse(values[k]);
        if (validPlan(p)) results.set(k, p);
      } catch {
        /* Isolate malformed entries in an older notes file. */
      }
    }
  } catch {
    error(tr("scheduleLoadFailed"));
  }
  if (revision !== markRevision) return readMarks(m);
  return results;
}
async function writeMark(t, plan) {
  const generation = fileSession,
    key = markKey(t);
  if (
    preview ||
    busy ||
    !model.tasks.some((x) => markKey(x) === key) ||
    (plan && !validPlan(plan))
  )
    return;
  const value = plan ? JSON.stringify(plan) : "";
  const editor = content.firstChild;
  editor.inert = true;
  try {
    if (markStore) await markStore.postMessage({ action: "write", key, value });
    else if (value) sessionStorage.setItem("schedule:" + key, value);
    else sessionStorage.removeItem("schedule:" + key);
    if (generation !== fileSession || preview || !model) return;
    markRevision++;
    if (plan) scheduleMarks.set(key, plan);
    else scheduleMarks.delete(key);
    if (content.firstChild === editor) dlg.close();
    render();
    error(tr(plan ? "schedAdded" : "schedRemoved"));
  } catch {
    if (generation === fileSession) error(tr("scheduleSaveFailed"));
  } finally {
    editor.inert = false;
  }
}
// Keep the title independent from the schedule. The composer preview, full
// editor, local save and cloud send all use the same plain-text payload.
// This is sent once to the paired assistant. Only the per-run section belongs
// in its recurring instructions. Keep the MCP tool names independent of locale.
const nativeSetup = [
  "Schedule this task in the original app and sync via MiceCrew MCP. Setup only. Check native schedules and my_schedules. Reuse an exact match or create one schedule. If ambiguous, stop and ask.",
  "Verify it is active. For a new link call register_schedule with its stable native ID as external_id, title, task summary as instruction, next run as anchor (ISO 8601 with offset, whole minute) and interval_minutes. Verify schedule_id and timing.",
  "Save only the task and per-run rule with that schedule_id in the native schedule. Preserve timing and notifications.",
].join("\n");
const nativeRun = (files) => [
  "On each real run, call my_schedules. For this schedule_id, use its matching current_slot unchanged as scheduled_for in begin_schedule_run. Never invent a slot or repeat finished or cancelled work.",
  "Use this run's task_id and latest version with report for progress, blockers or done. Summarize even empty results. " +
    (files ? "For requested files, use request_upload and verify with list_files before done."
      : "This workspace is text-only. Report results as text."),
].join("\n");
function scheduleTemplate(summary, zone, i, sync = false, files = false) {
  const rule = summary + " | " + zone;
  const marker = messages.schedReqLine[i] + " | " + rule;
  const report = "Schedule report | active | " + rule;
  if (sync)
    return {
      head: nativeSetup + "\n" + marker + "\nTask",
      tail: [
        "Per-run rule",
        nativeRun(files),
        "",
        "Setup only. Report any limitations. Only after verifying activation, registration and the saved rule, end the setup report with",
        report,
      ].join("\n"),
    };
  return {
    head: messages.schedPrompt[i] + "\n" + marker,
    tail: messages.schedConfirm[i] + "\n" + report,
    legacy: [marker, messages.schedInstruction[i], report].join("\n"),
  };
}
function withSchedule(parts, plan = draftSchedule) {
  if (!plan) return parts;
  // Keep the generated envelope stable across UI languages. Custom text is user data.
  const { head, tail } = scheduleTemplate(
    scheduleSummary(plan, "en"),
    plan.zone,
    1,
  );
  return {
    ...parts,
    detail: [head, parts.detail, tail].filter(Boolean).join("\n\n"),
  };
}

// Collapse only an exact generated template. Never hide changes from the full
// editor, and keep recognizing the original v0.10 suffix after an upgrade.
function splitScheduledText(t) {
  const requested = scheduleOf(t)?.request;
  if (!requested || t.ext) return null;
  const detail = t.detail;
  // Recognize the original template even after optional storage changes.
  for (const [i, sync, files] of [
    [1, true, true],
    [1, true, false],
    [0, false],
    [1, false],
  ]) {
    const { head, tail, legacy } = scheduleTemplate(
      requested.summary,
      requested.zone,
      i,
      sync,
      files,
    );
    if (detail.startsWith(head + "\n\n") && detail.endsWith("\n\n" + tail)) {
      const body = detail.slice(head.length, -tail.length).trim();
      return {
        body,
        includesTitle: sync && body.startsWith(t.title + "\n"),
        template: [head, tail].join("\n\n"),
      };
    }
    if (legacy && (detail === legacy || detail.endsWith("\n\n" + legacy))) {
      return {
        body: detail.slice(0, -legacy.length).trimEnd(),
        template: legacy,
      };
    }
  }
  return null;
}
function messageBody(title, detail) {
  if (!detail || detail === title) return title;
  return title.endsWith("…") && detail.startsWith(title.slice(0, -1))
    ? detail
    : title + "\n" + detail;
}
const reportedStates = {
  active: "schedActive",
  paused: "schedPaused",
  stopped: "schedStopped",
  failed: "schedFailed",
};
function parseNext(n) {
  if (Number.isSafeInteger(n) && n >= 1000000000000 && n < 8640000000000000)
    return n;
  if (
    typeof n !== "string" ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)$/.test(n)
  )
    return null;
  const [year, month, day] = n.slice(0, 10).split("-").map(Number);
  if (
    month < 1 ||
    month > 12 ||
    !day ||
    day > new Date(Date.UTC(year, month, 0)).getUTCDate() ||
    Number(n.slice(11, 13)) >= 24
  )
    return null;
  const stamp = Date.parse(n);
  return Number.isFinite(stamp) ? stamp : null;
}
function parseReported(r, when) {
  if (
    !r ||
    typeof r.state !== "string" ||
    !Object.hasOwn(reportedStates, r.state) ||
    !validSummary(r.summary) ||
    !validZone(r.timezone)
  )
    return null;
  return {
    kind: "reported",
    summary: r.summary,
    zone: r.timezone,
    state: r.state,
    next: r.state === "active" ? parseNext(r.next_run_at) : null,
    stamp: parseNext(r.reported_at) || when,
  };
}
function reportLine(note, stamp) {
  if (
    typeof note !== "string" ||
    /^(?:Schedule request|排程要求|定时请求)\s*[|｜]/m.test(note)
  )
    return null;
  const cols = note
    .trim()
    .split("\n")
    .at(-1)
    .split(/[|｜]/u)
    .map((s) => s.trim());
  if (
    cols.length < 4 ||
    cols.length > 5 ||
    !["Schedule report", "排程回報", "排程回报", "定时汇报"].includes(cols[0])
  )
    return null;
  const state =
    new Map([
      ["已啟用", "active"],
      ["已启用", "active"],
      ["已暫停", "paused"],
      ["已暂停", "paused"],
      ["已停止", "stopped"],
      ["設定失敗", "failed"],
      ["设置失败", "failed"],
    ]).get(cols[1]) || cols[1];
  return parseReported(
    { state, summary: cols[2], timezone: cols[3], next_run_at: cols[4] },
    stamp,
  );
}
function scheduleRequest(t) {
  const lines = (t.detail || "").split("\n");
  for (const line of lines) {
    const cols = line.split(/[|｜]/u).map((s) => s.trim());
    if (
      cols.length === 3 &&
      messages.schedReqLine.includes(cols[0]) &&
      validSummary(cols[1]) &&
      validZone(cols[2])
    )
      return {
        kind: "requested",
        summary: cols[1],
        zone: cols[2],
        state: t.personal
          ? "schedDraft"
          : closed(t)
            ? "schedUnconfirmed"
            : "schedRequested",
      };
  }
  return null;
}
let scheduleIndex = new Map();
function indexSchedules() {
  scheduleIndex.clear();
  const reports = new Map();
  const owners = new Map(
    model.tasks.filter((t) => !t.personal).map((t) => [t.id, t.agent]),
  );
  // The snapshot history is newest first. An owner's reply can never serve
  // as a bot report, even if it quotes a complete reporting line.
  for (const h of model.history) {
    if (
      h.personal ||
      !h.who ||
      h.who === "owner" ||
      owners.get(h.task) !== h.who ||
      reports.has(h.task)
    )
      continue;
    const r = reportLine(h.note, h.stamp);
    if (r) reports.set(h.task, r);
  }
  for (const t of model.tasks) {
    const personal = !!t.personal;
    const request = scheduleRequest(t);
    const mark = preview ? null : scheduleMarks.get(markKey(t));
    const local = mark
      ? { kind: "local", summary: scheduleSummary(mark), zone: mark.zone }
      : null;
    const h = reports.get(t.id);
    const reported = personal
      ? null
      : parseReported(t.schedule, null) ||
        (t.who === t.agent && reportLine(t.note, t.updated)) ||
        h;
    const main = reported || request || local;
    if (main)
      scheduleIndex.set(taskKey(t), { ...main, local, request, reported });
  }
}
const scheduleOf = (t) => scheduleIndex.get(taskKey(t));
function scheduleStatus(record) {
  if (record.kind === "local")
    return tr(markStore ? "schedLocal" : "schedSession");
  if (record.kind === "requested") return tr(record.state);
  return tr("schedReported") + " · " + tr(reportedStates[record.state]);
}
function scheduleCaption(s) {
  return [s.summary, s.zone, scheduleStatus(s)].join(" · ");
}
function scheduleWords(t) {
  const s = scheduleOf(t);
  return s
    ? [
        tr("schedule"),
        scheduleCaption(s),
        s.local?.summary,
        s.request?.summary,
      ].join(" ")
    : "";
}
function scheduleIcon(t) {
  const info = scheduleOf(t);
  const holder = el("span", "", "plan-icon");
  holder.title = scheduleCaption(info);
  holder.setAttribute("aria-label", tr("schedule") + " · " + holder.title);
  holder.setAttribute("role", "img");
  holder.append(icon("calendar"));
  return holder;
}
function nextLabel(s) {
  if (!s.next) return "—";
  if (s.next <= Date.now()) return tr("schedOld");
  return new Intl.DateTimeFormat(locale(), {
    timeZone: s.zone,
    year:
      new Date(s.next).getFullYear() !== new Date().getFullYear()
        ? "numeric"
        : undefined,
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(s.next);
}
function scheduleBadge(s) {
  return el(
    "span",
    scheduleStatus(s),
    "plan-state " + s.kind + " " + (s.state || ""),
  );
}
function renderScheduleThread(t) {
  const group = $("threadPlan");
  group.replaceChildren();
  if (!t) return;
  const cycle = plans().find((s) => s.id === t.schedule_id);
  if (cycle) {
    const open = btn(
      "",
      () => {
        go("schedules");
        selectPlan(cycle.id);
      },
      "thread-plan",
    );
    open.append(
      icon("calendar"),
      el("span", tr("planRunAt", { time: planTime(t.scheduled_for) }), "cut"),
      planState(cycle),
    );
    setLabel(
      open,
      [
        cycle.title,
        open.children[1].textContent,
        open.lastChild.textContent,
      ].join(" · "),
    );
    group.append(open);
    return;
  }
  const record = scheduleOf(t);
  if (!record && preview) return;
  const text = record ? record.summary : tr("markSchedule");
  const button = btn("", () => editSchedule(t), "thread-plan");
  button.append(icon("calendar"), el("span", text, "cut"));
  if (record) {
    button.title = scheduleCaption(record);
    button.append(scheduleBadge(record));
  } else button.title = tr("schedNoGuess");
  button.disabled = preview;
  button.setAttribute("aria-label", record ? scheduleCaption(record) : text);
  group.append(button);
}
let showScheduleHelp = false;
function renderScheduleMarks() {
  const region = $("schedulePage"),
    q = query();
  $("query").placeholder = tr("scheduleSearch");
  $("query").setAttribute("aria-label", tr("scheduleSearch"));
  $("headline").textContent = tr("schedules");
  const all = model.tasks.filter((t) => scheduleOf(t));
  const ids = [...new Set(all.map((t) => t.agent))];
  if (person && !ids.includes(person)) person = "";
  const match = all.filter(
    (t) =>
      (!person || t.agent === person) &&
      matches(q, t.title, keywords(t.agent), scheduleWords(t), t.note),
  );
  const visible = match.filter(
    (t) =>
      scheduleFilter === "all" ||
      !!scheduleOf(t)[
        scheduleFilter === "requested" ? "request" : scheduleFilter
      ],
  );
  visible.sort((a, b) => {
    const upcoming = (t) => {
      const n = scheduleOf(t).next;
      return n > Date.now() ? n : Infinity;
    };
    return upcoming(a) - upcoming(b) || recent(a, b);
  });
  region.replaceChildren();
  const toolbar = box();
  toolbar.classList.add("plans-toolbar");
  const source = selectFilter(
    tr("scheduleMode"),
    [
      ["all", tr("schedAll")],
      ["reported", tr("schedReported")],
      ["requested", tr("schedPlan")],
      ["local", tr(markStore ? "schedLocal" : "schedSession")],
    ],
    scheduleFilter,
    (v) => {
      scheduleFilter = v;
      renderSchedules();
    },
  );
  const computers = selectFilter(
    tr("byAgent"),
    [["", tr("allAgents")], ...ids.map((id) => [id, model.agents[id]])],
    person,
    (id) => {
      person = id;
      renderSchedules();
    },
  );
  const filters = el("div", "", "buttons");
  if (all.length) filters.append(source);
  if (ids.length > 1) filters.append(computers);
  const help = el("details", "", "schedule-help");
  help.open = showScheduleHelp;
  help.ontoggle = () => {
    if (help.isConnected) showScheduleHelp = help.open;
  };
  const example = el("code", scheduleReportExample);
  help.append(
    el("summary", tr("scheduleInfo")),
    el("p", tr("scheduleExplain")),
    el("p", tr("schedExample")),
    el("b", tr("schedReportExample")),
    example,
  );
  const mark = btn(tr("markTask"), chooseTaskToMark);
  mark.prepend(icon("plus"));
  const action = btn(
    tr(hasDraft() ? "schedActionDraft" : "schedNew"),
    () => {
      openWriter();
      if (page === "write") editSchedule();
    },
    "primary",
  );
  action.prepend(icon("calendar"));
  const buttons = el("div", "", "buttons");
  if (!preview) {
    if (model.tasks.length) buttons.append(mark);
    buttons.append(action);
  }
  toolbar.append(filters, buttons);
  region.append(toolbar);
  if (!visible.length) {
    const empty = el("div", "", "plans-empty");
    empty.append(
      icon("calendar"),
      el("h3", tr(all.length ? "scheduleNone" : "scheduleEmpty")),
      el("p", tr(all.length ? "scheduleScope" : "scheduleStart")),
    );
    if (all.length)
      empty.append(
        btn(
          tr("clearFilters"),
          () => {
            person = "";
            scheduleFilter = "all";
            clearSearch();
          },
          "link",
        ),
      );
    region.append(empty);
  } else {
    const list = el("div", "", "plans-list");
    const heads = el("div", "", "plan-row plan-head");
    heads.append(
      ...["schedTask", "schedule", "scheduleState", "schedNext"].map((k) =>
        el("span", tr(k)),
      ),
    );
    list.append(heads);
    for (const t of visible) {
      const s = scheduleOf(t);
      const row = el("div", "", "plan-row");
      const title = btn("", () => openThread(t), "plan-link");
      title.dataset.task = t.id;
      const text = el("span");
      const meta = el("span", "", "plan-task-meta");
      const taskState = el("small", status[t.status]);
      taskState.title = tr("schedAddedTask");
      meta.append(computerLabel(t.agent, "small"), taskState);
      text.append(el("b", t.title, "cut"), meta);
      title.append(avatar(t.agent), text);
      title.title =
        t.title +
        " · " +
        model.agents[t.agent] +
        " · " +
        tr("schedAddedTask") +
        " · " +
        status[t.status];
      const info = el("span", "", "plan-rule");
      info.append(el("b", s.summary), el("small", s.zone));
      const state = el("span", "", "plan-source");
      state.append(scheduleBadge(s));
      if (s.stamp)
        state.append(
          el("small", tr("schedReportedAt", { time: time(s.stamp) })),
        );
      if (s.local && s.kind !== "local")
        state.append(
          el(
            "small",
            tr(markStore ? "schedLocal" : "schedSession") +
              " · " +
              s.local.summary +
              (s.zone !== s.local.zone ? " · " + s.local.zone : ""),
          ),
        );
      const next = el("span", nextLabel(s), "next-run");
      next.dataset.nextLabel = tr("schedNext");
      next.title = s.next
        ? new Date(s.next).toLocaleString(locale(), { timeZone: s.zone }) +
          " · " +
          s.zone
        : tr("schedNoNext");
      if (s.next) next.dataset.next = String(s.next);
      const edit = square(
        "more",
        tr(s.local ? (markStore ? "editMark" : "schedEditTab") : "schedShow"),
        () => editSchedule(t),
      );
      edit.hidden = preview;
      row.append(title, info, state, next, edit);
      list.append(row);
    }
    region.append(list, el("p", tr("schedHistory"), "plan-note"));
  }
  region.append(help);
}

// A schedule may be the entire update or the last line of a longer note.
function reportProse(note) {
  return note.trim().split("\n").slice(0, -1).join("\n").trim();
}
function displayedReport(note, record) {
  return [reportProse(note), scheduleCaption(record)]
    .filter(Boolean)
    .join("\n");
}
