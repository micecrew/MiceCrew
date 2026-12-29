// Search only the current snapshot. No queries are persisted or sent to the server.
function focusPageSearch() {
  if ($("pageFind").hidden || dlg.open) return focusSearch();
  if (!model || quickSending) return;
  dismissDrawer();
  $("query").focus();
  $("query").select();
}

function showWorkspaceFile(file, tab) {
  if (!hasFiles()) return error(tr("findStale"));
  go("files");
  if (page !== "files") return;
  fileTab = tab;
  $("query").value = file.name;
  renderPage();
  // Match the precise row even if two tasks use the same file name.
  // Focusing the row never activates its Download button.
  const row = [...$("list").querySelectorAll("[data-file]")].find(
    (node) => node.dataset.file === file.id,
  );
  if (!row) return error(tr("findStale"));
  row.tabIndex = -1;
  row.focus({ preventScroll: true });
  row.scrollIntoView({ block: "center" });
}
function showWorkspaceEvent(title, h, key, task) {
  const link = task
    ? btn(
        tr("findOpenTask"),
        () => {
          dlg.close();
          openThread(model.tasks.find((t) => taskKey(t) === key));
        },
        "link",
      )
    : el("small", tr("outOfRange"));
  modal(title, historyEntry(h), link);
}
const findText = (value) =>
  String(value ?? "")
    .normalize("NFKC")
    .toLocaleLowerCase();
function workspaceEntries() {
  const rows = [];
  function add(kind, id, title, meta, fields, open, visual, at = 0) {
    const detail = meta.filter(Boolean).join(" · ");
    const values = [title, detail, ...fields].filter(Boolean).map(String);
    rows.push({
      kind,
      key: kind + ":" + id,
      title,
      detail,
      values,
      words: findText(values.join(" ")),
      open,
      visual,
      at,
    });
  }
  const names = model.agents;
  const byTask = new Map(model.tasks.map((t) => [taskKey(t), t]));
  for (const t of [...model.tasks].sort(recent)) {
    const key = taskKey(t);
    const meta = [names[t.agent], status[t.status], source(t)];
    const open = () => openThread(t);
    add(
      "tasks",
      key,
      t.title,
      meta,
      [t.id, t.note, t.detail, t.answer, scheduleWords(t), keywords(t.agent)],
      open,
      () => avatar(t.agent),
      t.updated,
    );
    const mark = scheduleOf(t);
    if (mark && !t.schedule_id)
      add(
        "schedules",
        "mark/" + key,
        t.title,
        [names[t.agent], scheduleCaption(mark), source(t)],
        [scheduleWords(t), t.detail],
        open,
        () => icon("calendar"),
        t.updated,
      );
  }
  if (hasFiles())
    for (const f of [...currentFiles(), ...receipts.values()]) {
      const t = byTask.get(taskKey({ id: f.task_id }));
      const tab = receipts.has(f.id)
        ? "saved"
        : f.direction === "input"
          ? "input"
          : "output";
      const label =
        tab !== "saved" && f.expires <= Date.now()
          ? tr("fileExpired")
          : tr("tab_" + tab);
      add(
        "files",
        f.id,
        f.name,
        [label, names[t?.agent], t?.title, fileSize(f.bytes)],
        [f.task_id, keywords(t?.agent)],
        () => showWorkspaceFile(f, tab),
        () => fileBadge(f.name),
        f.created,
      );
    }
  if (canPlan())
    for (const s of plans()) {
      add(
        "schedules",
        s.id,
        s.title,
        [
          planIdentity(s),
          !s.enabled ? tr("planPaused") : s.alerts.map(planIssue).join(" · "),
        ],
        [
          s.id,
          s.instruction,
          s.external_id,
          s.last_run?.note,
          s.active_run?.note,
        ],
        () => viewRuns(s.id),
        () => icon("calendar"),
        s.last_run?.updated,
      );
    }
  for (const m of preview || model.local
    ? availableMachines()
    : overviewMachines()) {
    const a = m.agent;
    add(
      "machines",
      a,
      names[a],
      [m.project, model.roles[a], connection(a)[0]],
      [a, keywords(a)],
      () => viewMachine(a),
      () => markedAvatar(a),
    );
  }
  for (const [i, h] of model.history.entries()) {
    const key = taskKey({ id: h.task, personal: h.personal });
    const task = byTask.get(key);
    const a = h.agent || task?.agent || h.who;
    const title = h.title || task?.title || tr("earlier");
    add(
      "events",
      [key, h.stamp, h.kind, h.who, i].join("/"),
      title,
      [names[a], eventName(h), source(task || h), eventNote(h)],
      [h.task, task?.title, status[h.status], keywords(a)],
      () => showWorkspaceEvent(title, h, key, task),
      () => icon("history"),
      h.stamp,
    );
  }
  return rows;
}
function workspaceMatches(entries, filter, q) {
  if (!q && filter === "all") {
    const index = new Map(entries.map((entry) => [entry.key, entry]));
    return recentThreads()
      .map(({ t }) => index.get("tasks:" + taskKey(t)))
      .filter(Boolean);
  }
  const words = q.split(/\s+/).filter(Boolean);
  const hits = [];
  for (const e of entries) {
    if (filter !== "all" && filter !== e.kind) continue;
    if (!words.every((w) => e.words.includes(w))) continue;
    const title = findText(e.title);
    const rank = !q
      ? 0
      : title === q
        ? 0
        : title.startsWith(q)
          ? 1
          : title.includes(q)
            ? 2
            : 3;
    hits.push({ e, rank });
  }
  if (q)
    hits.sort(
      (a, b) =>
        a.rank - b.rank ||
        Number(a.e.kind === "events") - Number(b.e.kind === "events") ||
        b.e.at - a.e.at,
    );
  return hits.map((hit) => hit.e);
}
function workspaceSnippet(e, q) {
  if (!q || e.kind === "files" || findText(e.title).includes(q))
    return e.detail;
  const matched = e.values.find((v) => findText(v).includes(q));
  if (!matched || (matched === e.detail && findText(matched).indexOf(q) < 32))
    return e.detail;
  const pos = Math.max(0, findText(matched).indexOf(q) - 12);
  return (
    (pos ? "…" : "") +
    matched.slice(pos, pos + 118).replace(/\s+/g, " ") +
    (matched === e.detail ? "" : " · " + e.detail)
  );
}

function focusSearch() {
  if (dlg.open) {
    $("workspaceInput")?.focus();
    return;
  }
  if (!model || busy || quickSending) return;
  closeComposeTools();
  closeRecipient();
  extras.open = false;
  dismissDrawer();
  const root = el("div"),
    input = el("input"),
    results = el("div", "", "find-results");
  root.id = "workspaceSearch";
  input.id = "workspaceInput";
  input.type = "search";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.placeholder = tr("workspaceHint");
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-label", tr("workspaceFind"));
  input.setAttribute("aria-expanded", "true");
  input.setAttribute("aria-autocomplete", "list");
  results.id = "workspaceHits";
  results.setAttribute("role", "listbox");
  results.setAttribute("aria-label", tr("searchResults"));
  input.setAttribute("aria-controls", results.id);
  const bar = el("div", "", "find-input");
  bar.append(icon("search"), input);
  const labels = {
    all: "findAll",
    tasks: "findTasks",
    files: "findFiles",
    schedules: "findSchedules",
    machines: "findMachines",
    events: "findEvents",
  };
  const types = el("div", "", "find-types");
  types.setAttribute("role", "group");
  types.setAttribute("aria-label", tr("workspaceFind"));
  const help = el("div", "", "find-foot"),
    count = el("span");
  count.setAttribute("role", "status");
  const origin = preview
    ? tr("demoMode")
    : model.local
      ? tr("localMode")
      : tr("workspaceFind");
  help.append(
    el("span", origin + " · " + tr("findLimit")),
    count,
    el("span", tr("findKeys")),
  );
  root.append(bar, types, results, help);
  let entries = workspaceEntries(),
    filter = "all",
    choices = [],
    selected = -1,
    limit = 32;
  function choose(key) {
    filter = key;
    input.focus({ preventScroll: true });
    limit = 32;
    draw();
  }
  for (const [key, label] of Object.entries(labels)) {
    const b = btn(tr(label), () => choose(key));
    if (key === "files") b.hidden = !hasFiles();
    b.dataset.kind = key;
    types.append(b);
  }
  function highlight(index, move = false) {
    if (selected >= 0)
      $("ws-hit-" + selected)?.setAttribute("aria-selected", "false");
    selected = index;
    const option = $("ws-hit-" + selected);
    if (!option) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    option.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", option.id);
    if (move) option.scrollIntoView({ block: "nearest" });
  }
  function open(index) {
    const choice = choices[index];
    if (!choice || !dlg.open || busy || quickSending || !model) return;
    if (!preview && model.sessionUntil && model.sessionUntil <= Date.now())
      return localOnly(messages.expiredSession[0]);
    dlg.close();
    choice.open();
  }
  function draw(stay = false) {
    const before = stay ? choices[selected]?.key : null,
      top = stay ? results.scrollTop : 0;
    const q = findText(input.value.trim());
    const hits = workspaceMatches(entries, filter, q);
    choices = hits.slice(0, limit);
    for (const b of types.children)
      b.setAttribute("aria-pressed", String(b.dataset.kind === filter));
    count.textContent =
      q || filter !== "all" ? tr("findCount", { n: hits.length }) : "";
    const list = document.createDocumentFragment();
    if (!choices.length) {
      const empty = el("div", "", "find-empty");
      empty.append(
        icon("search"),
        el("b", tr(q ? "findNothing" : "findBlank")),
      );
      if (filter !== "all")
        empty.append(btn(tr("findGoAll"), () => choose("all"), "link"));
      else if (q) empty.append(el("span", tr("findTry")));
      list.append(empty);
    } else if (!q && filter === "all") {
      list.append(el("div", tr("findRecent"), "find-recent"));
    }
    for (const [i, e] of choices.entries()) {
      const row = el("div", "", "find-hit");
      row.id = "ws-hit-" + i;
      row.dataset.kind = e.kind;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", "false");
      const info = el("div", "", "find-info");
      const title = el("b", e.title, "cut");
      title.dir = "auto";
      info.append(title, el("small", workspaceSnippet(e, q), "cut"));
      row.append(e.visual(), info, el("span", tr(labels[e.kind]), "find-tag"));
      if (e.at && e.kind === "events")
        row.lastChild.prepend(el("small", time(e.at)));
      row.onclick = () => open(i);
      list.append(row);
    }
    if (hits.length > limit) {
      const more = btn(
        tr("findMore"),
        () => {
          const next = limit;
          limit += 32;
          draw(true);
          input.focus({ preventScroll: true });
          highlight(next, true);
        },
        "link find-more",
      );
      list.append(more);
    }
    results.replaceChildren(list);
    const current = choices.findIndex((r) => r.key === before);
    highlight(current >= 0 ? current : choices.length ? 0 : -1);
    results.scrollTop = top;
  }
  input.oninput = () => {
    limit = 32;
    draw();
  };
  input.onkeydown = (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      dlg.close();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      open(selected);
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const i = selected + (e.key === "ArrowDown" ? 1 : -1);
      if (i === choices.length && results.querySelector(".find-more")) {
        limit += 32;
        draw(true);
      }
      if (choices.length)
        highlight(Math.max(0, Math.min(i, choices.length - 1)), true);
    }
  };
  root.refreshResults = () => {
    if (!dlg.open || !model) return;
    types.querySelector('[data-kind="files"]').hidden = !hasFiles();
    if (!hasFiles()) {
      if (filter === "files") filter = "all";
    }
    entries = workspaceEntries();
    draw(true);
  };
  modal(tr("workspaceFind"), root);
  draw();
  input.focus({ preventScroll: true });
}
