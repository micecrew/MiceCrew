function modal(title, ...children) {
  dismissDrawer();
  content.querySelector(".attachment-picker")?.dispose();
  $("warning").textContent = "";
  $("head").textContent = title;
  content.replaceChildren(...children);
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
function cancelDialog() {
  const picker = content.querySelector(".attachment-picker");
  if (picker && busy) return picker.requestStop();
  picker?.dispose();
  dlg.close();
}
$("close").onclick = cancelDialog;
dlg.oncancel = (e) => {
  e.preventDefault();
  cancelDialog();
};
dlg.onclose = () => {
  if (dlg.open) return;
  content.querySelector(".attachment-picker")?.dispose();
  content.replaceChildren();
  $("warning").textContent = "";
};
function field(label, name, type = "text", max = 2000, required = true) {
  const wrap = el("label", label),
    input = el(["textarea", "select"].includes(type) ? type : "input");
  if (input.tagName === "INPUT") input.type = type;
  input.name = name;
  input.required = required;
  input.maxLength = max;
  input.autocomplete = "off";
  wrap.append(input);
  return wrap;
}
function form(op, label, props, ...fields) {
  const f = el("form"),
    b = el("button", label, "primary");
  f.append(...fields, b);
  f.onsubmit = (e) => {
    e.preventDefault();
    send({ op, ...props, ...Object.fromEntries(new FormData(f)) });
  };
  return f;
}
function role(a) {
  if (preview) return;
  const job = field(tr("responsibilities"), "job", "text", 70, false);
  const input = job.lastChild;
  input.value = model.roles[a] || "";
  const suggestionRole = roleIdeas[providerFor(a)];
  input.placeholder = tr("exampleJob", { role: suggestionRole });
  const suggestion = btn(
    tr("exampleButton", { role: suggestionRole }),
    () => {
      input.value = suggestionRole;
      input.focus();
    },
    "link",
  );
  const f = form(
    "role",
    tr("saveRole"),
    { agent: a },
    job,
    suggestion,
    el("small", tr("roleHelp")),
  );
  f.onsubmit = (e) => {
    e.preventDefault();
    send({ op: "role", agent: a, job: input.value }, true);
  };
  modal(tr("roleTitle"), who(a), f);
  input.focus();
}
function assignmentPicker(initial, choose) {
  const panel = el("fieldset", "", "picker");
  const choices = el("div", "", "choices");
  const hint = el("small", "", "destination");
  const members = availableMachines();
  const many = members.length > 4;
  let expanded = !!initial && !authorized(initial);
  const toggle = btn(
    "",
    () => {
      expanded = !expanded;
      filter();
    },
    "other-targets link",
  );
  const update = (a) => {
    const m = machineById(a);
    hint.textContent = m
      ? [
          model.agents[a],
          model.agents[a] === providerNames[m.provider]
            ? ""
            : providerNames[m.provider],
          m.project,
          model.roles[a],
          connection(a)[0],
        ]
          .filter(Boolean)
          .join(" · ")
      : tr("chooseTarget");
    const sole = choices.classList.contains("solo") && !!m;
    hint.hidden = sole;
    if (sole) {
      const option = choices.querySelector("input:checked").closest("label");
      option.querySelector(".picked-status")?.remove();
      option.append(el("small", connection(a)[0], "picked-status"));
      option.title = hint.textContent;
    }
    choose(a);
  };
  const legend = el("legend");
  legend.append(box(el("span", tr("assistant")), toggle));
  panel.append(legend);
  if (many) {
    const find = el("input", "", "find-computer");
    find.type = "search";
    find.placeholder = tr("findComputer");
    find.setAttribute("aria-label", tr("findComputer"));
    find.autocomplete = "off";
    find.onkeydown = (e) => {
      if (e.key === "Enter") e.preventDefault();
    };
    find.oninput = filter;
    choices.classList.add("many");
    panel.append(find);
  }
  for (const m of members) {
    const a = m.agent,
      name = model.agents[a];
    const option = el("label"),
      radio = el("input");
    radio.type = "radio";
    radio.value = a;
    radio.name = "agent";
    radio.checked = a === initial;
    radio.onchange = () => update(a);
    option.title = deviceText(m);
    const text = el("span", "", "choice-text");
    text.append(computerLabel(a, "b"));
    if (many)
      text.append(
        el(
          "small",
          m.project ||
            model.roles[a] ||
            (name === providerNames[m.provider]
              ? connection(a)[0]
              : providerNames[m.provider]),
        ),
      );
    option.append(radio, markedAvatar(a), text);
    choices.append(option);
  }
  function filter() {
    const q =
      panel.querySelector(".find-computer")?.value.trim().toLowerCase() || "";
    const locked = !!panel.closest("form")?.querySelector(".queued-file");
    let visible = 0,
      other = 0;
    for (const option of choices.children) {
      option.querySelector(".picked-status")?.remove();
      const radio = option.querySelector("input"),
        id = radio.value;
      const hiddenByGrant = !model.local && !authorized(id);
      if (hiddenByGrant) other++;
      const keep = locked && radio.checked;
      option.hidden =
        !keep && ((hiddenByGrant && !expanded) || !matches(q, keywords(id)));
      radio.disabled = option.hidden || (locked && !radio.checked);
      if (!option.hidden) visible++;
      else if (radio.checked) radio.checked = false;
      option.title = [keywords(id), connection(id)[0]]
        .filter(Boolean)
        .join(" · ");
      option.querySelector(".avatar").replaceWith(markedAvatar(id));
    }
    toggle.textContent = tr(expanded ? "onlyGranted" : "moreTargets", {
      n: other,
    });
    toggle.hidden = !other;
    toggle.disabled = locked;
    toggle.setAttribute("aria-expanded", String(expanded));
    choices.hidden = !visible;
    choices.classList.toggle("solo", visible === 1 && !q && !expanded);
    const find = panel.querySelector(".find-computer");
    if (find) find.hidden = !q && visible <= 4;
    const current = choices.querySelector(":checked")?.value || "";
    update(current);
    if (!visible)
      hint.textContent = tr(q ? "noComputerMatches" : "noReadyTargets");
  }
  panel.append(choices, hint);
  panel.syncTargets = filter;
  filter();
  return panel;
}
function assign(a = "", t = null, initialStage = "draft", seed = null) {
  if (!model || preview || busy) return;
  const members = availableMachines();
  if (!members.length) {
    modal(
      tr("noComputers"),
      btn(
        tr("manageAll"),
        () => {
          dlg.close();
          go("machines");
        },
        "primary",
      ),
    );
    return;
  }
  if (a && (!machineById(a) || isArchived(a))) return error(tr("unavailable"));
  if (!a) {
    const candidates = members.filter(
      (m) => grouped(m) && (model.local || authorized(m.agent)),
    );
    if (candidates.length === 1 || (members.length <= 4 && model.local))
      a = candidates[0]?.agent || "";
  }
  const title = field(tr("taskName"), "title", "text", 140);
  title.lastChild.placeholder = tr("exampleTitle");
  title.lastChild.value = t?.title || seed?.title || "";
  const description = field(
    tr("description"),
    "detail",
    "textarea",
    4000,
    false,
  );
  description.lastChild.value = t?.detail || seed?.detail || "";
  description.lastChild.placeholder = tr("descriptionHint");
  const stage = field(tr("status"), "stage", "select");
  for (const k of ["draft", "working", "waiting", "blocked", "done"])
    stage.lastChild.add(new Option(status[k], k));
  stage.lastChild.value = t?.status || initialStage;
  const note = field(tr("privateNote"), "note", "textarea", 2000, false);
  note.lastChild.placeholder = tr("noteHint");
  note.lastChild.value = t?.note || "";
  const line = box(title, stage);
  line.classList.add("form-title");
  const f = el("form"),
    hint = el("small", "", "hint");
  if (seed) f.dataset.fromWriter = "true";
  const submit = el("button", "", "primary");
  const saveInstead = btn(tr("saveInstead"), () => save(true));
  const actions = box(
    btn(tr("cancel"), () => (t ? detail(t) : cancelDialog())),
    saveInstead,
    submit,
  );
  actions.classList.add("actions");
  const batch =
    !t && !seed?.local && hasFiles()
      ? attachmentPicker(submit, saveInstead)
      : null;
  let local;
  const choose = (id) => {
    local = !!t || !!seed?.local || !!model.local || (!!id && !cloudTarget(id));
    stage.hidden =
      note.hidden =
      stage.lastChild.disabled =
      note.lastChild.disabled =
        !local;
    submit.textContent = tr(
      t ? "saveChanges" : local ? "saveLocal" : "sendTask",
    );
    saveInstead.hidden = local;
    saveInstead.disabled = submit.disabled = !id;
    const help = !id
      ? "chooseTarget"
      : !local
        ? "dispatchHint"
        : !model.local && !cloudTarget(id)
          ? "localTargetHint"
          : "saveHint";
    hint.hidden = !id;
    hint.replaceChildren(icon(local ? "local" : "cloud"), tr(help));
    batch?.target(id);
  };
  f.append(assignmentPicker(a, choose), line, description, note);
  if (batch) f.append(batch.root);
  f.append(hint, actions);
  const save = (personal) => {
    if (busy || !f.reportValidity()) return;
    if (batch?.blocked() || (personal && batch?.selected())) return;
    if (!title.lastChild.value.trim()) {
      title.lastChild.focus();
      return error(tr("missingTitle"));
    }
    const data = Object.fromEntries(new FormData(f));
    if (!machineById(data.agent) || isArchived(data.agent))
      return error(tr("unavailable"));
    if (!personal && !cloudTarget(data.agent))
      return error(tr("localTargetHint"));
    send(
      {
        op: t ? "edit" : "assign",
        ...(t ? { id: t.id, version: t.version } : {}),
        ...data,
      },
      personal,
      batch?.selected() ? batch : null,
    );
  };
  f.onsubmit = (e) => {
    e.preventDefault();
    save(local);
  };
  // Typing Return in a title must not start an attachment transfer.
  title.lastChild.onkeydown = (e) => {
    if (
      e.key === "Enter" &&
      !e.isComposing &&
      (batch?.selected() ||
        scheduleRequest({ detail: description.lastChild.value }))
    ) {
      e.preventDefault();
      submit.focus();
    }
  };
  modal(tr(t ? "editLocal" : seed ? "advanced" : "newTask"), f);
  const checked = f.querySelector(".choices input:checked");
  checked?.closest("label").scrollIntoView({ block: "nearest" });
  (a
    ? title.lastChild
    : f.querySelector(".find-computer") || f.querySelector(".choices input")
  ).focus();
}
function changeStage(t, stage, note = t.note) {
  return send(
    {
      op: "edit",
      id: t.id,
      version: t.version,
      title: t.title,
      agent: t.agent,
      detail: t.detail,
      note,
      stage,
    },
    true,
  );
}
function historyEntry(h) {
  const entry = el("div", "", "entry");
  const actor = model.agents[h.who] || tr("owner");
  const by =
    h.personal && h.agent
      ? tr("ownerAgent", { name: model.agents[h.agent] })
      : actor;
  entry.append(
    el(
      "small",
      time(h.stamp) +
        " · " +
        by +
        " · " +
        eventName(h) +
        " · " +
        status[h.status],
    ),
  );
  if (h.title && h.title !== $("head").textContent)
    entry.append(el("p", h.title));
  if (h.note) entry.append(el("p", eventNote(h)));
  return entry;
}
function detail(t) {
  const params = { id: t.id, version: t.version };
  const meta = box(
    who(t.agent),
    tag(t),
    el("span", source(t), "source"),
    stamp(t.updated),
  );
  meta.classList.add("task-meta");
  modal(t.title, meta);
  if (t.detail) content.append(el("p", t.detail, "description"));
  const heading = needs(t)
    ? t.status === "blocked"
      ? tr("blocker")
      : tr("question")
    : t.personal
      ? tr("localProgress")
      : tr("latest");
  content.append(el("h3", heading), el("p", delivery(t), "example"));
  if (!t.personal && hasFiles()) {
    const files = el("section");
    files.id = "taskFiles";
    files.dataset.task = t.id;
    content.append(files);
    syncFileDialog();
  }
  if (preview) {
    content.append(el("small", tr("demoHint")));
  } else if (t.personal && isArchived(t.agent)) {
    content.append(
      el("small", tr(closed(t) ? "archiveDetail" : "archiveOpenWork")),
      btn(tr("restoreMachine"), () => archiveDialog(machineById(t.agent))),
    );
    if (!closed(t) && availableMachines().length)
      content.append(btn(tr("reassignLocal"), () => assign("", t), "primary"));
  } else if (t.personal) {
    if (!closed(t)) {
      const decision = needs(t);
      const entry = field(
        tr(decision ? "decision" : "addNote"),
        decision ? "decision" : "progress",
        "textarea",
        2000,
      );
      entry.lastChild.placeholder = tr(
        decision ? "decisionHint" : "newNoteHint",
      );
      const f = el("form");
      const action = decision
        ? "resume"
        : t.status === "draft"
          ? "startProgress"
          : "saveProgress";
      f.append(entry);
      if (!decision) f.append(el("small", tr("noteHelp")));
      f.append(el("button", tr(action), "primary"));
      f.onsubmit = (e) => {
        e.preventDefault();
        const value = entry.lastChild.value.trim();
        if (!value)
          return error(tr(decision ? "missingDecision" : "missingProgress"));
        if (value === t.note && t.status === "working")
          return error(tr("noChange"));
        changeStage(t, "working", value);
      };
      content.append(f);
    }
    content.append(
      box(
        btn(
          tr("editProgress"),
          () => assign(t.agent, t),
          closed(t) ? "primary" : "",
        ),
        btn(t.status === "done" ? tr("reopen") : tr("markDone"), () =>
          changeStage(t, t.status === "done" ? "draft" : "done"),
        ),
      ),
    );
    if (cloudTarget(t.agent) && !closed(t))
      content.append(
        btn(tr("assignTo", { name: model.agents[t.agent] }), () =>
          publishDialog(t),
        ),
      );
  } else if (t.ext) {
    content.append(el("small", tr("trackedHint")));
  } else if (needs(t)) {
    content.append(
      form(
        "reply",
        tr("sendReply"),
        params,
        field(tr("answer"), "answer", "textarea"),
      ),
    );
  }
  const entries = model.history.filter(
    (h) => h.task === t.id && !!h.personal === !!t.personal,
  );
  if (entries.length) {
    const fold = el("details", "", "log");
    fold.append(
      el("summary", tr("progressLog", { n: entries.length })),
      ...entries.map(historyEntry),
    );
    fold.open = page === "history" || !!query();
    content.append(fold);
  }
  if (preview || (t.personal && isArchived(t.agent))) return;
  if (t.personal) {
    content.append(
      btn(
        tr("deleteLocal"),
        () =>
          modal(
            tr("deleteTitle"),
            el("b", t.title),
            el("p", tr("deleteHelp")),
            box(
              btn(tr("cancel"), () => detail(t)),
              btn(
                tr("confirmDelete"),
                () => send({ op: "removeDraft", ...params }, true),
                "danger",
              ),
            ),
          ),
        "danger subtle",
      ),
    );
  } else if (!closed(t)) {
    content.append(
      btn(
        t.ext ? tr("stopTracking") : tr("cancelTask"),
        () => {
          if (confirm(tr("cancelHelp"))) send({ op: "cancel", ...params });
        },
        "danger subtle",
      ),
    );
  }
}

function grantSignature() {
  return JSON.stringify(
    availableMachines().map((m) => [
      m.agent,
      model.agents[m.agent],
      m.remote,
      m.cloudName,
      m.cloudVersion,
      model.connections.includes(m.agent),
      authorized(m.agent),
      model.expired.includes(m.agent),
      model.armed.find((x) => x.agent === m.agent)?.armed,
      model.requests.find((x) => x.agent === m.agent)?.id,
      model.authorizing?.find((x) => x.agent === m.agent)?.until,
      model.hooks.some((x) => x.agent === m.agent),
    ]),
  );
}
function updateSyncToggle(control) {
  const enabled = model.tracking.includes(control.dataset.syncAgent);
  control.setAttribute("aria-checked", String(enabled));
  const state = control.hasAttribute("aria-busy")
    ? "syncSaving"
    : enabled
      ? "syncOn"
      : "syncOff";
  control.querySelector(".sync-value").textContent = tr(state);
}
function syncToggle(agent) {
  const control = btn(
    "",
    async () => {
      if (busy || !control.isConnected || !authorized(agent)) return;
      const enabled = !model.tracking.includes(agent);
      control.setAttribute("aria-busy", "true");
      updateSyncToggle(control);
      const result = await send({ op: "track", agent, enabled });
      if (!control.isConnected || !model) return;
      control.removeAttribute("aria-busy");
      updateSyncToggle(control);
      if (result && model.tracking.includes(agent) !== enabled)
        error(tr("syncNotSaved"));
    },
    "sync-toggle",
  );
  control.dataset.syncAgent = agent;
  control.setAttribute("role", "switch");
  control.setAttribute(
    "aria-label",
    tr("syncFor", { name: model.agents[agent] }),
  );
  control.setAttribute("aria-describedby", "syncHelp");
  control.append(
    el("span", tr("syncExisting")),
    el("span", "", "sync-value"),
    el("span", "", "sync-track"),
  );
  updateSyncToggle(control);
  return control;
}
function syncAuthorizationDialogs() {
  if (!dlg.open) return;
  content.querySelector(".connection-settings")?.sync();
  // Permissions can change without a new OAuth grant. Keep focus and form drafts.
  for (const control of content.querySelectorAll(".sync-toggle"))
    updateSyncToggle(control);
  content.querySelector(".picker")?.syncTargets?.();
}
function setup(which) {
  if (!model) return;
  if (preview) {
    modal(
      tr("demoBoard"),
      el("p", tr("exitForSetup")),
      btn(tr("backToDesk"), demo, "primary"),
    );
    return;
  }
  if (model.local) {
    modal(
      tr("connections"),
      el("h3", offline ? tr("cloudPaused") : tr("localMode")),
      el("p", tr("localOnlyHelp")),
      el("h3", tr("files")),
      el("p", tr("localFileHelp")),
      el("h3", tr("enableCloud")),
      el("p", tr(offline ? "resumeCloud" : "firstDeploy")),
      ...(offline ? [] : [el("p", deploymentPrompt, "example")]),
      el("h3", tr("accessSetup")),
      el("p", tr("accessHelp"), "example"),
      el("small", tr("setupOnly")),
    );
    if (offline)
      content.append(
        btn(
          tr("signIn"),
          () => {
            dlg.close();
            login();
          },
          "primary",
        ),
      );
    return;
  }
  if (!which || !machineById(which) || isArchived(which)) {
    if (dlg.open) dlg.close();
    go("machines");
    return;
  }
  const machine = machineById(which);
  if (!machine.remote && model.multiMachine) return registerDialog(machine);
  if (model.expired.includes(which)) return reconnectDialog(machine);
  connectionSettings(which);
}

// Pairing is displayed only from the owner's current snapshot. Never persist
// a pairing ID or an OAuth code in preferences, URLs or copied instructions.
function pairingStage(a) {
  if (authorized(a)) return { step: "done" };
  const request = model.requests.find((r) => r.agent === a);
  if (request) return { step: "review", until: request.until, request };
  const finishing = model.authorizing?.find((r) => r.agent === a);
  if (finishing) return { step: "finishing", until: finishing.until };
  const open = model.armed.find((r) => r.agent === a);
  if (open) return { step: "connect", until: open.armed };
  return { step: "ready" };
}
function pairingCopy(label, value, source, compact = false) {
  const caption = tr(compact ? "copyValue" : label);
  const action = btn(
    caption,
    async () => {
      try {
        await navigator.clipboard.writeText(value);
        action.replaceChildren(icon("check"), tr("pathCopied"));
        setTimeout(() => action.replaceChildren(icon("copy"), caption), 1700);
      } catch {
        // Some WebKit configurations require copying from selected text.
        let text = source || action.parentElement?.nextElementSibling;
        if (!source && !text?.matches(".pair-manual-copy")) {
          text = el("textarea", "", "pair-manual-copy");
          text.readOnly = true;
          text.setAttribute("aria-label", tr(label));
          action.parentElement?.after(text);
        }
        text.value = value;
        text.select();
        error(tr("manualCopy"));
      }
    },
    "pair-copy",
  );
  if (compact) {
    action.title = tr(label);
    action.setAttribute("aria-label", tr(label));
  }
  action.prepend(icon("copy"));
  return action;
}
function connectionValue(label) {
  const value = el("input");
  value.readOnly = true;
  value.autocomplete = "off";
  value.spellcheck = false;
  value.setAttribute("aria-label", tr(label));
  value.onclick = () => value.select();
  return value;
}
function museClientField(compact = false) {
  const origin = model.origin;
  const row = el("div", "", "pair-client");
  const heading = el("div", "", "pair-address-heading");
  const label = el("b", tr(compact ? "clientLabel" : "museClientId"));
  if (compact) label.prepend(icon("idCard"));
  const value = connectionValue("museClientId");
  row.append(heading, value);
  async function load() {
    heading.replaceChildren(label, el("small", tr("loading")));
    value.hidden = true;
    try {
      const result = await api({}, "muse-client");
      if (!row.isConnected || !dlg.open || model?.origin !== origin) return;
      if (result.origin !== origin || !result.clientId) throw Error();
      value.value = result.clientId;
      value.hidden = false;
      heading.replaceChildren(label, pairingCopy("copyMuseClientId", value.value, value, compact));
    } catch {
      heading.replaceChildren(
        label,
        el("small", tr("museClientUnavailable")),
        btn(tr("retry"), load, "pair-copy"),
      );
    }
  }
  load();
  return row;
}
// Only the open pairing window selects a machine. All accounts use the same
// public endpoint, including machines whose IDs are unrelated to the provider.
function pairingGuide(provider, { connecting = false, paired = false, expanded = false } = {}) {
  if (!model.origin) return el("p", tr("noAddress"));
  const url = model.origin + "/mcp";
  const address = el("section", "", "pair-address");
  const heading = el("div", "", "pair-address-heading");
  if (paired) {
    const value = connectionValue("pairServerURL");
    value.value = url;
    const label = el("b", tr("mcpUrl"));
    label.prepend(icon("link"));
    const row = el("div", "", "pair-url");
    heading.append(label, pairingCopy("pairCopyURL", url, value, true));
    row.append(heading, value);
    address.append(row);
  } else {
    heading.append(el("b", tr("pairServerURL")), pairingCopy("pairCopyURL", url));
    address.append(heading, el("code", url));
  }
  const muse = provider === "muse";
  if (muse) address.append(museClientField(paired));
  const guide = el("div", "", "pair-guide");
  const { path, field } = connectorFields[provider];
  guide.append(el("b", path), el("p", tr("pairPaste", { field })));
  if (muse) {
    guide.append(el("p", tr("museClientHelp")), el("p", tr("museSignIn"), "muse-sign-in"));
  } else guide.append(el("small", tr("pairOAuth")));
  address.append(guide);
  if (paired) {
    const help = el("section", "", "pair-help");
    const title = el("div", "", "settings-heading");
    const toggle = btn(tr("pairingGuide"), () => reveal(guide.hidden), "guide-toggle");
    toggle.prepend(icon("book"));
    toggle.append(icon("down"));
    toggle.title = muse ? tr("museGuideTitle") : tr("pairGuideTitle", { app: providerNames[provider] });
    guide.id = "connectionGuide";
    toggle.setAttribute("aria-controls", guide.id);
    function reveal(open) {
      guide.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
    }
    reveal(expanded);
    guide.prepend(el("p", tr(muse ? "museAnother" : "pairAnother")));
    title.append(el("h3", tr("connectionData")), toggle);
    help.append(title, address);
    return help;
  }
  if (connecting) {
    const prompt = el("div", "", "pair-copies");
    prompt.append(
      el("span", tr("pairChat", { app: providerNames[provider] })),
      pairingCopy("pairCopyPrompt", assistantText.setup(url, provider)),
    );
    address.append(prompt);
  }
  return address;
}
function pairingFlow(m, state, interrupted, choose, manage) {
  const a = m.agent,
    name = model.agents[a],
    app = providerNames[m.provider],
    { step, until, request } = state;
  const flow = el("section", "", "pair-flow");
  flow.dataset.step = step;
  flow.dataset.machine = a;
  const who = box(avatar(a), el("strong", name));
  who.className = "pair-identity";
  if (m.cloudName && m.cloudName !== name)
    who.append(el("small", tr("matchCloud", { name: m.cloudName })));
  const progress = el("ol", "", "pair-steps");
  progress.setAttribute("aria-label", tr("newConnection"));
  const muse = m.provider === "muse";
  const steps = [
    ["ready", "pairStepOpen"],
    ["connect", "pairStepConnect"],
    ["review", "compareCode"],
  ];
  if (muse) steps.push(["finishing", "museFinishStep"]);
  const phase = steps.findIndex(([stage]) => stage === step);
  for (const [index, [, key]] of steps.entries()) {
    const past = phase < 0 || index < phase;
    const item = el("li", "", past ? "complete" : "");
    const dot = el("span", past ? "" : String(index + 1));
    if (past) dot.append(icon("check"));
    if (index === phase) item.setAttribute("aria-current", "step");
    item.append(dot, tr(key));
    progress.append(item);
  }
  const head = el("h3", "", "pair-title");
  head.setAttribute("role", "status");
  const body = el("div", "", "pair-body");
  body.append(head);
  const line = (key, args) => body.append(el("p", tr(key, args)));
  const actions = el("div", "", "pair-actions");
  const post = async (payload) => {
    if (busy || !flow.isConnected || !dlg.open) return;
    const now = pairingStage(a);
    if (
      now.step !== step ||
      now.until !== until ||
      now.request?.id !== request?.id ||
      (until && until <= Date.now())
    ) {
      await refresh(true);
      return;
    }
    $("warning").textContent = "";
    await send(payload);
  };
  let stop;
  if (step === "ready") {
    const other = availableMachines().find(
      (x) =>
        x.agent !== a &&
        x.provider === m.provider &&
        pairingStage(x.agent).until,
    );
    if (other) {
      head.textContent = tr("samePlatformBusy", { name: model.agents[other.agent] });
      actions.append(
        btn(tr("pairContinue", { name: model.agents[other.agent] }), () =>
          choose(other.agent),
        ),
      );
    } else if (!model.origin) head.textContent = tr("noAddress");
    else {
      head.textContent = tr(interrupted ? "pairEnded" : "pairFirst", { app });
      line(muse ? "museAccount" : "pairOneAccount", { name });
      body.append(pairingGuide(m.provider));
      if (m.provider === "grok") body.append(grokNotice("pairGrokOverview"));
      actions.append(
        btn(
          tr("openPairing"),
          () => post({ op: "arm", agent: a }),
          "primary open-pairing",
        ),
      );
    }
  } else if (step === "connect") {
    head.textContent = tr("pairConnectNow", { app });
    line("pairAppHelp", { name });
    body.append(pairingGuide(m.provider, { connecting: true }), el("small", tr("pairRetryHelp")));
    stop = btn(
      tr("closePairing"),
      () => post({ op: "closePairing", agent: a, armed: until }),
      "link",
    );
  } else if (step === "review") {
    head.textContent = tr("pairCheckNow");
    line("pairPageName", { name: (m.cloudName || name) + " · " + a.slice(0, 8) });
    const key = el("div", request.label, "pair-code");
    key.setAttribute("aria-label", tr("compareCode") + " " + request.label);
    body.append(key);
    line("checkBoth");
    if (muse) body.append(el("p", tr("museSignIn"), "muse-sign-in"));
    const detail = el("details", "", "pair-meta");
    detail.append(
      el("summary", tr("pairCallback")),
      el("code", request.callback),
    );
    body.append(detail);
    // Bind this click to the exact request displayed, even when the user
    // has two machines from the same service.
    actions.append(
      btn(
        tr("pairDeny"),
        () => post({ op: "closePairing", agent: a, id: request.id }),
        "decline-pairing",
      ),
      btn(
        tr("codesMatch"),
        () => post({ op: "approve", id: request.id }),
        "primary approve-pairing",
      ),
    );
  } else if (step === "finishing") {
    head.textContent = tr("pairFinishing");
    if (muse) {
      line("museSignIn");
      line("museWaitForGrant", { name });
    } else line("pairKeepPage", { app });
  } else {
    head.textContent = tr("pairComplete", { name });
    line("pairDoneHelp");
    const notified = model.hooks.some((h) => h.agent === a);
    if (!notified && m.provider === "grok") {
      body.append(grokNotice("grokSetup"));
      actions.append(btn(tr("pairLater"), () => manage(), "link"));
    } else if (!notified)
      body.append(el("small", tr(m.provider === "muse" ? "museSetup" : "pairNotifyNext")));
    const remaining = availableMachines().filter(
      (x) => x.provider === m.provider && x.remote && !model.connections.includes(x.agent),
    );
    if (remaining.length === 1 && pairingStage(remaining[0].agent).step === "ready") {
      const next = remaining[0].agent;
      actions.append(
        btn(tr("pairNext", { name: model.agents[next] }), () => choose(next), "pair-next"),
      );
    }
    actions.append(
      btn(
        tr(!notified && m.provider === "grok" ? "pairSetHook" : "pairManage"),
        () => manage(a, !notified && m.provider === "grok"),
        "primary",
      ),
    );
  }
  flow.append(who, progress, body);
  if (until) {
    flow.dataset.until = String(until);
    const clock = el("time", "", "pair-clock");
    clock.dateTime = new Date(until).toISOString();
    clock.title = time(until);
    const info = el("div", "", "pair-live");
    const reload = square("refresh", tr("refresh"), async () => {
      if (busy || loading) return;
      reload.classList.add("spinning");
      try {
        await refresh(true);
      } finally {
        reload.classList.remove("spinning");
      }
    });
    info.append(el("span", tr("pairAuto")), clock, reload);
    if (stop) info.append(stop);
    flow.append(info);
  }
  if (actions.childElementCount) flow.append(actions);
  return flow;
}

function connectionSettings(which) {
  // The directory owns selection. This sheet only manages a single ID,
  // even when multiple accounts have the same provider and display name.
  const root = el("section", "", "connection-settings");
  const notice = el("div", "", "pair-notices");
  const overview = el("section", "", "connection-overview");
  const detail = el("section", "", "pair-detail");
  root.append(notice, overview, detail);
  modal(tr("connections"), root);
  const granted = el("section", "", "granted-machines");
  const footer = el("footer", "", "device-access");
  const sessionInfo = el("small", "", "connection-session");
  const sessionText = el("span");
  sessionInfo.append(icon("shield"), sessionText);
  const revoke = btn(tr("revoke"), () => {
    const agent = focused;
    if (!agent || selected || !model.connections.includes(agent)) return;
    if (confirm(tr("confirmRevoke", { name: model.agents[agent] })))
      send({ op: "revoke", agent });
  }, "disconnect");
  footer.append(sessionInfo, revoke);
  overview.append(granted, footer);

  let focused = "", selected = "", signature = "", lastPoll = 0;
  function choose(a) {
    selected = a;
    detail.replaceChildren();
    show();
  }
  function manage(a, showNotifications = false) {
    if (!a) return dlg.close();
    focused = a;
    selected = "";
    detail.replaceChildren();
    show();
    const notifications = granted.querySelector(".notification-settings");
    if (showNotifications && notifications) {
      notifications.open = true;
      notifications.querySelector("summary").focus();
    }
  }
  function show() {
    overview.hidden = !!selected;
    detail.hidden = !selected;
    $("head").textContent = tr(selected ? "newConnection" : "connections");
    $("warning").textContent = "";
    dlg.scrollTop = 0;
    sync(true);
  }
  function sync(force = false) {
    const next = focused + ":" + model.origin + ":" + grantSignature();
    const expires = model.sessionUntil && new Date(model.sessionUntil).toLocaleString(locale(), {
      year: "numeric", month: "numeric", day: "numeric",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    });
    sessionText.textContent = expires ? tr("verifiedUntil", { time: expires }) : tr("signedIn");
    sessionInfo.title = expires ? tr("sessionHelp", { time: expires }) : tr("signedIn");
    revoke.hidden = !model.connections.includes(focused);
    if (!force && next === signature) return;
    if (next !== signature) {
      signature = next;
      if (focused) {
        const m = machineById(focused);
        if (!m || m.archived || (m.remote && !model.connections.includes(focused))) {
          // A revoked connection must lose its switch and any webhook draft.
          granted.replaceChildren();
          focused = "";
          if (!selected) return dlg.close();
        } else connectionRow(granted, m);
      }
    }
    if (selected && !cloudTarget(selected))
      return focused ? manage(focused) : dlg.close();
    notice.replaceChildren();
    for (const m of availableMachines()) {
      const a = m.agent;
      if (a === selected || !pairingStage(a).until) continue;
      const button = btn("", () => choose(a), "pair-resume");
      button.append(
        avatar(a),
        computerLabel(a),
        el("span", connection(a)[0]),
        icon("arrow"),
      );
      notice.append(button);
    }
    if (selected) {
      const old = detail.querySelector(".pair-flow");
      const state = pairingStage(selected);
      const ended =
        old && old.dataset.until && Number(old.dataset.until) <= Date.now();
      const topChanged = !old || old.dataset.step !== state.step;
      const flow = pairingFlow(machineById(selected), state, ended, choose, manage);
      detail.replaceChildren(flow);
      if (focused) {
        const back = btn(model.agents[focused], () => manage(focused), "link pair-back");
        back.prepend(icon("back"));
        detail.prepend(back);
      }
      if (topChanged) dlg.scrollTop = 0;
    }
    root.tick();
  }
  root.sync = sync;
  root.tick = () => {
    const flow = detail.querySelector(".pair-flow[data-until]");
    const now = Date.now();
    if (flow) {
      const left = Math.max(
        0,
        Math.ceil((Number(flow.dataset.until) - now) / 1000),
      );
      const mmss = [Math.floor(left / 60), left % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":");
      flow.querySelector("time").textContent = left ? mmss : tr("pairTimedOut");
      flow.querySelector(".pair-live span").textContent = reconnecting
        ? tr("reconnecting")
        : tr("pairAuto");
      if (!left)
        for (const button of flow.querySelectorAll("button:not(.square)"))
          button.disabled = true;
    }
    // Only poll faster while waiting for a real handoff in this dialog.
    if (
      (flow || notice.childElementCount) &&
      !reconnecting &&
      !busy &&
      !loading &&
      !document.hidden &&
      now - Math.max(lastRefresh || 0, lastPoll) >= 2500
    ) {
      lastPoll = now;
      refresh();
    }
  };
  if (cloudTarget(which) && !authorized(which) && !model.expired.includes(which))
    choose(which);
  else manage(which);
}

function grokNotice(key) {
  const note = el("div", "", "hook-note");
  note.append(el("b", tr("hookOptional")), el("span", tr(key)));
  return note;
}

function grokSettings(agent, enabled) {
  const section = el("section", "", "hook-setup");
  const step = (n, title, text) => {
    const part = el("div", "", "hook-step");
    part.append(el("span", n), el("b", tr(title)), el("p", tr(text)));
    return part;
  };
  const url = field(tr("routineUrl"), "url", "url", 2500);
  const key = field(tr("hookKey"), "secret", "password", 1000);
  url.lastChild.placeholder = "https://…";
  url.lastChild.spellcheck = false;
  key.lastChild.autocomplete = "off";
  const f = form("grok", tr("saveGrok"), { agent }, url, key);
  f.classList.add("hook-form");
  f.dataset.machine = agent;
  f.onsubmit = (event) => {
    event.preventDefault();
    if (busy || !dlg.open || !f.isConnected || !authorized(agent)) return;
    const secret = key.lastChild.value.trim().replace(/^Bearer\s+/i, "");
    send({ op: "grok", agent, url: url.lastChild.value.trim(), secret });
  };
  const privacy = el("small", tr("hookHelp"));
  if (enabled) {
    const edit = el("details", "", "hook-edit");
    edit.append(
      el("summary", tr("hookEdit")),
      el("p", tr("hookUpdateHint")),
      f,
      privacy,
    );
    const copy = el("div", "", "pair-copies");
    copy.append(pairingCopy("hookRuleCopy", grokRunRule));
    section.append(
      el("p", tr("hookSaved")),
      el("small", tr("hookRuleHelp")),
      copy,
      edit,
    );
  } else {
    const first = step("1", "hookSetupTitle", "hookSetupBody");
    const copy = el("div", "", "pair-copies");
    copy.append(pairingCopy("pairHookCopy", assistantText.routine));
    first.append(copy);
    const second = step("2", "hookFieldsTitle", "hookFieldsHelp");
    second.append(f, privacy);
    section.append(grokNotice("grokSetup"), first, second);
  }
  return section;
}

function settingsDisclosure(type, symbol, text, old, hint) {
  const details = el("details", "", type);
  details.open = !!old?.querySelector("." + type + "[open]");
  const summary = el("summary");
  summary.append(icon(symbol), el("span", tr(text)));
  if (hint) summary.append(hint);
  summary.append(icon("arrow"));
  details.append(summary);
  return details;
}

function connectionRow(granted, m) {
  const a = m.agent;
  const paired = authorized(a);
  const old = granted.querySelector(".grant-row");
  const same = old?.dataset.machine === a;
  const focus = document.activeElement;
  const [state, kind] = connection(a);
  const status = el("span", state, "connection " + kind);
  status.dataset.agent = a;
  const d = el("section", "", "grant-row");
  d.dataset.machine = a;
  const summary = el("div", "", "connection-identity");
  if (paired) {
    status.title = tr("grantHint");
    status.classList.add("split");
    setContact(status, a, state);
  }
  const notified = model.hooks.some((h) => h.agent === a);
  const label = el("span", "", "connection-name");
  label.append(computerLabel(a, "b"));
  const provider = providerNames[m.provider];
  const context = [model.agents[a] !== provider && provider, m.project].filter(Boolean);
  if (context.length) label.append(el("small", context.join(" · "), "cut"));
  summary.append(avatar(a), label, status);
  summary.title = model.agents[a];
  d.append(summary);
  if (!m.remote) {
    d.append(el("p", tr(model.multiMachine ? "localTargetHint" : "requiresUpgrade")));
    if (model.multiMachine)
      d.append(btn(tr("registerMachine"), () => registerDialog(m), "primary"));
    granted.replaceChildren(d);
    return;
  }
  const previous = same ? old : null;
  const settings = el("section", "", "connection-options");
  if (paired) {
    d.append(pairingGuide(m.provider, {
      paired: true,
      expanded: !!previous?.querySelector('.guide-toggle[aria-expanded="true"]'),
    }));
    const sync = el("div", "", "sync-setting");
    const syncHelp = el("small", "", "sync-help");
    syncHelp.id = "syncHelp";
    syncHelp.append(tr("syncHelp"), el("span", tr("syncScope")));
    sync.append(syncToggle(a), syncHelp);
    settings.append(sync);
  }
  if (paired || notified) {
    const instant = ["grok", "dot"].includes(m.provider) || notified;
    const hint = instant && el("span", tr(notified ? "hookOn" : "hookOff"), "hook-status");
    if (hint) hint.dataset.configured = String(notified);
    const notifications = settingsDisclosure(
      "notification-settings", instant ? "todo" : "clock",
      instant ? "instantNotice" : "autoPickup", previous, hint,
    );
    if (paired && m.provider === "grok")
      notifications.append(grokSettings(a, notified));
    else if (paired && !notified) {
      const instructions = { muse: "museSetup", duet: "duetSetup", dot: "dotSetup" };
      if (instructions[m.provider])
        notifications.append(el("p", tr(instructions[m.provider])));
    }
    if (notified)
      notifications.append(btn(tr("removeHook"), () => {
        if (m.provider !== "grok" || confirm(tr("hookRemoveConfirm")))
          send({ op: "unhook", agent: a });
      }));
    settings.append(notifications);
  }
  if (paired) {
    const help = settingsDisclosure("connection-help", "document", "commonRules", previous);
    const commonCopy = el("div", "", "pair-copies");
    commonCopy.append(pairingCopy("copyCommon", assistantText.common));
    help.append(el("p", tr("instructions")), commonCopy);
    settings.append(help);
  }
  if (m.cloudName && m.name !== m.cloudName) {
    const cloud = el("div", "", "connection-cloud");
    cloud.append(icon("cloud"), el("span", tr("cloudLabel")), el("span", m.cloudName, "cloud-value"));
    if (m.cloudVersion)
      cloud.append(btn(tr("renameCloud"), () => registerDialog(m)));
    settings.append(cloud);
  }
  if (settings.childElementCount) {
    const group = el("section", "", "settings-group");
    group.append(el("h3", tr("connectionOptions")), settings);
    d.append(group);
  }
  if (model.expired.includes(a)) d.append(el("p", tr("revokeFirst"), "expired-help"));
  // Keep an unfinished webhook draft in memory only for the same live grant.
  const form = paired && same && old.querySelector(".hook-form");
  if (form && !!old.querySelector(".hook-edit") === !!d.querySelector(".hook-edit")) {
    if (old.querySelector(".hook-edit")?.open)
      d.querySelector(".hook-edit").open = true;
    d.querySelector(".hook-form")?.replaceWith(form);
  }
  granted.replaceChildren(d);
  if (focus?.isConnected && granted.contains(focus))
    focus.focus({ preventScroll: true });
}

// File objects live only in the open dialog. Both send paths use this picker.
function publishDialog(t) {
  const submit = btn(
    tr("confirmSend", { name: model.agents[t.agent] }),
    () => {
      if (!cloudTarget(t.agent)) return error(tr("unavailable"));
      if (batch?.blocked()) return;
      send(
        { op: "publishDraft", id: t.id, version: t.version },
        false,
        batch?.selected() ? batch : null,
      );
    },
    "primary",
  );
  const batch = hasFiles() ? attachmentPicker(submit) : null;
  const actions = box(
    btn(tr("back"), () => (busy ? cancelDialog() : detail(t))),
    submit,
  );
  actions.classList.add("actions");
  modal(
    tr("sendTask"),
    el("b", t.title),
    el("p", t.detail),
    ...(batch ? [batch.root] : []),
    el("p", tr("publishHelp"), "example"),
    actions,
  );
  batch?.target(t.agent);
}
for (const event of ["dragover", "drop"]) {
  document.addEventListener(event, (e) => {
    if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
  });
}
function attachmentProblem(file, maxFile) {
  if (!file.size || file.size > maxFile)
    return tr("invalidSize", { n: fileSize(maxFile) });
  const name = file.name.trim().normalize("NFC");
  if (
    !name ||
    name.startsWith(".") ||
    file.name.length > 175 ||
    new TextEncoder().encode(name).length > 200 ||
    /[\\/\u0000-\u001f\u007f:\u202a-\u202e\u2066-\u2069]/u.test(name)
  )
    return tr("invalidFilename");
  return "";
}
async function inputDigest(file) {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(hash), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
async function uploadInput(file, digest) {
  const response = await fetch("/files/input", {
    method: "POST",
    headers: {
      "X-Hub": session,
      "X-File-Name": encodeURIComponent(file.name),
      "X-File-SHA256": digest,
      "Content-Type": "application/octet-stream",
    },
    body: file,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.ok || !body.file?.id)
    throw Object.assign(Error(body.error || tr("uploadFailed")), {
      code: response.status,
    });
  return body.file;
}
function attachmentPicker(submit, saveInstead, inline = null) {
  const root = el("section", "", "attachment-picker");
  const generation = fileSession;
  const items = [];
  let agent = "",
    phase = "",
    failure = "",
    rejection = "",
    stopping = false,
    disposed = false;
  // The existing assign API treats draft as a stable retry key. A published
  // local task already has its own ID, read by the local service.
  const dispatchId = crypto.randomUUID();
  const maxFile = Math.min(100000000, model.storage.maxFile);
  const input = el("input");
  input.type = "file";
  input.multiple = true;
  input.hidden = true;
  const drop = btn("", () => input.click(), "drop-files");
  drop.append(
    icon("upload"),
    el("b", tr("chooseFiles")),
    el("small", tr("fileLimits", { n: fileSize(maxFile) })),
  );
  const summary = el("small", "", "attachment-summary"),
    queue = el("div", "", "file-queue");
  const notice = el("div", "", "file-notice");
  notice.setAttribute("role", "status");
  root.append(input, drop, queue, summary, notice);
  const selected = () => items.length > 0;
  const available = () =>
    generation === fileSession && !disposed && canAttach(agent);
  const staged = (item) => item.remote && item.remote.expires > Date.now();
  const total = (rows) => rows.reduce((n, x) => n + x.file.size, 0);
  function problem() {
    if (rejection) return rejection;
    if (!selected()) return "";
    if (!available()) return tr("attachRequiresCloud");
    const remaining = Math.max(0, model.storage.limit - model.storage.used);
    const needed = total(items.filter((x) => !staged(x)));
    if (needed > remaining)
      return tr("quotaShort", {
        need: fileSize(needed),
        left: fileSize(remaining),
      });
    return "";
  }
  function update() {
    const ready = available(),
      locked = selected() || !!rejection;
    root.hidden = !agent && !locked;
    drop.hidden = !ready;
    drop.disabled = input.disabled = !ready || !!phase;
    const reason = problem();
    const actions = submit.closest(".actions");
    const cancel = actions?.firstElementChild;
    if (cancel) {
      cancel.textContent = tr(
        phase === "upload" ? "stopUpload" : saveInstead ? "cancel" : "back",
      );
      cancel.disabled = stopping || phase === "binding" || phase === "sent";
      cancel.classList.toggle("stop-upload", phase === "upload");
    }
    if (ready && !inline)
      submit.textContent =
        failure && selected()
          ? tr("retryFiles")
          : saveInstead
            ? tr("sendTask")
            : tr("confirmSend", { name: model.agents[agent] });
    if (!inline) submit.disabled = !agent || !!reason || !!phase;
    if (saveInstead) saveInstead.disabled = !agent || locked || !!phase;
    const form = root.closest("form");
    if (form) {
      const other = form.querySelector(".other-targets");
      if (other) other.disabled = locked;
      for (const part of form.children)
        if (part !== actions) part.inert = !!phase;
      for (const radio of form.querySelectorAll(".choices input"))
        radio.disabled =
          radio.closest("label").hidden || (locked && !radio.checked);
      const find = form.querySelector(".find-computer");
      if (find) find.disabled = locked;
    }
    summary.hidden = !!reason;
    summary.textContent = !ready
      ? tr("attachRequiresCloud")
      : !selected()
        ? tr("beforeSend")
        : tr(saveInstead || inline ? "selectedFiles" : "selectedDraft", {
            n: items.length,
            size: fileSize(total(items)),
          });
    notice.replaceChildren();
    if (reason || failure) notice.append(el("span", reason || failure));
    if (rejection)
      notice.append(
        btn(
          tr("ackFiles"),
          () => {
            rejection = "";
            update();
          },
          "link",
        ),
      );
    if (phase)
      notice.append(
        el(
          "b",
          tr(
            stopping
              ? "stopping"
              : phase === "binding"
                ? "bindingFiles"
                : "sendingFiles",
            { i: items.filter(staged).length, n: items.length },
          ),
        ),
      );
    notice.hidden = !notice.childElementCount;
    queue.replaceChildren();
    for (const item of items) {
      const name = el("span", item.file.name, "cut");
      name.title = item.file.name;
      const state = el("small", tr(staged(item) ? "staged" : item.state));
      const size = el("small", fileSize(item.file.size));
      const row = inline
        ? box(fileBadge(item.file.name), name, size, state)
        : box(icon("attachment"), name, size, state);
      if (inline && item.state === "onMac" && !staged(item)) {
        const ext = item.file.name.match(/\.([a-z0-9]{1,6})$/i)?.[1];
        if (ext) size.prepend(ext.toUpperCase() + " · ");
        state.hidden = true;
      }
      row.classList.add("queued-file");
      if (item.state === "fileFailed") row.classList.add("failed");
      const remove = square(
        "close",
        tr("removeFile", { name: item.file.name }),
        () => {
          if (busy) return;
          items.splice(items.indexOf(item), 1);
          failure = "";
          if (item.remote) discard([item.remote.id]);
          update();
        },
      );
      remove.disabled = !!phase;
      row.append(remove);
      queue.append(row);
    }
    queue.hidden = !items.length;
    if (inline) {
      root.hidden = !locked && !notice.childElementCount;
      summary.hidden = !!reason || !selected() || !!phase;
      summary.title = tr("selectedFiles", {
        n: items.length,
        size: fileSize(total(items)),
      });
      summary.textContent = tr("queuedTotal", {
        n: items.length,
        size: fileSize(total(items)),
      });
      drop.hidden = true;
      inline({ locked, phase, stopping, failed: !!failure, blocked: !!reason });
    }
    queue.children[
      items.findIndex(
        (item) =>
          item.state === "uploading" ||
          item.state === "hashing" ||
          item.state === "fileFailed",
      )
    ]?.scrollIntoView({ block: "nearest" });
  }
  function add(files) {
    if (!available() || busy || !files.length) return;
    rejection = files.length + items.length > 32 ? tr("tooManyFiles") : "";
    if (!rejection) {
      for (const f of files) {
        const invalid = attachmentProblem(f, maxFile);
        if (invalid) {
          rejection = tr("rejectedFile", { name: f.name, why: invalid });
          break;
        }
      }
    }
    if (!rejection)
      for (const file of files) items.push({ file, state: "onMac" });
    failure = "";
    update();
  }
  input.onchange = () => {
    add(Array.from(input.files));
    input.value = "";
  };
  drop.ondragover = (e) => {
    if (!available() || busy) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    drop.classList.add("receiving");
  };
  drop.ondragleave = () => drop.classList.remove("receiving");
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove("receiving");
    add(Array.from(e.dataTransfer.files));
  };
  async function discard(ids) {
    if (!ids.length || generation !== fileSession || !hasFiles()) return;
    let failed = false;
    for (const id of ids) {
      if (generation !== fileSession || !hasFiles()) return;
      try {
        await api({ op: "discard_input", id });
      } catch (e) {
        if (generation !== fileSession) return;
        if (e.code === 401) return localOnly(e.message);
        failed = true;
      }
    }
    if (generation !== fileSession) return;
    if (failed) error(tr("discardFailed"));
    await refresh(true, true);
  }
  root.dispose = () => {
    if (disposed) return;
    disposed = true;
    if (phase !== "sent") discard(items.filter(staged).map((x) => x.remote.id));
    items.length = 0;
    input.value = "";
  };
  root.updateAvailability = update;
  root.requestStop = () => {
    if (phase === "upload") {
      stopping = true;
      update();
    }
  };
  function checkTarget(body) {
    if (
      stopping ||
      !available() ||
      !root.isConnected ||
      (inline ? page !== "write" || !!query() : !dlg.open) ||
      (body.op === "assign" && body.agent !== agent)
    )
      throw Error(tr("attachRequiresCloud"));
    if (
      body.op === "publishDraft" &&
      !model.tasks.some(
        (t) =>
          t.personal &&
          t.id === body.id &&
          t.version === body.version &&
          t.agent === agent &&
          !closed(t),
      )
    )
      throw Error(tr("unavailable"));
  }
  return {
    root,
    selected,
    add,
    dispatchId,
    target(id) {
      agent = id;
      update();
    },
    blocked() {
      update();
      return !!problem();
    },
    async submit(body) {
      checkTarget(body);
      if (!selected() || problem())
        throw Error(problem() || tr("uploadFailed"));
      phase = "upload";
      failure = "";
      for (const item of items) {
        if (staged(item)) continue;
        item.state = "hashing";
        update();
        try {
          const digest = await inputDigest(item.file);
          checkTarget(body);
          item.state = "uploading";
          update();
          item.remote = await uploadInput(item.file, digest);
          checkTarget(body);
        } catch (e) {
          item.state = "fileFailed";
          throw e;
        }
      }
      checkTarget(body);
      if (!items.every(staged)) throw Error(tr("stagedExpired"));
      phase = "binding";
      update();
      const input_ids = items.map((x) => x.remote.id);
      const draft = body.op === "assign" ? body.draft || dispatchId : body.id;
      try {
        const result = await api({
          ...body,
          ...(body.op === "assign" ? { draft } : {}),
          input_ids,
        });
        if (!result.ok) throw Error(tr("sendUncertain"));
        phase = "sent";
        return result;
      } catch (e) {
        if (e.code === 401) throw e;
        // If a response was lost, reconcile by the stable task ID. Never
        // reissue the send automatically or attempt to bind only some files.
        await refresh(true, true);
        if (generation !== fileSession) throw e;
        const task = fileTask("local-" + draft);
        if (
          task &&
          task.agent === agent &&
          task.title === body.title?.trim() &&
          body.op === "assign"
        ) {
          phase = "sent";
          return { ok: true };
        }
        if (
          task &&
          body.op === "publishDraft" &&
          !model.tasks.some((t) => t.personal && t.id === body.id)
        ) {
          phase = "sent";
          return { ok: true };
        }
        throw e;
      }
    },
    disposed: () => disposed,
    failed(e) {
      const duringUpload = phase === "upload";
      phase = "";
      if (stopping) {
        root.dispose();
        if (!inline) dlg.close();
        return;
      }
      failure = localizeError(e.message || tr("uploadFailed"));
      if (!duringUpload) failure += " " + tr("sendUncertain");
      update();
      notice.scrollIntoView({ block: "nearest" });
      if (duringUpload) refresh(true, true);
    },
  };
}

// One in-memory composer survives navigation and polling. It never stores a
// File, a reply, or the selected recipient in persistent browser storage.
let draftAgent = "",
  draftLocal = false,
  draftLost = false,
  draftBatch = null,
  draftTransfer = {},
  quickSending = false,
  dispatchKey = "",
  menuSignature = "";
const promptBox = $("prompt");
const hasDraft = () =>
  !!(promptBox.value || draftTransfer.locked || draftSchedule);
const hasUnsentText = () => hasDraft() || replyDrafts.size > 0;
const localDraft = () => !!model?.local || draftLocal;
const eligible = (id, local = localDraft()) =>
  !!id && !!machineById(id) && !isArchived(id) && (local || authorized(id));
function resetWriter() {
  draftSchedule = null;
  showSchedulePrompt(null);
  draftBatch?.root.dispose();
  draftBatch = null;
  draftTransfer = {};
  dispatchKey = "";
  draftAgent = "";
  draftLost = draftLocal = false;
  promptBox.value = "";
  $("draftFiles").replaceChildren();
}
function openWriter(target = "", local = false) {
  if (!model || preview || dlg.open || busy) return;
  closeRecipient();
  const kept = hasDraft();
  if (!kept && target) {
    draftLocal = local || !!model.local;
    draftAgent = eligible(target, draftLocal) ? target : "";
    draftLost = !draftAgent;
  }
  go("write");
  promptBox.focus({ preventScroll: true });
  if (kept && target && (target !== draftAgent || local !== localDraft()))
    error(tr("priorDraft"));
}
function autosize(input) {
  if (!input.clientWidth) return;
  const top = window.scrollY,
    offset = input.scrollTop;
  // Measure at the actual line width. WebKit can round the scaled line
  // height by one CSS pixel, which should never create a scrollbar.
  input.style.overflowY = "hidden";
  input.style.height = "auto";
  if (input.value && input.scrollHeight > input.clientHeight + 1) {
    input.style.height = input.scrollHeight + 1 + "px";
    if (input.scrollHeight > input.clientHeight + 1) {
      input.style.overflowY = "auto";
      input.scrollTop = offset;
    }
  }
  if (window.scrollY !== top) window.scrollTo(0, top);
}
// Collapsing the sidebar changes the available width without a window resize.
const composerWidths = new WeakMap();
const composerObserver = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) {
    if (contentRect.width === composerWidths.get(target)) continue;
    composerWidths.set(target, contentRect.width);
    if (contentRect.width) autosize(target);
  }
});
for (const editor of [promptBox, $("quickReply")])
  composerObserver.observe(editor);
function lockChat(flag) {
  quickSending = flag;
  $("prompt").readOnly = $("quickReply").readOnly = flag;
  $("query").disabled = flag || !model;
  $("sendReply").disabled = $("sendQuick").disabled = flag;
  // The stop button must remain available during multi-file transfer.
  for (const node of document.querySelectorAll(
    "aside,main>header,#pairs,#login,#fileSummary,#highlights,#turnActions",
  ))
    node.inert = flag;
  $("composeBox").setAttribute("aria-busy", String(flag));
  if (flag && page === "write") updateWriterControls();
}
function chooseDraft(id, local) {
  if (quickSending || draftTransfer.locked || !eligible(id, local)) return;
  draftAgent = id;
  draftLocal = local;
  draftLost = false;
  closeRecipient();
  renderWriter();
  promptBox.focus({ preventScroll: true });
}
function closeRecipient(restore = false) {
  $("recipientMenu").hidden = true;
  $("recipientMenu").replaceChildren();
  $("recipient").setAttribute("aria-expanded", "false");
  if (restore) $("recipient").focus({ preventScroll: true });
}
function menuPosition() {
  const menu = $("recipientMenu");
  if (menu.hidden) return;
  const rect = $("recipient").getBoundingClientRect();
  const below = innerHeight - rect.bottom - 16,
    above = rect.top - 16;
  const aboveBest =
    above > below && below < Math.min(330, menu.scrollHeight + 12);
  menu.style.maxHeight = Math.max(110, aboveBest ? above : below) + "px";
  menu.style.left =
    Math.max(8, Math.min(rect.left - 12, innerWidth - menu.offsetWidth - 10)) +
    "px";
  menu.style.top =
    (aboveBest ? rect.top - menu.offsetHeight - 7 : rect.bottom + 7) + "px";
}
function showRecipients(local = localDraft()) {
  if (busy || draftTransfer.locked || page !== "write" || query()) return;
  const menu = $("recipientMenu");
  menu.replaceChildren();
  menu.hidden = false;
  $("recipient").setAttribute("aria-expanded", "true");
  menuSignature = grantSignature() + language;
  const options = availableMachines().filter((m) => eligible(m.agent, local));
  if (!model.local) {
    const choices = segmented(
      [
        ["send", tr("remoteDestination")],
        ["local", tr("localDestination")],
      ],
      local ? "local" : "send",
      (v) => showRecipients(v === "local"),
    );
    menu.append(choices);
  } else menu.append(el("strong", tr("chooseLocal")));
  const list = el("div", "", "recipient-list");
  const search = el("input");
  search.type = "search";
  search.autocomplete = "off";
  search.placeholder = tr("findComputer");
  search.setAttribute("aria-label", tr("findComputer"));
  if (options.length > 4) menu.append(search);
  menu.append(list);
  const load = () => {
    const filter = search.value.trim().toLowerCase();
    list.replaceChildren();
    for (const m of options) {
      if (!matches(filter, deviceText(m))) continue;
      const a = m.agent;
      const pick = btn("", () => chooseDraft(a, local), "recipient-option");
      pick.dataset.agent = a;
      const name = el("span");
      const meta = [
        m.project,
        model.roles[a] || (local ? tr("local") : connection(a)[0]),
      ]
        .filter(Boolean)
        .join(" · ");
      name.append(computerLabel(a, "b"), el("small", meta, "cut"));
      pick.title = deviceText(m) + " · " + meta;
      pick.append(local ? avatar(a) : markedAvatar(a), name);
      const selected = local === localDraft() && draftAgent === a;
      pick.setAttribute("aria-pressed", String(selected));
      if (selected) pick.append(icon("check"));
      list.append(pick);
    }
    if (!list.childElementCount)
      list.append(
        el(
          "small",
          tr(
            filter ? "noComputerMatches" : local ? "noComputers" : "grantEmpty",
          ),
        ),
      );
    menuPosition();
  };
  search.oninput = load;
  const manage = btn(
    tr("machines"),
    () => {
      closeRecipient();
      go("machines");
    },
    "manage-targets",
  );
  manage.prepend(icon("computers"));
  menu.append(manage);
  load();
  (options.length > 4
    ? search
    : list.querySelector('[aria-pressed="true"]') ||
      list.querySelector("button") ||
      manage
  ).focus({ preventScroll: true });
}
$("recipient").onclick = () =>
  $("recipientMenu").hidden ? showRecipients() : closeRecipient(true);
$("recipientMenu").onkeydown = (e) => {
  if (e.isComposing) return;
  const picks = [...$("recipientMenu").querySelectorAll(".recipient-option")];
  if (e.key === "Enter" && e.target.tagName === "INPUT" && picks.length === 1) {
    e.preventDefault();
    picks[0].click();
  }
  if (!picks.length || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
  e.preventDefault();
  const up = e.key === "ArrowUp",
    i = picks.indexOf(document.activeElement);
  picks[
    i < 0
      ? up
        ? picks.length - 1
        : 0
      : (i + (up ? -1 : 1) + picks.length) % picks.length
  ].focus();
};
for (const event of ["pointerdown", "focusin"])
  document.addEventListener(event, (e) => {
    if (
      !$("recipientMenu").hidden &&
      !e.target.closest("#recipient,#recipientMenu")
    )
      closeRecipient();
  });
window.addEventListener("resize", () => {
  autosize(promptBox);
  autosize($("quickReply"));
  menuPosition();
});
window.addEventListener("scroll", menuPosition, { passive: true });
function setLabel(button, title) {
  button.title = title;
  button.setAttribute("aria-label", title);
}
function updateWriterControls() {
  const local = localDraft(),
    ok = eligible(draftAgent),
    locked = !!draftTransfer.locked,
    files = !!draftBatch?.selected(),
    hasAccess = ok && !local && canAttach(draftAgent);
  const send = $("sendQuick"),
    plus = $("attach"),
    stop = $("stopQuick");
  const value = promptBox.value;
  const scheduled = draftSchedule ? withSchedule(taskParts(value)) : null;
  const scheduleLong = !!scheduled && scheduled.detail.length > 4000;
  showSchedulePrompt(scheduled);
  const tooLong = value.length > 4000 || scheduleLong;
  updatePlanTools();
  const confirm = !!draftSchedule && !local && ok;
  const label = local
    ? tr("quickSave")
    : ok
      ? tr("quickSend", { name: model.agents[draftAgent] })
      : tr("jumpTo");
  setLabel(
    send,
    files || confirm
      ? tr(draftTransfer.failed ? "retryFiles" : "sendTask")
      : label,
  );
  send.replaceChildren(icon("up"));
  if (files || confirm)
    send.prepend(tr(draftTransfer.failed ? "retryFiles" : "sendTask"));
  send.classList.toggle("with-files", files || confirm);
  send.disabled = !!(
    quickSending ||
    !value.trim() ||
    tooLong ||
    draftTransfer.blocked ||
    (files && !hasAccess)
  );
  $("recipient").disabled = quickSending || locked;
  $("advanced").disabled = quickSending || locked || tooLong;
  setLabel($("advanced"), tr("advanced"));
  stop.hidden = draftTransfer.phase !== "upload";
  stop.disabled = !!draftTransfer.stopping;
  plus.hidden =
    local ||
    !hasFiles() ||
    (!draftAgent && !overviewMachines().length) ||
    (!!draftAgent && !hasAccess);
  plus.disabled = quickSending;
  setLabel(plus, tr(ok ? "attach" : "pairedOnly"));
  const count = Math.max(value.length, scheduled?.detail.length || 0);
  $("charLimit").hidden = count < 3500;
  $("charLimit").textContent = count + " / 4000";
  $("draftHint").textContent = scheduleLong
    ? tr("scheduleLong")
    : tooLong
      ? tr("limitText", { n: 4000 })
      : draftLost
        ? tr("changeRecipient")
        : confirm
          ? tr("schedulePendingHint")
          : files
            ? ""
            : local
              ? value
                ? tr("localKey")
                : tr("notAssigned")
              : value
                ? tr(ok ? "replyKey" : "pairedOnly")
                : "";
  $("draftHint").classList.toggle("problem", tooLong || draftLost);
}
function renderWriter() {
  const local = localDraft();
  const choices = availableMachines().filter((m) => eligible(m.agent, local));
  if (model.local && hasDraft()) draftLocal = true;
  if (draftAgent && !eligible(draftAgent)) {
    draftAgent = "";
    draftLost = true;
  }
  if (!draftLost && !draftAgent && choices.length === 1 && !hasDraft())
    draftAgent = choices[0].agent;
  if (
    !$("recipientMenu").hidden &&
    menuSignature !== grantSignature() + language
  )
    closeRecipient();
  const picker = $("recipient");
  picker.replaceChildren();
  if (draftAgent) {
    picker.append(local ? icon("local") : markedAvatar(draftAgent));
    if (local) picker.append(el("span", tr("local"), "local-chip"));
    picker.append(computerLabel(draftAgent));
  } else
    picker.append(
      icon(local ? "local" : "computers"),
      el("span", tr(local ? "chooseLocal" : "dispatchRecipient"), "cut"),
    );
  picker.append(icon("down"));
  setLabel(
    picker,
    [
      tr("chooseMenu"),
      draftAgent ? model.agents[draftAgent] : "",
      local
        ? tr("localDestination")
        : draftAgent
          ? connection(draftAgent)[0]
          : "",
    ]
      .filter(Boolean)
      .join(" · "),
  );
  promptBox.placeholder = tr(
    local
      ? "promptLocal"
      : canAttach(draftAgent)
        ? "promptHint"
        : "promptSimple",
  );
  // The same attachment queue serves both the full form and the composer.
  if (draftBatch?.disposed()) dispatchKey = "";
  if (
    draftBatch?.disposed() ||
    (draftBatch && !hasFiles() && !draftBatch.selected())
  ) {
    draftBatch.root.dispose();
    draftBatch = null;
    draftTransfer = {};
    $("draftFiles").replaceChildren();
  }
  if (hasFiles() && !draftBatch)
    draftBatch = attachmentPicker($("sendQuick"), null, (state) => {
      draftTransfer = state;
      updateWriterControls();
    });
  if (draftBatch) {
    if (!draftBatch.root.isConnected)
      $("draftFiles").replaceChildren(draftBatch.root);
    draftBatch.target(local ? "" : draftAgent);
  }
  updateWriterControls();
  autosize(promptBox);
  renderHighlights();
}
function renderAttention(region, now) {
  const waiting = model.tasks.filter(needs).length;
  const pending = pendingResults();
  const alerts = scheduleAlertCount();
  if (waiting) {
    const reply = btn(
      tr("attentionTasks", { n: waiting }),
      () => go("inbox"),
      "attention-tasks",
    );
    reply.prepend(icon("question"));
    region.append(reply);
  }
  if (pending.length) {
    const urgent = pending.filter((f) => f.expires - now < dayMs).length;
    const files = btn(
      tr("attentionFiles", { n: pending.length }),
      () => go("files"),
      "attention-files",
    );
    files.prepend(icon("download"));
    if (urgent) {
      files.append(el("span", tr("attentionExpiry", { n: urgent })));
      files.title = tr("urgentResults", { n: urgent });
    }
    region.append(files);
  }
  if (alerts) {
    const notice = btn(
      tr("attentionPlans", { n: alerts }),
      () => {
        go("schedules");
        planView.filter = "attention";
        renderPage();
      },
      "cycle-notice",
    );
    notice.prepend(icon("calendar"));
    region.append(notice);
  }
  if (hasFiles() && model.storage.used >= model.storage.limit * 0.8) {
    const n = Math.floor((model.storage.used / model.storage.limit) * 100);
    const warning = btn(
      tr("spaceWarning", { n }),
      () => go("files"),
      "attention-storage",
    );
    warning.prepend(icon("cloud"));
    region.append(warning);
  }
  region.hidden = !region.childElementCount;
}
let activityFolded = false;
function renderHighlights() {
  const region = $("highlights");
  region.replaceChildren();
  const local = !!model.local;
  const active = local
    ? availableMachines().filter((m) =>
        model.tasks.some((t) => t.agent === m.agent),
      )
    : overviewMachines();
  if (!active.length) {
    if (!local) {
      const connect = btn(tr("newMachine"), addComputer);
      connect.prepend(icon("plus"));
      const save = btn(tr("startLocal"), () => showRecipients(true));
      region.append(box(el("span", tr("grantEmpty")), connect, save));
    }
    return;
  }
  const priority = (t) =>
    !t ? 4 : needs(t) ? 0 : t.status === "working" ? 1 : closed(t) ? 3 : 2;
  const sortTasks = (a, b) => priority(a) - priority(b) || recent(a, b);
  const rows = active.map((m) => ({
    m,
    t: model.tasks.filter((t) => t.agent === m.agent).sort(sortTasks)[0],
  }));
  rows.sort(
    (a, b) =>
      priority(a.t) - priority(b.t) ||
      (b.t?.updated || 0) - (a.t?.updated || 0),
  );
  const all = btn(tr("viewAllActivity"), () => go("home"), "link");
  all.append(icon("arrow"));
  const fold = btn(
    tr("activity"),
    () => {
      activityFolded = !activityFolded;
      renderHighlights();
      region.querySelector(".fold-activity")?.focus({ preventScroll: true });
    },
    "link fold-activity",
  );
  fold.append(icon("down"));
  fold.setAttribute("aria-expanded", String(!activityFolded));
  const top = box(fold, all);
  top.classList.add("activity-title");
  region.append(top);
  if (activityFolded) return;
  for (const { m, t } of rows.slice(0, 4)) {
    const a = m.agent;
    const item = btn(
      "",
      () => (t ? openThread(t) : viewMachine(a)),
      "activity-row",
    );
    item.dataset.agent = a;
    const identity = el("span", "", "activity-name");
    identity.append(computerLabel(a, "b"));
    if (model.roles[a]) identity.append(el("small", model.roles[a], "cut"));
    else if (!local) {
      const contact = model.seen.find((row) => row.agent === a)?.seen;
      const connected = el(
        "small",
        contact ? tr("lastContact", { time: relative(contact) }) : tr("paired"),
        "cut",
      );
      if (contact) connected.dataset.contact = contact;
      identity.append(connected);
    }
    const desc = el("span", "", "activity-desc");
    desc.append(el("b", t?.title || tr("noWorkYet"), "cut"));
    if (t) {
      desc.append(el("small", delivery(t), "cut"));
      if (scheduleOf(t)) {
        desc.firstChild.prepend(scheduleIcon(t));
        desc.title = scheduleCaption(scheduleOf(t));
      }
    }
    item.append(avatar(a), identity, desc);
    if (t) {
      const state = el("span", status[t.status], "pulse-status " + t.status);
      if (t.personal && !local)
        state.textContent = tr("local") + " · " + status[t.status];
      if (t.ext) state.textContent = tr("external") + " · " + status[t.status];
      item.append(state, stamp(t.updated));
    }
    item.title = [
      deviceText(m),
      connection(a)[0],
      t?.title,
      t ? delivery(t) : "",
    ]
      .filter(Boolean)
      .join("\n");
    region.append(item);
  }
}
function taskParts(text) {
  const value = text.trim(),
    [first, ...rest] = value.split("\n");
  if (first.length <= 140)
    return { title: first.trim(), detail: rest.join("\n").trim() };
  // Keep all text in detail, including the part used as the short label.
  const prefix = Array.from(first).slice(0, 60).join("");
  return { title: prefix + "…", detail: value };
}
$("advanced").onclick = () => {
  closeComposeTools();
  if (!busy && !draftTransfer.locked)
    assign(draftAgent, null, "draft", {
      ...withSchedule(taskParts(promptBox.value)),
      local: localDraft(),
    });
};
$("attach").onclick = () => {
  closeComposeTools();
  if (!draftAgent) return showRecipients(false);
  if (canAttach(draftAgent) && !localDraft())
    draftBatch?.root.querySelector("input").click();
};
$("stopQuick").onclick = () => draftBatch?.root.requestStop();
const composeBox = $("composeBox");
composeBox.ondragover = (e) => {
  if (!e.dataTransfer?.types.includes("Files")) return;
  e.preventDefault();
  if (quickSending || !canAttach(draftAgent) || localDraft()) return;
  e.dataTransfer.dropEffect = "copy";
  composeBox.classList.add("dropping");
};
composeBox.ondragleave = (e) => {
  if (!composeBox.contains(e.relatedTarget))
    composeBox.classList.remove("dropping");
};
composeBox.ondrop = (e) => {
  composeBox.classList.remove("dropping");
  if (!e.dataTransfer?.types.includes("Files")) return;
  e.preventDefault();
  if (!canAttach(draftAgent) || localDraft() || !draftBatch)
    return error(tr(draftAgent ? "attachRequiresCloud" : "pairedOnly"));
  draftBatch.add(Array.from(e.dataTransfer.files));
  promptBox.focus();
};
promptBox.oninput = () => {
  if (model?.local && promptBox.value) draftLocal = true;
  autosize(promptBox);
  updateWriterControls();
};
function chatKey(e) {
  if (
    e.key !== "Enter" ||
    e.isComposing ||
    e.keyCode === 229 ||
    e.shiftKey ||
    e.altKey ||
    e.repeat
  )
    return;
  e.preventDefault();
  if (
    e.target === promptBox &&
    draftSchedule &&
    !localDraft() &&
    eligible(draftAgent)
  )
    return error(tr("confirmSchedule"));
  if (e.target === promptBox && draftBatch?.selected()) {
    return error(tr("confirmWithFiles"));
  }
  $(e.target === promptBox ? "sendQuick" : "sendReply").click();
}
promptBox.onkeydown = $("quickReply").onkeydown = chatKey;
$("sendQuick").onclick = async () => {
  if (
    !model ||
    busy ||
    quickSending ||
    preview ||
    dlg.open ||
    page !== "write" ||
    query()
  )
    return;
  if (!eligible(draftAgent)) return showRecipients();
  if (
    !promptBox.value.trim() ||
    promptBox.value.length > 4000 ||
    draftBatch?.blocked()
  )
    return;
  const local = localDraft(),
    agent = draftAgent,
    generation = fileSession;
  const batch = draftBatch?.selected() ? draftBatch : null;
  if (batch && (local || !canAttach(agent)))
    return error(tr("attachRequiresCloud"));
  const before = local
    ? new Set(model.tasks.filter((t) => t.personal).map((t) => t.id))
    : null;
  const body = {
    op: "assign",
    agent,
    ...withSchedule(taskParts(promptBox.value)),
  };
  if (body.detail.length > 4000) return error(tr("scheduleLong"));
  if (!local) {
    if (!dispatchKey) dispatchKey = batch?.dispatchId || crypto.randomUUID();
    body.draft = dispatchKey;
  }
  lockChat(true);
  let created;
  try {
    const result = await send(body, local, batch, true);
    if (generation !== fileSession || !model) return;
    if (result?.ok) {
      created = model.tasks.find(
        (t) =>
          t.agent === agent &&
          t.title === body.title &&
          (local
            ? t.personal && !before.has(t.id)
            : !t.personal && t.id === "local-" + body.draft),
      );
      resetWriter();
      draftAgent = agent;
      draftLocal = local;
    }
  } finally {
    lockChat(false);
    if (model && page === "write") renderWriter();
  }
  if (created) openThread(created);
};

function chooseTaskToMark() {
  if (preview || !model || busy) return;
  const input = el("input");
  input.type = "search";
  input.placeholder = tr("scheduleTaskSearch");
  input.setAttribute("aria-label", tr("scheduleTaskSearch"));
  const list = el("div", "", "mark-choices");
  function find() {
    const q = input.value.trim().toLocaleLowerCase();
    const rows = model.tasks
      .filter((t) => matches(q, t.title, keywords(t.agent), t.note))
      .sort(recent);
    list.replaceChildren();
    for (const t of rows) {
      const button = btn("", () => editSchedule(t), "plan-link");
      button.dataset.task = t.id;
      const text = el("span");
      text.append(
        el("b", t.title, "cut"),
        el(
          "small",
          [model.agents[t.agent], source(t), status[t.status]].join(" · "),
          "cut",
        ),
      );
      button.title = t.title;
      button.append(
        avatar(t.agent),
        text,
        icon(scheduleOf(t) ? "calendar" : "arrow"),
      );
      list.append(button);
    }
    if (!rows.length) list.append(el("p", tr("noWorkYet")));
  }
  input.oninput = find;
  find();
  modal(tr("markTask"), input, list);
  input.focus();
}
function editSchedule(t = null, adding = false) {
  if (!model || preview || busy || quickSending) return;
  const existing = t ? scheduleMarks.get(markKey(t)) : draftSchedule;
  const fileRequest = !t && !localDraft() && !!draftBatch?.selected();
  const fromBot = t && scheduleOf(t);
  const base = existing ||
    (fromBot
      ? { freq: "custom", zone: fromBot.zone, spec: fromBot.summary }
      : null) || {
      freq: "daily",
      day: 1,
      clock: "09:00",
      interval: 60,
      zone: systemZone,
      spec: "",
    };
  const form = el("form", "", "plan-editor");
  const about = el("div", "", "plan-about");
  if (t) {
    const label = box(avatar(t.agent), el("b", t.title, "cut"));
    label.title = t.title;
    about.append(label);
    const record = scheduleOf(t);
    if (record?.reported || record?.request) {
      const original = el("div", "", "plan-original");
      original.append(
        scheduleBadge(record),
        el("span", record.summary + " · " + record.zone),
      );
      if (record.stamp)
        original.append(
          el("small", tr("schedReportedAt", { time: time(record.stamp) })),
        );
      if (record.next)
        original.append(
          el("small", tr("schedNext") + " · " + nextLabel(record)),
        );
      if (record.reported && record.request)
        original.append(
          el(
            "small",
            tr("schedPlan") +
              " · " +
              record.request.summary +
              " · " +
              record.request.zone,
          ),
        );
      if (record.reported)
        original.append(el("small", tr("schedSourceDetail")));
      else
        original.append(
          el(
            "small",
            tr(t.personal ? "localScheduleWillSend" : "schedRequestedHelp"),
          ),
        );
      about.append(original);
      if (!existing && !adding) {
        const extra = btn(
          tr(markStore ? "schedOwnerMark" : "schedTabMark"),
          () => editSchedule(t, true),
        );
        extra.prepend(icon("plus"));
        const footer = box(extra);
        footer.classList.add("plan-buttons");
        modal(tr("schedShow"), about, footer);
        return;
      }
    }
  }
  function select(key, id, list, value) {
    const wrap = field(tr(key), id, "select");
    const menu = wrap.lastChild;
    for (const [v, label] of list) menu.add(new Option(label, String(v)));
    menu.value = String(value);
    return wrap;
  }
  const frequency = select(
    "scheduleField",
    "frequency",
    [
      ["daily", tr("schedDaily")],
      ["weekdays", tr("schedWeekdays")],
      ["weekly", tr("schedWeekly")],
      ["monthly", tr("schedMonthly")],
      ["interval", tr("schedInterval")],
      ["custom", tr("schedCustom")],
    ],
    base.freq,
  );
  const at = field(tr("scheduleTime"), "clock", "time");
  at.lastChild.value = base.clock || "09:00";
  const week = select(
    "scheduleWeekday",
    "weekday",
    Array.from({ length: 7 }, (_, i) => [
      i + 1,
      new Date(Date.UTC(2024, 0, i + 1)).toLocaleDateString(locale(), {
        timeZone: "UTC",
        weekday: "long",
      }),
    ]),
    base.freq === "weekly" ? base.day : 1,
  );
  const month = select(
    "scheduleDay",
    "monthday",
    Array.from({ length: 31 }, (_, i) => [i + 1, String(i + 1)]),
    base.freq === "monthly" ? base.day : 1,
  );
  const interval = select(
    "scheduleInterval",
    "interval",
    scheduleIntervals.map((n) => [
      n,
      scheduleSummary({ freq: "interval", interval: n }),
    ]),
    base.interval || 60,
  );
  const spec = field(tr("scheduleCustom"), "spec", "text", 100);
  spec.lastChild.value = base.spec || "";
  spec.lastChild.placeholder = tr("exampleRepeat");
  const zones = [
    ...new Set([
      systemZone,
      base.zone,
      "UTC",
      "Asia/Taipei",
      "Asia/Tokyo",
      "Asia/Hong_Kong",
      "Asia/Shanghai",
      "America/Los_Angeles",
      "America/New_York",
      "Europe/London",
      ...(Intl.supportedValuesOf?.("timeZone") || []),
    ]),
  ];
  const zone = select(
    "scheduleZone",
    "zone",
    zones.map((z) => [z, z]),
    base.zone,
  );
  const rows = box(frequency, week, month, at, interval);
  rows.classList.add("rhythm-fields");
  const summary = el("div", "", "plan-sample");
  const note = el(
    "small",
    tr(
      t
        ? markStore
          ? "scheduleMarkHint"
          : "browserMarkHint"
        : localDraft()
          ? "localScheduleWillSend"
          : fileRequest
            ? "scheduleWithFiles"
            : "scheduleWillSend",
    ),
  );
  const details = el("details", "", "plan-preview");
  const text = el("div", "", "prompt-preview");
  text.tabIndex = 0;
  text.setAttribute("role", "region");
  text.setAttribute("aria-label", tr("schedulePreview"));
  text.append(el("b"), el("p"));
  details.append(el("summary", tr("schedulePreview")), text);
  details.hidden = !!t;
  const submit = el(
    "button",
    tr(t ? "schedSave" : existing ? "scheduleUpdate" : "scheduleApply"),
    "primary",
  );
  const remove = btn(
    tr(t ? "schedRemove" : "schedRemoveReq"),
    () => save(null),
    "remove-plan",
  );
  remove.hidden = !existing;
  const cancel = btn(tr("cancel"), cancelDialog);
  const buttons = box(remove, cancel, submit);
  buttons.classList.add("plan-buttons");
  form.append(about, rows, spec, zone, summary, note, details, buttons);
  function read() {
    const freq = frequency.lastChild.value;
    for (const [wrap, shown] of [
      [at, ["daily", "weekly", "weekdays", "monthly"].includes(freq)],
      [week, freq === "weekly"],
      [month, freq === "monthly"],
      [interval, freq === "interval"],
      [spec, freq === "custom"],
    ]) {
      wrap.hidden = wrap.lastChild.disabled = !shown;
    }
    const data = { freq, zone: zone.lastChild.value };
    if (!at.hidden) data.clock = at.lastChild.value;
    if (!month.hidden) data.day = Number(month.lastChild.value);
    if (!week.hidden) data.day = Number(week.lastChild.value);
    if (!interval.hidden) data.interval = Number(interval.lastChild.value);
    if (!spec.hidden) data.spec = spec.lastChild.value.trim();
    return data;
  }
  function sync() {
    const plan = read(),
      ok = validPlan(plan);
    summary.replaceChildren(
      icon("calendar"),
      el("b", ok ? scheduleSummary(plan) : tr("scheduleCustom")),
      el("small", plan.zone),
    );
    submit.disabled = !ok;
    if (!t)
      fillSchedulePreview(
        text,
        ok ? withSchedule(taskParts(promptBox.value), plan) : null,
      );
    if (!ok && plan.freq !== "custom")
      summary.replaceChildren(el("small", tr("schedTimeHint")));
    else if (!ok && plan.spec)
      summary.replaceChildren(el("small", tr("scheduleInvalid")));
  }
  function save(plan) {
    if (plan && !validPlan(plan)) return error(tr("scheduleInvalid"));
    if (t) {
      if (
        !model.tasks.some(
          (current) =>
            taskKey(current) === taskKey(t) && current.agent === t.agent,
        )
      )
        return error(tr("noLongerListed"));
      return writeMark(t, plan);
    }
    draftSchedule = plan;
    dlg.close();
    renderWriter();
    promptBox.focus({ preventScroll: true });
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    save(read());
  };
  form.oninput = form.onchange = sync;
  sync();
  modal(
    tr(
      t
        ? existing
          ? markStore
            ? "editMark"
            : "schedEditTab"
          : "markSchedule"
        : fileRequest
          ? "requestFromAI"
          : "scheduleRequest",
    ),
    form,
  );
  frequency.lastChild.focus();
}
function fillSchedulePreview(region, parts) {
  const title = region.querySelector("b");
  const detail = region.querySelector("p");
  const name = parts?.title || "";
  const description = parts?.detail || "";
  title.hidden = !name;
  if (title.textContent !== name) title.textContent = name;
  if (detail.textContent !== description) detail.textContent = description;
}
function showSchedulePrompt(parts) {
  const preview = $("schedulePreface");
  preview.hidden = !parts;
  if (!parts) preview.open = false;
  fillSchedulePreview(preview, parts);
}

$("schedulePreface")
  .querySelector("summary > span:last-child")
  .append(icon("down"));
function canScheduleFromWriter() {
  return (
    canPlan() &&
    !localDraft() &&
    !draftSchedule &&
    !draftTransfer.locked &&
    !draftBatch?.selected()
  );
}
function updatePlanTools() {
  const b = $("scheduleDraft");
  const fileRequest = !localDraft() && !!draftBatch?.selected();
  b.disabled = quickSending;
  b.setAttribute("aria-pressed", String(!!draftSchedule));
  b.replaceChildren(
    icon("calendar"),
    el(
      "span",
      draftSchedule
        ? scheduleSummary(draftSchedule)
        : tr(
            fileRequest
              ? "requestFromAI"
              : canScheduleFromWriter()
                ? "schedule"
                : "planRequestsOnly",
          ),
      "cut",
    ),
  );
  setLabel(
    b,
    draftSchedule
      ? scheduleSummary(draftSchedule) + " · " + draftSchedule.zone
      : tr(
          fileRequest
            ? "requestFromAI"
            : canScheduleFromWriter()
              ? "planNew"
              : "scheduleRequest",
        ),
  );
  $("composePlus").disabled = quickSending;
  setLabel($("composePlus"), tr("composeTools"));
}
function closeComposeTools(restore = false) {
  $("composeMenu").hidden = true;
  $("composePlus").setAttribute("aria-expanded", "false");
  if (restore) $("composePlus").focus();
}
$("scheduleDraft").onclick = () => {
  closeComposeTools();
  closeRecipient();
  if (canScheduleFromWriter()) planEditor(null, true);
  else editSchedule();
};
$("composePlus").onclick = () => {
  const menu = $("composeMenu");
  if (!menu.hidden) return closeComposeTools(true);
  closeRecipient();
  menu.hidden = false;
  $("composePlus").setAttribute("aria-expanded", "true");
  menu.classList.toggle(
    "above",
    $("composePlus").getBoundingClientRect().bottom + menu.offsetHeight + 18 >
      innerHeight,
  );
  menu
    .querySelector("button:not([hidden]):not(:disabled)")
    ?.focus({ preventScroll: true });
};
for (const event of ["focusin", "pointerdown"])
  document.addEventListener(event, (e) => {
    if (!$("composeMenu").hidden && !e.target.closest("#moreTools"))
      closeComposeTools();
  });
