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
let showLocalMachines = false;
let otherMachinesOpen = false;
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
  otherMachinesOpen = false;
}
function indexMachines() {
  registry = new Map(model.machines.map((m) => [m.agent, m]));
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
      none.append(btn(tr("newMachine"), () => editMachine(), "primary"));
    list.append(none);
    return;
  }
  const cloud = !preview && !model.local && !archiveView;
  const primary = [];
  const others = [];
  for (const m of visible) {
    const a = m.agent;
    const show = !cloud || authorized(a) || pairingStage(a).until;
    (show ? primary : others).push(m);
  }
  for (const m of primary) list.append(machineRow(m, cloud));
  if (!others.length) return;
  const group = el("div", "", "other-computers");
  if (primary.some((m) => authorized(m.agent)) && !q && !platformFilter && !projectFilter) {
    group.id = "otherComputers";
    group.hidden = !otherMachinesOpen;
    const toggle = btn(tr("otherComputers", { n: others.length }), () => {
      group.hidden = !group.hidden;
      otherMachinesOpen = !group.hidden;
      toggle.setAttribute("aria-expanded", String(otherMachinesOpen));
    }, "other-toggle");
    toggle.append(icon("down"));
    toggle.setAttribute("aria-controls", group.id);
    toggle.setAttribute("aria-expanded", String(otherMachinesOpen));
    list.append(toggle);
  }
  for (const m of others) group.append(machineRow(m, cloud));
  list.append(group);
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
    const register = !m.remote && model.multiMachine;
    let action = "linkSettings";
    if (register) action = "registerMachine";
    else if (m.remote && !authorized(a) && !model.expired.includes(a)) {
      const step = pairingStage(a).step;
      if (step === "review") action = "compareCode";
      else action = step === "ready" ? "linkDevice" : "resumeLink";
    }
    const link = btn(tr(action), () => {
      if (register) registerDialog(m, true);
      else setup(a);
    }, "device-link");
    link.setAttribute("aria-label", name + " · " + tr(action));
    link.setAttribute("aria-haspopup", "dialog");
    row.append(link);
  }
  row.append(actions);
  return row;
}
function nextName(provider) {
  const names = new Set(machines().map((m) => m.name.toLowerCase()));
  const short = { dot: "Dot", grok: "Grok Bot", muse: "Muse", duet: "Duet" };
  let n = 2,
    name;
  do {
    name = short[provider] + " " + String(n++).padStart(2, "0");
  } while (names.has(name.toLowerCase()));
  return name;
}
function editMachine(m = null) {
  if (!model || preview || busy) return;
  const editing = !!m;
  const f = el("form", "", "computer-form");
  const provider = field(tr("provider"), "provider", "select");
  for (const [id, label] of Object.entries(providerNames))
    provider.lastChild.add(new Option(label, id));
  const menu = provider.lastChild;
  menu.value = m?.provider || platformFilter || "dot";
  menu.disabled = editing;
  const name = field(tr("macMachineName"), "name", "text", 40);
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
  f.append(
    title,
    name,
    project,
    suggestions,
    job,
    el("small", tr(editing ? "editMachineHint" : "machineLocalHint")),
  );
  if (editing) {
    const details = el("details", "", "machine-id");
    details.append(el("summary", tr("machineId")), el("code", m.agent));
    if (m.cloudName && m.cloudName !== m.name)
      details.append(el("small", tr("matchCloud", { name: m.cloudName })));
    f.append(details);
  }
  const actions = box(
    btn(tr("cancel"), () => dlg.close()),
    el("button", tr(editing ? "saveChanges" : "saveMachine"), "primary"),
  );
  actions.classList.add("actions");
  f.append(actions);
  f.onsubmit = (e) => {
    e.preventDefault();
    if (!name.lastChild.value.trim()) return error(tr("addMissing"));
    send(
      {
        op: "saveMachine",
        ...(editing ? { agent: m.agent, version: m.version } : {}),
        provider: menu.value,
        name: name.lastChild.value.trim(),
        project: project.lastChild.value.trim(),
        job: job.lastChild.value.trim(),
      },
      true,
    );
  };
  modal(tr(editing ? "editMachine" : "newMachine"), f);
  name.lastChild.select();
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
function registerDialog(m, fromDirectory = false) {
  if (preview || !model.multiMachine || m.archived) return;
  const rename = m.remote;
  const { agent, name, provider } = m;
  const label = tr(rename ? "renameCloud" : "registerMachine");
  modal(
    label,
    who(agent),
    el("p", providerNames[provider] + " · " + agent, "example"),
    el(
      "p",
      rename
        ? tr("renameHelp", { before: m.cloudName, after: name })
        : tr("registrationHelp"),
    ),
    box(
      fromDirectory
        ? btn(tr("cancel"), () => dlg.close())
        : btn(tr("back"), () => setup(agent)),
      btn(
        label,
        () =>
          send(
            rename
              ? { op: "renameMachine", agent, name, version: m.cloudVersion }
              : { op: "createMachine", agent, name, provider },
          ),
        "primary",
      ),
    ),
  );
}
$("addMachine").prepend(icon("plus"));
$("addMachine").onclick = () => editMachine();
