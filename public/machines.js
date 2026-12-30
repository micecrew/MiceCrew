// Machine names are presentation only. All selections and requests use agent IDs.
const providerNames = {
  muse: "Meta Muse",
  grok: "Grok Bot",
  duet: "Claude Duet",
  dot: "ChatGPT Dot",
};
let platformFilter = "",
  projectFilter = "",
  archiveView = false,
  layoutChoice = "";
let registry = new Map();
const reconnectingDefaults = new Set();
let showLocalMachines = false;
let grouping =
  localStorage.getItem("micecrew.groupBy") === "project"
    ? "project"
    : "provider";
// Keep a trailing machine number visible when space is tight.
function computerLabel(id, tag = "span") {
  const name = model.agents[id] || tr("unknownAgent");
  const label = el(tag, name, "cut");
  const parts = name.match(/^(.+?)([ ·#-]*[0-9]{1,6}| · [a-f0-9]{8})$/i);
  if (parts) {
    label.classList.add("numbered");
    label.replaceChildren(
      el("span", parts[1], "cut"),
      el("span", parts[2], "suffix"),
    );
  }
  return label;
}
const machines = () => [...registry.values()];
const machineById = (a) => registry.get(a);
const providerFor = (a) => machineById(a)?.provider || a;
const isArchived = (a) => !!machineById(a)?.archived;
const cloudTarget = (a) =>
  !model.local && !!machineById(a)?.remote && !isArchived(a);
const availableMachines = () => machines().filter((m) => !m.archived);
// An OAuth grant belongs to one exact machine ID. Last contact alone is
// not proof of authorization, and a cloud login is not an agent grant.
function authorized(a) {
  return (
    !!model &&
    !preview &&
    !offline &&
    cloudTarget(a) &&
    (!model.sessionUntil || model.sessionUntil > Date.now()) &&
    model.connections.includes(a) &&
    !model.expired.includes(a) &&
    !model.requests.some((r) => r.agent === a) &&
    !model.armed.some((r) => r.agent === a)
  );
}
const onOverview = (a) =>
  !isArchived(a) &&
  (preview || (model.local ? showLocalMachines : authorized(a)));
const overviewMachines = () =>
  availableMachines().filter((m) => onOverview(m.agent));
const homeTask = (t) =>
  preview || model.local || page !== "home" || authorized(t.agent);
function viewMachine(a) {
  if (model.local && !preview) showLocalMachines = true;
  go(onOverview(a) ? "home" : "board", a);
}
function markedAvatar(a) {
  const glyph = avatar(a);
  if (authorized(a)) {
    const marker = el("span", "", "grant-dot");
    marker.setAttribute("role", "img");
    marker.setAttribute("aria-label", tr("paired"));
    marker.title = tr("grantHint");
    glyph.append(marker);
  }
  return glyph;
}
const projectValue = (m) => m.project || "";
const projects = (list = machines()) =>
  [...new Set(list.map(projectValue).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, locale()),
  );
const grouped = (m) =>
  (!platformFilter || m.provider === platformFilter) &&
  (!projectFilter || m.project === projectFilter);
const inScope = (a) =>
  (!person || person === a) &&
  ((!platformFilter && !projectFilter) ||
    (!!machineById(a) && grouped(machineById(a))));
const deviceText = (m) =>
  [
    model.agents[m.agent],
    providerNames[m.provider],
    m.project,
    model.roles[m.agent],
    m.cloudName,
  ]
    .filter(Boolean)
    .join(" ");
const keywords = (a) => (machineById(a) ? deviceText(machineById(a)) : "");
const currentWork = (a) =>
  model.tasks.filter((t) => t.agent === a && !closed(t));
function clearGroup() {
  platformFilter = projectFilter = "";
}
function resetMachines() {
  clearGroup();
  archiveView = false;
}
// The original four rows also exist on an empty workspace. Reuse only an
// untouched built-in ID. A renamed profile, a draft or any past work keeps
// the computer in the directory even when the authorization is gone.
function unusedDefault(m) {
  const a = m.agent;
  return !preview && !model.local && model.multiMachine &&
    a === m.provider && !reconnectingDefaults.has(a) && !m.archived &&
    m.version === 1 && m.cloudVersion <= 1 &&
    m.name === providerNames[a] && (!m.remote || m.cloudName === m.name) &&
    !m.project && !model.roles[a] &&
    !model.connections.includes(a) && !model.expired.includes(a) && !model.tracking.includes(a) &&
    ![model.armed, model.requests, model.authorizing, model.seen, model.hooks,
      model.tasks, model.schedules].some((rows) => rows?.some((x) => x.agent === a)) &&
    !model.history?.some((event) => event.agent === a || event.who === a);
}
function indexMachines() {
  registry = new Map(model.machines.filter((m) => !unusedDefault(m)).map((m) => [m.agent, m]));
  if (
    person &&
    (!registry.has(person) || (page === "home" && !onOverview(person)))
  ) {
    person = "";
    if (page === "home") {
      homeView = "activity";
      scope = "open";
    }
  }
  const candidates =
    page === "home" && !model.local ? overviewMachines() : machines();
  if (projectFilter && !projects(candidates).includes(projectFilter))
    projectFilter = "";
  if (platformFilter && !candidates.some((m) => m.provider === platformFilter))
    platformFilter = "";
}
function machinesNav() {
  const list = overviewMachines();
  const names = projects(list);
  const sorted =
    list.length > 4 ||
    (list.length > 1 && grouping === "project" && names.length > 0);
  document.querySelector(".side-machines").hidden = !list.length;
  const picker = $("groupComputers");
  $("groupChoice").hidden = list.length < 2 || !names.length;
  $("foldMachines").querySelector("span").textContent = tr(
    !preview && !model.local ? "pairedComputers" : "myAgents",
  );
  picker.disabled = false;
  picker.replaceChildren(
    new Option(tr("byProvider"), "provider"),
    new Option(tr("byProject"), "project"),
  );
  picker.value = grouping;
  picker.onchange = () => {
    grouping = picker.value;
    if (!preview) localStorage.setItem("micecrew.groupBy", grouping);
    $("people").scrollTop = 0;
    machinesNav();
  };
  const projectGrouping = grouping === "project" && names.length > 0;
  const groups = sorted
    ? projectGrouping
      ? [...names, ""]
      : Object.keys(providerNames)
    : [null];
  const counts = new Map();
  for (const t of model.tasks)
    if (!closed(t)) counts.set(t.agent, (counts.get(t.agent) || 0) + 1);
  const items = [];
  for (const p of groups) {
    const members = sorted
      ? list.filter((m) =>
          projectGrouping ? m.project === p : m.provider === p,
        )
      : list;
    if (!members.length) continue;
    if (sorted && (projectGrouping || list.length > 6)) {
      const label = projectGrouping ? p || tr("noProject") : providerNames[p];
      const heading = el("div", label, "provider-heading cut");
      heading.title = label;
      items.push(heading);
    }
    for (const m of members) {
      const a = m.agent;
      const b = nav(
        "",
        markedAvatar(a),
        !query() && person === a,
        () => go("home", a),
        counts.get(a),
      );
      b.dataset.machine = a;
      b.children[0].after(computerLabel(a));
      b.title = [
        model.agents[a],
        authorized(a) ? connection(a)[0] : "",
        m.project,
        model.roles[a],
        tr("openCount", { n: counts.get(a) || 0 }),
      ]
        .filter(Boolean)
        .join(" · ");
      items.push(b);
    }
  }
  $("people").replaceChildren(...items);
  $("people").classList.toggle("many", sorted);
  const selected = $("people").querySelector("[aria-current]");
  if (selected && !query()) {
    const top =
      selected.getBoundingClientRect().top -
      $("people").getBoundingClientRect().top;
    if (top < 0 || top + selected.offsetHeight > $("people").clientHeight)
      $("people").scrollTop += top - 30;
  }
}
function filterMachines(list = machines(), showReset = true) {
  const selectors = el("div", "", "filter-set");
  const providers = Object.entries(providerNames).filter(([p]) =>
    list.some((m) => m.provider === p),
  );
  const apply = () => {
    person = "";
    renderNav();
    renderPage();
  };
  const platform = selectFilter(
    tr("provider"),
    [["", tr("allPlatforms")], ...providers],
    platformFilter,
    (v) => {
      platformFilter = v;
      apply();
    },
  );
  platform.id = "platformFilter";
  selectors.append(platform);
  const names = projects(list);
  if (names.length) {
    const project = selectFilter(
      tr("groupName"),
      [["", tr("allProjects")], ...names.map((n) => [n, n])],
      projectFilter,
      (v) => {
        projectFilter = v;
        apply();
      },
    );
    project.id = "projectFilter";
    selectors.append(project);
  }
  if (showReset && (projectFilter || platformFilter))
    selectors.append(
      square("close", tr("clearFilters"), () => {
        clearGroup();
        apply();
      }),
    );
  return selectors;
}
function layoutPicker(compact) {
  const group = el("div", "", "seg layouts");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", tr("layout"));
  for (const [mode, shape, label] of [
    ["cards", "grid", "cardsView"],
    ["compact", "list", "compactView"],
  ]) {
    const b = square(shape, tr(label), () => {
      layoutChoice = mode;
      renderPage();
    });
    b.setAttribute("aria-pressed", String((mode === "compact") === compact));
    group.append(b);
  }
  return group;
}
function renderMachines(home, q) {
  const manager = page === "machines";
  const tools = $("fleetTools"),
    results = $("machineResults"),
    cards = $("agents");
  tools.replaceChildren();
  results.replaceChildren();
  cards.replaceChildren();
  tools.hidden = results.hidden = cards.hidden = true;
  $("addMachine").hidden = preview || !manager;
  $("new").hidden = preview;
  $("query").placeholder = tr(manager ? "searchComputers" : "search");
  $("query").setAttribute(
    "aria-label",
    tr(manager ? "findComputer" : "searchLabel"),
  );
  if (page === "files") return;
  if (q && !manager) {
    const matching = (
      model.local || preview ? machines() : overviewMachines()
    ).filter((m) => matches(q, deviceText(m)));
    if (matching.length) {
      results.hidden = false;
      results.append(el("span", tr("machineMatch")));
      for (const m of matching) {
        const b = btn(
          model.agents[m.agent] + (m.archived ? " · " + tr("archived") : ""),
          () => (m.archived ? archiveDialog(m) : viewMachine(m.agent)),
        );
        b.prepend(markedAvatar(m.agent));
        results.append(b);
      }
    }
    return;
  }
  const active = overviewMachines();
  const options = home && !model.local ? active : machines();
  const shown = active.filter((m) => inScope(m.agent));
  const compact =
    !person &&
    active.length > 1 &&
    (layoutChoice ? layoutChoice === "compact" : active.length > 4);
  if (home && active.length) {
    tools.hidden = false;
    tools.append(homeViews());
  }
  if (
    (manager || !person || !home) &&
    (manager ||
      options.length > 4 ||
      (projects(options).length && (!home || options.length > 1)) ||
      platformFilter ||
      projectFilter)
  ) {
    tools.hidden = false;
    tools.append(filterMachines(options));
  }
  if (home && homeView === "activity" && active.length > 1 && !person)
    tools.append(layoutPicker(compact));
  if (!home || !active.length || homeView !== "activity") return;
  cards.hidden = false;
  cards.classList.toggle("single", !!person);
  cards.classList.toggle("compact", compact);
  if (!shown.length) {
    const empty = el("div", "", "empty fleet-empty");
    empty.append(
      el("h3", tr(active.length ? "noComputerMatches" : "noComputers")),
    );
    empty.append(
      btn(
        tr(active.length ? "clearFilters" : "manageAll"),
        () => {
          if (active.length) {
            clearGroup();
            renderPage();
          } else go("machines");
        },
        "link",
      ),
    );
    cards.append(empty);
    return;
  }
  // Keep a predictable order across refreshes. The summary surfaces urgent work.
  for (const m of shown)
    cards.append(agentCard(m.agent, compact, shown.length === 1 && !compact));
}
function managerList(q) {
  const list = $("list"),
    controls = $("controls");
  const all = machines().filter((m) => grouped(m) && matches(q, deviceText(m)));
  const count = all.filter((m) => !m.archived).length;
  const visible = all.filter((m) => !!m.archived === archiveView);
  $("section").textContent = tr("overviewMachines");
  $("count").textContent = "";
  controls.replaceChildren(
    segmented(
      [
        ["active", tr("machineCount", { n: count })],
        ["archived", tr("archivedCount", { n: all.length - count })],
      ],
      archiveView ? "archived" : "active",
      (v) => {
        archiveView = v === "archived";
        renderList();
      },
    ),
  );
  list.className = "directory";
  list.replaceChildren();
  if (!visible.length) {
    const none = el("div", "", "empty");
    none.append(
      icon("computers"),
      el(
        "h3",
        tr(
          q || platformFilter || projectFilter
            ? "noComputerMatches"
            : archiveView
              ? "archiveEmpty"
              : "noComputers",
        ),
      ),
    );
    if (q || platformFilter || projectFilter)
      none.append(
        btn(
          tr("clearFilters"),
          () => {
            clearGroup();
            clearSearch();
          },
          "link",
        ),
      );
    else if (!archiveView && !preview)
      none.append(el("p", tr("addFirstComputer")));
    list.append(none);
    return;
  }
  const cloud = !preview && !model.local && !archiveView;
  for (const m of visible) list.append(machineRow(m, cloud));
}
function connectionAction(m) {
  if (model.expired.includes(m.agent)) return "reconnectMachine";
  if (authorized(m.agent) || (!m.remote && !model.multiMachine)) return "linkSettings";
  if (pairingStage(m.agent).step === "review") return "compareCode";
  return "resumeLink";
}
function machineRow(m, cloud) {
  const a = m.agent;
  const row = el("div", "", "machine-line");
  row.dataset.machine = a;
  const name = model.agents[a];
  const main = btn(
    "",
    () => (m.archived ? archiveDialog(m) : viewMachine(a)),
    "device-info",
  );
  const text = el("span");
  const role = [m.project, model.roles[a]].filter(Boolean).join(" · ");
  text.append(computerLabel(a, "b"));
  if (role || name !== providerNames[m.provider])
    text.append(el("small", role || providerNames[m.provider]));
  main.append(markedAvatar(a), text);
  main.title = [...new Set([name, providerNames[m.provider], role])].filter(Boolean).join(" · ");
  main.setAttribute("aria-label", m.archived ? name : tr("viewAgent", { name }));
  const [label, kind] = connection(a);
  const state = el("div", "", "device-state");
  const status = el("span", label, "connection " + kind);
  status.dataset.agent = a;
  state.append(status);
  if (authorized(a)) {
    const synced = model.tracking.includes(a);
    state.dataset.sync = String(synced);
    state.append(el("small", tr(synced ? "syncEnabled" : "syncDisabled")));
  }
  const work = currentWork(a);
  const total = btn(
    tr("openCount", { n: work.length }),
    () => {
      viewMachine(a);
      scope = "open";
      renderPage();
    },
    "work-count",
  );
  total.title = tr("viewOpen");
  total.disabled = m.archived;
  if (work.some(needs)) total.classList.add("alert-count");
  const actions = el("div", "", "device-actions");
  if (m.archived)
    actions.append(
      btn(tr("restoreMachine"), () => archiveDialog(m), "link restore"),
    );
  else if (preview)
    actions.append(square("arrow", tr("seeTasks"), () => go("home", a)));
  else
    actions.append(
      square("edit", tr("editFor", { name }), () => editMachine(m)),
      square("archive", tr("archiveMachine"), () => archiveDialog(m)),
    );
  row.append(main, total, state);
  if (cloud) {
    const action = connectionAction(m);
    const link = btn(tr(action), () => setup(a), "device-link");
    link.setAttribute("aria-label", name + " · " + tr(action));
    link.setAttribute("aria-haspopup", "dialog");
    row.append(link);
  }
  row.append(actions);
  return row;
}
function pairingInProgress(provider) {
  return availableMachines().find((m) => m.provider === provider && pairingStage(m.agent).until);
}
function unfinishedFor(provider) {
  return availableMachines().filter((m) => m.provider === provider && !authorized(m.agent));
}
function addComputer() {
  if (busy || preview || !model) return;
  if (page !== "machines") go("machines");
  if (model.local || !model.multiMachine) return editMachine();
  const start = el("section", "", "add-computer");
  const options = el("div", "", "platform-options");
  for (const [provider, label] of Object.entries(providerNames)) {
    const pick = btn("", () => {
      const pending = pairingInProgress(provider);
      if (pending) return setup(pending.agent);
      editMachine(null, provider);
    }, "platform-option");
    pick.dataset.provider = provider;
    const text = el("span");
    text.append(el("b", label));
    const unfinished = unfinishedFor(provider);
    const count = availableMachines().filter((m) => m.provider === provider && authorized(m.agent)).length;
    const pending = pairingInProgress(provider);
    text.append(el("small", pending ? tr("pairContinue", { name: model.agents[pending.agent] })
      : unfinished.length ? tr("needsPairing", { n: unfinished.length })
      : count ? tr("addAccount", { n: count }) : tr("firstAccount")));
    pick.append(avatar(provider), text, icon("arrow"));
    options.append(pick);
  }
  start.append(el("h3", tr("choosePlatform")), options);
  modal(tr("newMachine"), start);
  options.querySelector("button")?.focus();
}
function resumeComputers(list) {
  const resume = el("div", "", "resume-machines");
  for (const m of list) {
    const action = btn("", () => setup(m.agent), "resume-machine");
    action.dataset.machine = m.agent;
    action.append(computerLabel(m.agent, "b"), el("span", tr(connectionAction(m))), icon("arrow"));
    resume.append(action);
  }
  return resume;
}
function nextName(provider) {
  if (model.machines.some((m) => m.agent === provider && m.remote && unusedDefault(m)))
    return providerNames[provider];
  const names = new Set(model.machines.map((m) => m.name.toLowerCase()));
  const short = { dot: "Dot", grok: "Grok Bot", muse: "Muse", duet: "Duet" };
  let n = 2,
    name;
  do {
    name = short[provider] + " " + String(n++).padStart(2, "0");
  } while (names.has(name.toLowerCase()));
  return name;
}
function editMachine(m = null, pairingProvider = "") {
  if (!model || preview || busy) return;
  const editing = !!m;
  const f = el("form", "", "computer-form");
  const provider = field(tr("provider"), "provider", "select");
  for (const [id, label] of Object.entries(providerNames))
    provider.lastChild.add(new Option(label, id));
  const menu = provider.lastChild;
  menu.value = m?.provider || pairingProvider || platformFilter || "dot";
  menu.disabled = editing || !!pairingProvider;
  const unfinished = pairingProvider ? unfinishedFor(pairingProvider) : [];
  const name = field(tr(unfinished.length ? "newComputerName" : "macMachineName"), "name", "text", 40);
  name.lastChild.value = m?.name || nextName(menu.value);
  const project = field(tr("groupName"), "project", "text", 40, false);
  project.lastChild.value = m?.project || projectFilter;
  project.lastChild.placeholder = tr("projectExample");
  const suggestions = el("datalist");
  suggestions.id = "projects";
  for (const n of projects()) suggestions.append(new Option(n, n));
  project.lastChild.setAttribute("list", suggestions.id);
  const job = field(tr("responsibilities"), "job", "text", 70, false);
  job.lastChild.value = m ? model.roles[m.agent] || "" : "";
  let modified = false;
  name.lastChild.oninput = () => {
    modified = true;
  };
  const title = box();
  title.classList.add("platform-preview");
  const update = () => {
    if (!editing && !modified) name.lastChild.value = nextName(menu.value);
    title.replaceChildren(avatar(menu.value), provider);
    job.lastChild.placeholder = tr("exampleJob", {
      role: roleIdeas[menu.value],
    });
  };
  menu.onchange = update;
  update();
  if (pairingProvider) {
    f.classList.add("pair-enroll");
    title.className = "pair-identity";
    title.replaceChildren(avatar(pairingProvider), el("strong", providerNames[pairingProvider]));
    const optional = el("details", "", "profile-extras");
    optional.open = !!project.lastChild.value;
    optional.append(el("summary", tr("optionalProfile")), project, suggestions, job);
    f.append(title);
    if (unfinished.length) f.append(resumeComputers(unfinished));
    f.append(name, optional, el("small", tr("addAndPairHelp"), "enroll-help"));
  } else {
    f.append(title, name, project, suggestions, job,
      el("small", tr(editing ? "editMachineHint" : "machineLocalHint")));
  }
  if (editing) {
    const details = el("details", "", "machine-id");
    details.append(el("summary", tr("machineId")), el("code", m.agent));
    if (m.cloudName && m.cloudName !== m.name)
      details.append(el("small", tr("matchCloud", { name: m.cloudName })));
    f.append(details);
  }
  const actions = box(
    pairingProvider ? btn(tr("back"), addComputer) : btn(tr("cancel"), () => dlg.close()),
    el("button", tr(pairingProvider ? "addAndPair" : editing ? "saveChanges" : "saveMachine"), "primary"),
  );
  actions.classList.add("actions");
  f.append(actions);
  f.onsubmit = (e) => {
    e.preventDefault();
    if (!name.lastChild.value.trim()) return error(tr("addMissing"));
    const profile = {
      op: "saveMachine",
      ...(editing ? { agent: m.agent, version: m.version } : {}),
      provider: menu.value,
      name: name.lastChild.value.trim(),
      project: project.lastChild.value.trim(),
      job: job.lastChild.value.trim(),
    };
    if (pairingProvider) enroll(f, { profile });
    else send(profile, true);
  };
  modal(tr(editing ? "editMachine" : "newMachine"), f);
  name.lastChild.select();
}

// Every step reconciles the owner's snapshot before advancing. Never continue
// in a dismissed dialog, on a different workspace, or on a similarly named ID.
async function enroll(panel, { profile, existing, renew = false }) {
  const session = fileSession, origin = model?.origin;
  if (!origin) return error(tr("noAddress"));
  const active = () => dlg.open && content.firstChild === panel && session === fileSession &&
    model?.origin === origin && !model.local && !preview;
  if (busy || !active() || panel.hasAttribute("aria-busy")) return;
  const provider = profile?.provider || existing.provider;
  const current = pairingInProgress(provider);
  if (current) return setup(current.agent);
  let id = existing?.agent;
  const action = panel.querySelector(".primary");
  const caption = action.textContent;
  panel.setAttribute("aria-busy", "true");
  action.disabled = true;
  action.textContent = tr("preparingPair");
  try {
    // Revalidate a possible default and any expired grant just before writing.
    await refresh(true);
    if (!active()) return;
    if (reconnecting) return error(tr("reconnecting"));
    const pending = pairingInProgress(provider);
    if (pending) return setup(pending.agent);
    let reuse;
    if (profile) {
      reuse = model.machines.find((m) => m.agent === provider && m.remote && unusedDefault(m));
      const result = await send(reuse
        ? { ...profile, agent: reuse.agent, version: reuse.version }
        : profile, true);
      if (!active() || !result?.agent) return;
      id = result.agent;
    }
    const m = machineById(id);
    if (reconnecting || !m || m.archived || m.provider !== provider ||
        m.name !== (profile?.name ?? existing.name)) {
      return enrollmentNotice(id);
    }
    if (model.connections.includes(id) && !renew) return setup(id);
    let operation;
    if (renew) {
      if (!model.expired.includes(id)) return setup(id);
      // Revocation clears the last-contact marker. Keep this ID visible
      // between the two requests even if it still has its original name.
      if (id === provider) reconnectingDefaults.add(id);
      operation = { op: "revoke", agent: id };
    } else if (!m.remote) {
      operation = { op: "createMachine", agent: id, provider, name: m.name };
    } else if (reuse && m.name !== m.cloudName) {
      operation = { op: "renameMachine", agent: id, version: reuse.cloudVersion, name: m.name };
    }
    if (operation) {
      const ok = await send(operation);
      if (!active()) return;
      if (!ok) return enrollmentNotice(id, $("warning").textContent);
    }
    const latest = machineById(id);
    if (reconnecting || !cloudTarget(id) || latest.provider !== provider || latest.name !== m.name)
      return enrollmentNotice(id);
    // The arm call opens a window only. The usual matching-code approval
    // and the connector's token exchange still have to complete.
    setup(id);
    if (pairingStage(id).step === "ready" && !pairingInProgress(provider) &&
        !model.connections.includes(id)) await send({ op: "arm", agent: id });
  } finally {
    panel.removeAttribute("aria-busy");
    action.disabled = false;
    action.textContent = caption;
  }
}
function enrollmentNotice(id, message = "") {
  const current = machineById(id);
  const panel = el("section", "", "add-computer");
  panel.append(el("p", tr("resumeAfterError")));
  if (message) panel.append(el("small", message));
  if (current && !current.archived)
    panel.append(btn(tr("resumeLink"), () => setup(id), "primary"));
  else panel.append(btn(tr("back"), () => dlg.close()));
  modal(tr("newMachine"), panel);
}
function reconnectDialog(m) {
  const panel = el("section", "", "pair-enroll add-computer");
  panel.append(who(m.agent), el("p", tr("reconnectHelp")),
    box(btn(tr("cancel"), () => dlg.close()),
      btn(tr("reconnectConfirm"), () => enroll(panel, { existing: m, renew: true }), "primary")));
  modal(tr("reconnectMachine"), panel);
}
function archiveDialog(m) {
  if (preview || busy) return;
  const a = m.agent,
    archived = !m.archived;
  const n = currentWork(a).length;
  const connected =
    model.connections.includes(a) ||
    model.armed.some((r) => r.agent === a) ||
    model.requests.some((r) => r.agent === a);
  const title = tr(archived ? "archiveMachine" : "restoreMachine");
  modal(title, who(a));
  if (archived && (n || connected)) {
    content.append(
      el("p", n ? tr("archiveBlocked", { n }) : tr("archivePaired")),
      btn(
        tr(n ? "seeTasks" : "connections"),
        () => {
          if (n) {
            dlg.close();
            go("home", a);
          } else setup(a);
        },
        "primary",
      ),
    );
    return;
  }
  if (archived) content.append(el("p", tr("machineArchiveHint")));
  if (m.cloudVersion) content.append(el("small", tr("archiveCloudHint")));
  content.append(
    box(
      btn(tr("cancel"), () => dlg.close()),
      btn(
        title,
        () =>
          send(
            m.cloudVersion
              ? {
                  op: "archiveMachine",
                  agent: a,
                  archived,
                  version: m.cloudVersion,
                }
              : { op: "setArchive", agent: a, archived, version: m.version },
            !m.cloudVersion,
          ),
        "primary archive-confirm",
      ),
    ),
  );
}
function registerDialog(m) {
  if (preview || !model.multiMachine || m.archived) return;
  const rename = m.remote;
  const { agent, name, provider } = m;
  const label = tr(rename ? "renameCloud" : "registerAndPair");
  const panel = el("section", "", rename ? "add-computer" : "pair-enroll add-computer");
  panel.append(
    who(agent),
    el("p", providerNames[provider] + " · " + agent, "example"),
    el(
      "p",
      rename
        ? tr("renameHelp", { before: m.cloudName, after: name })
        : tr("registrationHelp"),
    ),
    box(
      rename ? btn(tr("back"), () => setup(agent)) : btn(tr("cancel"), () => dlg.close()),
      btn(
        label,
        () =>
          rename
            ? send({ op: "renameMachine", agent, name, version: m.cloudVersion })
            : enroll(panel, { existing: m }),
        "primary",
      ),
    ),
  );
  modal(label, panel);
}
$("addMachine").prepend(icon("plus"));
$("addMachine").onclick = addComputer;
