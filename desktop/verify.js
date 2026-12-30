// Loaded only by --verify-ui in an isolated WKWebView with a temporary database.
async function verifyDesk() {
  const initial = document.documentElement.lang;
  const copy = (zh, en, hans) =>
    initial === "zh-Hans" ? hans : initial === "en" ? en : zh;
  const one = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const expect = (value, label) => {
    if (!value) throw Error(label);
  };
  const parameters = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const [key, [zh, en]] of Object.entries(messages)) {
    expect(
      zh && en && parameters(zh) === parameters(en),
      "Missing translation or placeholder in " + key,
    );
  }
  const until = async (condition, label) => {
    const untilTime = Date.now() + 3500;
    for (let i = 0; i < 100 && Date.now() < untilTime; i++) {
      if (condition()) return;
      await new Promise((resolve) => setTimeout(resolve, 35));
    }
    // A hidden WebView can coalesce the final poll with the opening's timer.
    // Always inspect the resulting DOM once after that last await.
    if (condition()) return;
    throw Error(
      label +
        " " +
        one("#warning").textContent +
        " " +
        one("#intro").textContent +
        " " +
        one("#head").textContent +
        " " +
        (one(".file-notice")?.textContent || ""),
    );
  };
  // Exercise the packaged, isolated script in WebKit with the real page zoom.
  const opening = one("#mc-opening");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    expect(!opening, "Reduced motion skips the opening");
  } else {
    const canvas = opening?.querySelector("canvas");
    expect(
      opening?.getAttribute("aria-label") ===
        copy("略過 MiceCrew 開場動畫", "Skip MiceCrew intro", "跳过 MiceCrew 开场动画") &&
        canvas?.width > 0 && canvas.height > 0 &&
        getComputedStyle(opening).position === "fixed",
      "Packaged Solo OFF opening with localized skip action",
    );
    const bounds = opening.getBoundingClientRect();
    expect(
      Math.abs(bounds.width - innerWidth) < 2 &&
        Math.abs(bounds.height - innerHeight) < 2,
      "Opening fills the window at the saved zoom",
    );
    if (initial === "en") {
      const esc = new KeyboardEvent("keydown", {
        key: "Escape", bubbles: true, cancelable: true,
      });
      document.dispatchEvent(esc);
      expect(esc.defaultPrevented && !opening.isConnected, "Esc skips only the opening");
    } else {
      const before = performance.now();
      // Background WebKit throttles polling timers. Check the actual DOM
      // removal so a delayed poll cannot miss the 2.8-second transition.
      await new Promise((resolve, reject) => {
        const observer = new MutationObserver(() => {
          if (opening.isConnected) return;
          observer.disconnect();
          clearTimeout(timeout);
          resolve();
        });
        const timeout = setTimeout(() => {
          observer.disconnect();
          reject(Error("Opening did not finish"));
        }, 5000);
        observer.observe(document.body, { childList: true });
      });
      expect(performance.now() - before > 1900, "Opening stopped before the logo");
    }
  }
  for (const text of [
    assistantText.setup("https://example.invalid/mcp"),
    assistantText.setup("https://example.invalid/mcp", "muse"),
    assistantText.common,
    assistantText.routine,
    grokRunRule,
    reportingInstructions("demo", true),
    reportingInstructions("demo", false),
    deploymentPrompt,
  ]) {
    expect(!/\p{Script=Han}/u.test(text), "Assistant instructions are in English");
  }
  expect(
    assistantText.routine.includes(grokRunRule) &&
      grokRunRule.includes("task_id") && !grokRunRule.includes("create one") &&
      assistantText.routine.includes("Never request or print") &&
      assistantText.setup("https://example.invalid/mcp").includes("without claiming"),
    "Setup is read-only and routine secrets stay out of chat",
  );
  const checkBrand = () => {
    expect(!one("#mc-opening"), "Opening must not repeat on language change");
    const logo = one(".brand #logo");
    expect(
      logo?.complete &&
        logo.naturalWidth > 0 &&
        logo.naturalHeight === logo.naturalWidth &&
        logo.src === one('link[rel="icon"]')?.href,
      "Sidebar icon loaded and matches the favicon",
    );
    expect(
      document.title === "MiceCrew" &&
        one(".brand [data-text=appName]")?.textContent === document.title,
      "Window title and sidebar brand",
    );
  };
  checkBrand();
  expect(
    preferredLanguage(null, ["en-GB", "zh-TW"]) === "en" &&
      preferredLanguage(null, ["fr", "es-MX", "en"]) === "es" &&
      preferredLanguage("es", ["zh-CN"]) === "es" &&
      preferredLanguage(null, ["ja-JP", "zh-Hant-TW", "en"]) === "zh-Hant" &&
      preferredLanguage(null, ["fr-FR"]) === "en" &&
      preferredLanguage("en", ["zh-TW"]) === "en" &&
      preferredLanguage("zh-Hant", ["zh-CN"]) === "zh-Hant" &&
      preferredLanguage("zh-Hans", ["en-US"]) === "zh-Hans" &&
      ["zh-TW", "zh-HK", "zh-MO", "zh-Hant-CN", "zh"].every(
        (tag) => preferredLanguage(null, [tag]) === "zh-Hant"
      ) &&
      ["zh-CN", "zh-SG", "zh_MY", "zh-Hans", "zh_Hans_HK"].every(
        (tag) => preferredLanguage("invalid", ["fr", tag, "en"]) === "zh-Hans"
      ),
    "First recognized language or explicit preference",
  );
  const switchTo = (language) => {
    if (!one("#extras").open) one("#extras summary").click();
    if (one("#language").hidden) one("#languageButton").click();
    const option = one('#extras #language button[lang="' + language + '"]');
    expect(option?.offsetWidth > 0, "Language choice is visible in the submenu");
    option.click();
    checkBrand();
    expect(
      document.documentElement.lang === language &&
        option.getAttribute("aria-pressed") === "true" &&
        all('#language [aria-pressed="true"]').length === 1 &&
        all("#language button").every((b) =>
          (getComputedStyle(b.querySelector("svg")).display !== "none") === (b === option)
        ) &&
        !one("#extras").open && one("#language").hidden &&
        one("#languageButton").getAttribute("aria-expanded") === "false",
      "Switch language to " + language,
    );
  };
  const navigate = (key) => {
    const button = one('[data-page="' + key + '"]');
    if (button.closest("#taskLinks[hidden]")) one("#foldTasks").click();
    button.click();
  };
  const manageFromSettings = () => {
    one("#extras summary").click();
    const link = one("#extras [data-page=machines]");
    expect(
      link?.offsetWidth > 0 && link.textContent.trim() === tr("machines") &&
        link.getAttribute("aria-keyshortcuts") === "Meta+5",
      "Localized Computers shortcut in bottom-left settings",
    );
    link.click();
    expect(
      !one("#extras").open && !dlg.open && page === "machines" &&
        one("#list.directory") && one("#headline").textContent === tr("machines") &&
        one('#extras [data-page=machines][aria-current="page"]') &&
        one('.side-scroll [data-page=machines][aria-current="page"]'),
      "Both shortcuts and Command-5 share the directory",
    );
  };
  const search = (value) => {
    one("#query").value = value;
    one("#query").dispatchEvent(new Event("input"));
  };
  const submit = async () => {
    one("dialog[open] form").requestSubmit();
    await until(
      () => !one("dialog[open]") && !one("dialog[aria-busy]"),
      "Save failed",
    );
  };
  await until(
    () => model && !loading && !one("#writer").hidden,
    "Local composer startup",
  );
  expect(
    one("#greeting").textContent === tr("greeting") &&
      one("#attach").hidden &&
      !one(".grant-dot") &&
      !one(".attachment-picker"),
    "Local compose without cloud access",
  );
  const prompt = one("#prompt");
  one("#searchWorkspace").click();
  expect(
    dlg.open &&
      one("#workspaceInput") &&
      !one('.find-types [data-kind="files"]:not([hidden])') &&
      one(".find-foot").textContent.includes(tr("localMode")),
    "Local search stays local",
  );
  one("#close").click();
  function sizeDraft(value) {
    prompt.value = value;
    prompt.dispatchEvent(new Event("input"));
    return getComputedStyle(prompt);
  }
  for (const value of ["", "測試 short text", "a\nb"]) {
    const style = sizeDraft(value);
    expect(
      style.overflowX === "hidden" &&
        style.overflowY === "hidden" &&
        prompt.scrollWidth <= prompt.clientWidth + 1 &&
        prompt.scrollHeight <= prompt.clientHeight + 1,
      "No spurious scrollbars at native page zoom",
    );
  }
  const longStyle = sizeDraft("W".repeat(3800));
  expect(
    longStyle.overflowY === "auto" &&
      longStyle.overflowX === "hidden" &&
      prompt.scrollHeight > prompt.clientHeight &&
      prompt.scrollWidth <= prompt.clientWidth + 1,
    "Long unbroken text wraps and scrolls vertically",
  );
  prompt.scrollTop = prompt.scrollHeight;
  expect(prompt.scrollTop > 0, "Bottom of long draft is reachable");
  expect(
    sizeDraft("").overflowY === "hidden" &&
      !prompt.scrollTop &&
      prompt.scrollWidth <= prompt.clientWidth + 1,
    "Clearing the draft restores a clean composer",
  );
  expect(
    one("#taskLinks").hidden && !one("#people").hidden &&
      all("#taskLinks [data-page]").map((b) => b.dataset.page).join() === "home,board,history" &&
      one("#tabs [data-page=machines]") && !one("#tabs [data-page=files]"),
    "Compact navigation with a direct Computers link before pairing",
  );
  navigate("home");
  expect(
    one("#foldTasks").getAttribute("aria-expanded") === "true" &&
      one('#taskLinks [aria-current="page"]').dataset.page === "home",
    "Overview opens from the disclosed task group",
  );
  one("#foldTasks").click();
  await until(
    () =>
      one("#sync").textContent === copy("本機模式", "Local mode", "本地模式") &&
      one(".local-cards") &&
      !one(".agent") &&
      !one("#people button"),
    "Local startup",
  );
  expect(one(".first-run"), "Expected an empty temporary database");
  one("#hideSidebar").click();
  expect(
    document.body.classList.contains("collapsed") &&
      one("#showSidebar").getBoundingClientRect().width > 0,
    "Focus mode",
  );
  one("#showSidebar").click();
  expect(!document.body.classList.contains("collapsed"), "Restore sidebar");
  const languages = all("#extras #language button");
  expect(
    !one("#extras").open && !one("#language").offsetWidth &&
      one("#extras summary > svg path").getAttribute("d") === shapes.more,
    "Only the ellipsis and connection status show before opening More",
  );
  one("#extras summary").click();
  const languageRow = one("#extras #languageButton");
  const keyOn = (target, key) =>
    target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key }));
  expect(
    languageRow.offsetWidth > 0 && languageRow.textContent.trim() === "Language" &&
      languageRow.getAttribute("aria-expanded") === "false" &&
      languages.every((b) => !b.offsetWidth),
    "More contains a single Language entry in every interface",
  );
  const rowTop = languageRow.getBoundingClientRect().top;
  languageRow.click();
  expect(
    languageRow.getAttribute("aria-expanded") === "true" &&
      languageRow.getBoundingClientRect().top === rowTop && languages.length === 4 &&
      languages.map((b) => b.textContent.trim()).join("/") === "繁體中文/简体中文/English/Español" &&
      languages.every((b) => {
        const rect = b.getBoundingClientRect();
        return rect.width > 0 && rect.bottom <= innerHeight + 1 &&
          b.scrollWidth <= b.clientWidth + 1 &&
          [8, rect.width / 2, rect.width - 8].every((x) =>
            b.contains(document.elementFromPoint(rect.x + x, rect.y + rect.height / 2))
          );
      }) &&
      one('#language [aria-pressed="true"]').lang === initial,
    "All four language names are clickable without shifting the settings rows",
  );
  keyOn(languageRow, "Escape");
  expect(
    one("#extras").open && one("#language").hidden && document.activeElement === languageRow,
    "First Escape returns to the Language button",
  );
  keyOn(languageRow, "ArrowRight");
  expect(document.activeElement.lang === initial, "ArrowRight focuses current language");
  keyOn(document.activeElement, "ArrowDown");
  expect(languages.includes(document.activeElement) && document.activeElement.lang !== initial &&
    document.documentElement.lang === initial, "Arrow keys move focus without changing language");
  keyOn(document.activeElement, "ArrowLeft");
  expect(one("#language").hidden && document.activeElement === languageRow, "ArrowLeft returns to More");
  keyOn(languageRow, "Escape");
  expect(!one("#extras").open, "Escape closes More");
  one("#extras summary").click();
  languageRow.click();
  one("#extras summary").click();
  one("#extras summary").click();
  expect(one("#language").hidden, "Opening More again resets the submenu");
  switchTo(initial === "en" ? "zh-Hant" : "en");
  switchTo(initial);
  one(".local-cards").click();
  expect(
    all(".agent .person").length === 4 &&
      !one(".grant-dot") &&
      !one(".connection.ok"),
    "Local cards are opt-in and never marked as authorized",
  );
  expect(
    one("#headline").textContent === copy("工作總覽", "Overview", "工作概览"),
    "Initial language",
  );
  switchTo("zh-Hans");
  expect(
    locale() === "zh-CN" && one("#new span").textContent.trim() === "新对话" &&
      one("#quickWrite").getAttribute("aria-label") === "新对话" &&
      one("#query").placeholder === "搜索任务与记录" &&
      tr("sideFiles") === "文件" && tr("schedules") === "定时任务" &&
      tr("grantCount", { n: 2 }) === "已授权 2 台" &&
      localizeError("請重新登入雲端。") === "请重新登录云端。" &&
      localizeError("使用者原文") === "使用者原文",
    "Simplified Chinese workspace, controls, formatting and known errors only",
  );
  expect(
    suggestedCadence("请每隔 30 分钟整理新闻")?.minutes === 30 &&
      suggestedCadence("每小时检查状态")?.minutes === 60 &&
      suggestedCadence("每周更新")?.minutes === 10080 &&
      reportLine("定时汇报 | 已启用 | 每天 09:00 | Asia/Taipei", Date.now())?.state === "active" &&
      !reportLine("定时请求 | 每天 | UTC\n定时汇报 | 已启用 | 每天 09:00 | Asia/Taipei", Date.now()),
    "Simplified Chinese schedule hints and report parsing",
  );
  switchTo("es");
  expect(
    one("#new span").textContent.trim() === "Nuevo chat" &&
      one("#headline").textContent.trim() === "Resumen",
    "Spanish workspace controls",
  );
  switchTo("zh-Hant");
  switchTo("en");
  expect(
    one("#new span").textContent.trim() === "New chat" &&
      one("#quickWrite").getAttribute("aria-label") === "New chat" &&
      one("#query").placeholder === "Search tasks & history",
    "English controls",
  );
  manageFromSettings();
  expect(
    one(".cloud-help") && !one(".machine-line .device-link") &&
      !one("#extras #setup") && !one("#extras #syncSettings"),
    "Local cloud instructions stay in the shared directory",
  );
  one(".cloud-help").click();
  expect(
    one("#head").textContent === "Connections" &&
      one("#content").textContent.includes("Enable cloud assignments") &&
      one("#content").textContent.includes(deploymentPrompt),
    "English setup",
  );
  one("#close").click();
  navigate("home");
  switchTo(initial);
  one(".agent .job").click();
  one("input[name=job]").value = "視覺設計";
  await submit();
  expect(one(".job").textContent === "視覺設計", "Role did not persist");
  one("#new").click();
  one("#advanced").click();
  one("input[name=title]").value = "測試任務 <文字>";
  one("[name=stage]").value = "waiting";
  one("[name=note]").value = "確認封面";
  await submit();
  expect(
    one(".spotlight small").textContent === "確認封面",
    "Missing latest note",
  );
  expect(one("#tabs .counter").textContent === "1", "Missing inbox count");
  one("#foldRecents").click();
  expect(one("#recentBody").hidden, "Personal recent list collapses");
  one("#foldRecents").click();
  one(".agent .person").click();
  one(".attention").click();
  expect(
    one(".inbox") && one("#controls select").value === "muse",
    "Assistant to filtered inbox",
  );
  one(".item:not(.labels)").click();
  expect(
    page === "thread" &&
      one("#transcript").textContent.includes("確認封面") &&
      !one("#replyBox").hidden,
    "Local decision in task thread",
  );
  one("#quickReply").value = "採用第一版";
  one("#quickReply").dispatchEvent(new Event("input"));
  one("#sendReply").click();
  await until(
    () => !busy && !quickSending && activeTask()?.status === "working",
    "Inline decision saved on Mac",
  );
  one("#backThread").click();
  expect(!one(".inbox .item"), "Decision should close inbox item");
  navigate("board");
  expect(
    all(".column").length === 4 && one('[data-stage="working"] .tile'),
    "Board stage",
  );
  navigate("history");
  expect(all(".event").length === 2, "Missing local history");
  search("確認封面");
  expect(all(".event").length === 1, "History search");
  search("");
  navigate("home");
  search("視覺設計");
  switchTo(initial === "en" ? "zh-Hant" : "en");
  expect(
    one("#query").value === "視覺設計" &&
      one(".item .who") &&
      one(".item .info small").textContent === "採用第一版",
    "Search or user text changed on switch",
  );
  switchTo(initial);
  expect(
    one("button.item .info b").textContent === "測試任務 <文字>",
    "Role search or escaped title",
  );
  search("");
  one("#demo").click();
  focusSearch();
  expect(
    one(".find-foot").textContent.includes(tr("demoMode")) &&
      !one("#workspaceHits").textContent.includes("測試任務 <文字>"),
    "Demo search is separate from real data",
  );
  one("#close").click();
  expect(
    one("#sync").textContent === copy("示範資料", "Demo data", "演示数据") &&
      !one("#sampleBar").hidden &&
      one("#new").hidden,
    "Demo boundary",
  );
  expect(
    all(".agent .spotlight").length === 7 &&
      !one(".grant-dot") &&
      !one(".connection.ok"),
    "Demo summaries never claim authorization",
  );
  expect(
    one("#taskLinks").hidden && all("#recentList [data-task]").length === 5 &&
      !one("#moreRecents").hidden && !one("#recentBody").hidden,
    "Demo begins with five recent conversations and its own disclosure state",
  );
  one("#moreRecents").click();
  const recentRows = all("#recentList [data-task]");
  expect(recentRows.length > 5, "Older conversations can be revealed");
  const older = recentRows.at(-1);
  older.click();
  one("#moreRecents").click();
  expect(
    all("#recentList [data-task]").length === 5 &&
      one("#recentList [aria-current]")?.dataset.task === older.dataset.task,
    "The selected conversation stays visible after showing fewer recents",
  );
  one("#backThread").click();
  one("#foldRecents").click();
  renderNav();
  expect(one("#recentBody").hidden, "A refresh preserves collapsed recents");
  one("#intro .review").click();
  expect(
    all("button.item").length === 1 && one("button.item.stale"),
    "24-hour filter",
  );
  switchTo("en");
  expect(
    one("#section").textContent === "No update in 24h" &&
      one("button.item .info b").textContent === "Review feature feedback",
    "Localized demo in selected filter",
  );
  expect(
    !/[\u4e00-\u9fff]/u.test(one("main").textContent),
    "English demo contains untranslated copy",
  );
  one("#intro .review").click();
  switchTo(initial);
  one(".spotlight").click();
  expect(
    page === "thread" &&
      one("#replyBox").hidden &&
      !one("#thread .download-mac"),
    "Read only demo thread",
  );
  one("#taskMore").click();
  expect(
    !one("dialog form") && !one("dialog .danger"),
    "Demo must be read-only",
  );
  one("#close").click();
  navigate("inbox");
  expect(all(".inbox button.item").length === 2, "Waiting and blocked");
  navigate("board");
  expect(
    all(".tile").length === 8 && !one(".tile[draggable=true]"),
    "Read-only demo board",
  );
  navigate("history");
  expect(all(".event").length > 8, "Demo history");
  one("#foldTasks").click();
  one("#exit").click();
  await until(
    () =>
      one("#sync").textContent === copy("本機模式", "Local mode", "本地模式") &&
      one(".spotlight"),
    "Return from demo",
  );
  expect(
    !one("#taskLinks").hidden && !one("#recentBody").hidden,
    "Demo disclosure choices do not change personal sidebar preferences",
  );
  expect(
    !one("button.item") &&
      one("#panel").hidden &&
      one(".spotlight small").textContent === "採用第一版",
    "Only one copy of each task, with no demo data",
  );
  one("[data-view=tasks]").click();
  expect(
    all("button.item").length === 1 &&
      !one(".spotlight") &&
      one("button.item small").textContent === "採用第一版",
    "Isolated task list after leaving demo",
  );
  navigate("board");
  const tile = one(".tile");
  const transfer = new DataTransfer();
  tile.dispatchEvent(new DragEvent("dragstart", { dataTransfer: transfer }));
  one('[data-stage="done"]').dispatchEvent(
    new DragEvent("drop", { dataTransfer: transfer }),
  );
  await until(
    () => one('[data-stage="done"] .tile') && !one("dialog[aria-busy]"),
    "Local drag",
  );
  one(".tile").click();
  all("#turnActions button")
    .find((b) => b.textContent === copy("重新開啟", "Reopen", "重新打开"))
    .click();
  await until(
    () => !busy && activeTask()?.status === "draft",
    "Thread action reopens local task",
  );
  one("#backThread").click();
  await until(
    () => one('[data-stage="draft"] .tile') && !one("dialog[aria-busy]"),
    "Reopening",
  );

  one(".tile").click();
  one("#taskMore").click();
  one("[name=progress]").value = "Second update";
  await submit();
  one("#backThread").click();
  expect(
    one('[data-stage="working"] .tile small').textContent === "Second update",
    "Quick progress",
  );
  navigate("history");
  expect(
    all(".event").length === 5 &&
      one(".timeline").textContent.includes("採用第一版"),
    "Previous progress preserved",
  );

  // Add a second Dot using only controls in the sandboxed workspace.
  const select = (s, v) => {
    const item = one(s);
    item.value = v;
    item.dispatchEvent(new Event("change"));
  };
  const changeText = (s, v) => {
    const item = one(s);
    item.value = v;
    item.dispatchEvent(new Event("input"));
  };
  const waitForSave = async (name) =>
    until(() => !one("dialog[open]") && !one("dialog[aria-busy]"), name);
  navigate("machines");
  expect(all(".machine-line[data-machine]").length === 4, "Default machines");
  one("#addMachine").click();
  select(".computer-form [name=provider]", "dot");
  changeText(".computer-form [name=name]", "Research Dot");
  changeText(".computer-form [name=project]", "Aurora");
  changeText(".computer-form [name=job]", "Interview design");
  await submit();
  const newRow = all(".machine-line[data-machine]").find((r) =>
    r.textContent.includes("Research Dot"),
  );
  expect(
    newRow?.querySelector(".avatar.dot"),
    "New Dot should use platform icon",
  );
  const second = newRow.dataset.machine;
  const row = () => one('.machine-line[data-machine="' + second + '"]');
  expect(second !== "dot" && second.length === 36, "Independent ID");
  one("#extras summary").click();
  expect(!one("#groupChoice").hidden && one("#groupComputers").offsetWidth > 0,
    "Grouping is available in settings when projects exist");
  select("#groupComputers", "project");
  expect(one("#people").textContent.includes("Aurora"), "Project grouping");
  select("#groupComputers", "provider");
  one("#extras").open = false;
  search("Research Dot");
  expect(all(".machine-line[data-machine]").length === 1, "Directory search");
  search("");
  select("#platformFilter", "dot");
  expect(
    all(".machine-line[data-machine]").length === 2,
    "Two independent Dots",
  );
  select("#projectFilter", "Aurora");
  expect(all(".machine-line[data-machine]").length === 1, "Project filter");
  manageFromSettings();
  expect(
    one("#platformFilter").value === "dot" && one("#projectFilter").value === "Aurora" &&
      all(".machine-line[data-machine]").length === 1 && row(),
    "Reopening the directory keeps platform and project filters",
  );
  row().querySelector(".device-actions button").click();
  expect(one("[name=provider]").disabled, "Provider cannot change on rename");
  changeText("[name=name]", "Research Mac");
  await submit();
  expect(row()?.textContent.includes("Research Mac"), "Renaming retains ID");
  navigate("home");
  expect(
    all("#agents.compact .agent").length === 5,
    "Compact overview for 5 computers",
  );
  assign();
  changeText(".find-computer", "Aurora");
  expect(
    all(".choices label:not([hidden])").length === 1,
    "Picker project search",
  );
  one(".choices label:not([hidden]) input").click();
  expect(
    one(".choices input:checked").value === second,
    "Selected correct recipient",
  );
  changeText(".find-computer", "Grok");
  expect(
    !one(".choices input:checked") && one(".actions .primary").disabled,
    "Hidden selections must be cleared",
  );
  changeText(".find-computer", "Research Mac");
  one(".choices label:not([hidden]) input").click();
  changeText("input[name=title]", "Collect feedback");
  select("[name=stage]", "blocked");
  changeText("[name=note]", "Review results");
  await submit();
  expect(
    one(
      '.agent[data-machine="' + second + '"] .spotlight',
    ).textContent.includes("Collect feedback") &&
      !one('.agent[data-machine="dot"] .spotlight'),
    "No cross-machine task",
  );
  navigate("inbox");
  select("#platformFilter", "dot");
  expect(all(".inbox .item:not(.labels)").length === 1, "Platform inbox");
  navigate("board");
  select("#projectFilter", "Aurora");
  expect(
    all(".tile").length === 1 &&
      one(".tile").textContent.includes("Research Mac"),
    "Project board",
  );
  navigate("history");
  select("#controls select", second);
  expect(all(".event").length === 1, "Machine history");
  search("Aurora");
  expect(
    one("#machineResults button") && all(".event").length === 1,
    "Computer and task history search",
  );
  navigate("machines");
  row().querySelector(".device-actions button:last-child").click();
  expect(
    !one(".archive-confirm") && one("#content p").textContent.includes("1"),
    "Block archive with open work",
  );
  one("#close").click();
  row().querySelector(".device-info").click();
  expect(
    one("button.item").textContent.includes("Research Mac"),
    "Directory link opens computer tasks",
  );
  one("button.item").click();
  one("#taskMore").click();
  all("#content button")
    .find((b) => b.textContent === copy("標為完成", "Mark done", "标为完成"))
    .click();
  await waitForSave("Complete second task");
  navigate("machines");
  row().querySelector(".device-actions button:last-child").click();
  one(".archive-confirm").click();
  await waitForSave("Archive computer");
  expect(
    row()?.querySelector(".restore") &&
      !one('#people [data-machine="' + second + '"]'),
    "Archive list",
  );
  navigate("home");
  assign();
  expect(
    !one('input[value="' + second + '"]'),
    "Archived computer should not appear for assignment",
  );
  one("#close").click();
  navigate("history");
  select("#controls select", second);
  expect(all(".event").length === 2, "Archive preserves history");
  navigate("machines");
  one("#controls .seg button:last-child").click();
  row().querySelector(".restore").click();
  one(".archive-confirm").click();
  await waitForSave("Restore computer");
  expect(
    row() && one('#people [data-machine="' + second + '"]'),
    "Same ID restored",
  );
  one("#demo").click();
  expect(
    !document.body.textContent.includes("Research Mac") &&
      !document.body.textContent.includes("Aurora"),
    "Private machine leaked into demo",
  );
  manageFromSettings();
  expect(
    one("#addMachine").hidden &&
      !one(".device-actions .restore") && !one(".device-link, .cloud-help, .sync-toggle") &&
      all(".machine-line[data-machine]").length === 7,
    "Read-only demo directory",
  );
  one("#exit").click();
  await until(() => all(".agent").length === 5, "Exit multi-machine demo");

  // Model the existing /api contract inside this temporary test page only.
  const original = window.fetch;
  const local = await api(null, "local");
  await verifyFiles(local, { one, all, copy, expect, until, navigate, search });
  await verifyChat(local, {
    one,
    all,
    copy,
    expect,
    until,
    navigate,
    search,
    changeText,
    switchTo,
  });
  await verifyFollowUp(local, { one, expect, until, navigate, changeText });
  await verifyEnrollment(local, { one, expect, until, navigate });
  await verifyPairing(local, { one, expect, until, navigate });
  await verifySchedules(local, {
    one,
    all,
    copy,
    expect,
    until,
    navigate,
    search,
    changeText,
    switchTo,
  });
  const remote = {
    id: "remote",
    agent: "dot",
    title: "測試雲端",
    status: "waiting",
    note: "確認用字",
    version: 3,
    updated: Date.now(),
  };
  const snapshot = {
    ...local,
    origin: "https://workspace.example.invalid",
    machines: local.machines.map((m) => ({
      ...m,
      project: m.agent === "duet" ? "Writing" : m.project,
      remote: m.agent !== second,
      cloudName: m.name,
      cloudVersion: m.agent === second ? 0 : 1,
    })),
    multiMachine: true,
    local: false,
    rev: 9,
    sessionUntil: Date.now() + 60000,
    tasks: [
      ...local.tasks,
      remote,
      {
        ...remote,
        id: "external",
        title: "外部追蹤",
        ext: "external",
        agent: "grok",
        status: "blocked",
      },
    ],
    history: [
      ...local.history,
      {
        task: remote.id,
        who: "dot",
        note: remote.note,
        stamp: remote.updated,
        status: "waiting",
      },
    ],
    connections: ["dot", "grok"],
    expired: ["grok"],
    seen: [{ agent: "dot", seen: Date.now() }],
  };
  const sent = [];
  let expired = false;
  let failSnapshot = 0,
    lastSnapshotUrl = "";
  let rejectTracking = false;
  window.fetch = async (url, init) => {
    if (!url.startsWith("/api")) return original(url, init);
    if (expired) return Response.json({ error: "驗證失效" }, { status: 401 });
    if (!init.body) {
      lastSnapshotUrl = url;
      if (failSnapshot)
        return Response.json(
          { error: "Temporary failure" },
          { status: failSnapshot },
        );
      return Response.json(snapshot);
    }
    const body = JSON.parse(init.body);
    sent.push(body);
    if (body.op === "createMachine")
      Object.assign(snapshot.machines.find((m) => m.agent === body.agent),
        { remote: true, cloudVersion: 1, cloudName: body.name });
    if (body.op === "arm")
      snapshot.armed = [{ agent: body.agent, armed: Date.now() + 600000 }];
    if (body.op === "grok")
      snapshot.hooks = [{ agent: body.agent, expires: Date.now() + 900000 }];
    if (body.op === "track") {
      if (rejectTracking)
        return Response.json({ error: "Test denied" }, { status: 409 });
      snapshot.tracking = snapshot.tracking.filter((a) => a !== body.agent);
      if (body.enabled) snapshot.tracking.push(body.agent);
    }
    if (body.op === "reply")
      Object.assign(remote, {
        status: "working",
        who: "owner",
        answer: body.answer,
      });
    return Response.json({ ok: true });
  };
  try {
    navigate("home");
    await refresh(true);
    expect(
      one("#sync").textContent === copy("雲端已連線", "Cloud connected", "云端已连接") &&
        one("#syncDetail").textContent.includes(copy("驗證至", "Valid until", "验证至")),
      "Cloud indicator",
    );
    one("#new").click();
    sizeDraft("keep this draft");
    const goodCheck = lastRefresh;
    failSnapshot = 504;
    await refresh(true);
    expect(
      reconnecting &&
        !offline &&
        !model.local &&
        lastRefresh === goodCheck &&
        one("#sync").textContent === tr("reconnecting") &&
        !one("#login .primary") &&
        prompt.value === "keep this draft" &&
        one(".state").title.includes(tr("readTimedOut")),
      "A timeout keeps the last authorized view and draft, without a login prompt",
    );
    failSnapshot = 0;
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    try {
      window.dispatchEvent(new Event("online"));
      await until(
        () => !loading && !reconnecting,
        "Reconnect on network return",
      );
    } finally {
      delete document.hidden;
    }
    expect(
      lastSnapshotUrl === "/api" &&
        !one("#login").textContent &&
        one("#sync").textContent === tr("cloudMode") &&
        !sent.length &&
        prompt.value === "keep this draft",
      "Reconnect requests a full snapshot and never submits a draft",
    );
    sizeDraft("");
    navigate("home");
    expect(
      all("#agents .agent").length === 1 &&
        one('.agent[data-machine="dot"] .connection.ok') &&
        all("#people .grant-dot").length === 1 &&
        !one("#people [data-machine=grok]") &&
        !one(".origin"),
      "Only the active grant appears in the overview and sidebar",
    );
    expect(
      one(".grant-count").textContent === copy("已授權 1 台", "Paired · 1", "已授权 1 台"),
      "Localized grant count",
    );
    search("Research Mac");
    expect(
      !one("#machineResults button"),
      "Unregistered machine stays out of overview search",
    );
    search("");
    const machine = (id) => one('.machine-line[data-machine="' + id + '"]');
    const openConnection = (id) => {
      const link = machine(id).querySelector(".device-link");
      expect(link?.offsetWidth > 0, "Visible connection action for " + id);
      link.click();
    };
    one(".grant-count").click();
    expect(
      page === "machines" && !dlg.open &&
        all(".side-scroll [data-page=machines]").length === 1 &&
        all("#extras [data-page=machines]").length === 1 &&
        !one("#otherComputers, .other-toggle") && machine("grok").offsetWidth &&
        machine("dot").querySelector(".grant-dot") &&
        machine("dot").querySelector(".connection.ok"),
      "The directory shows existing computers in one list",
    );
    search("Research Mac");
    expect(machine(second)?.offsetWidth && !machine("dot"), "Find an unregistered computer directly");
    manageFromSettings();
    expect(
      one("#query").value === "Research Mac" && machine(second)?.offsetWidth && !machine("dot"),
      "Reopening the directory leaves the current search intact",
    );
    search("");
    openConnection("dot");
    expect(
      all("#content .grant-row").length === 1 &&
        all('#content [role="switch"]').length === 1 &&
        one(".connection-identity .connection.ok span")?.title &&
        one(".device-access .disconnect") && !one(".connection-options .disconnect") &&
        !one(".connection-help").open &&
        one('[data-sync-agent="dot"]').offsetWidth > 0 &&
        one('[data-sync-agent="dot"]').getAttribute("aria-checked") === "false",
      "Only the selected, authorized computer has a visible sync switch",
    );
    one("#close").click();
    expect(
      machine("grok").querySelector(".device-link").textContent === tr("reconnectMachine") &&
        machine("grok").querySelector(".connection.warn").textContent ===
          copy("授權過期", "Access expired", "授权过期"),
      "Expired grants available for reconnect",
    );
    openConnection("grok");
    expect(
      one(".pair-enroll .primary").textContent === tr("reconnectConfirm") &&
        !one("#content .sync-toggle, .pair-help") && !sent.length,
      "Expired grants require explicit confirmation before reconnecting",
    );
    one("#close").click();
    navigate("home");
    snapshot.armed = [{ agent: "duet", armed: Date.now() + 60000 }];
    snapshot.requests = [
      {
        agent: "muse",
        id: "test",
        label: "AB12CD34",
        until: Date.now() + 60000,
        callback: "https://example.invalid",
      },
    ];
    await refresh(true);
    expect(
      all(".agent").length === 1 &&
        one("#pairs details:not([open])") &&
        !one("#people [data-machine=muse]"),
      "Pairing is not a grant",
    );
    snapshot.armed = [];
    snapshot.requests = [];
    one("#people [data-machine=dot]").click();
    snapshot.connections = ["grok"];
    await refresh(true);
    expect(
      !one(".agent") &&
        !one("#people button") &&
        !one(".grant-dot") &&
        one(".grant-empty") &&
        !person,
      "Revocation clears selection and empty state retains a pairing action",
    );
    one(".grant-empty button").click();
    expect(
      page === "machines" && dlg.open && one(".platform-option[data-provider=dot]") &&
        machine("dot").querySelector(".device-link").offsetWidth > 0,
      "Empty workspace opens the same Add computer flow",
    );
    one("#close").click();
    snapshot.connections.push("dot");
    await refresh(true);
    expect(
      machine("dot").querySelector(".connection.ok") &&
        machine(second).offsetWidth && one("#people .grant-dot"),
      "Live grant restored in directory and sidebar",
    );
    navigate("inbox");
    expect(
      one(".origin").textContent === copy("本機", "Local", "本地") ||
        one(".origin").textContent === copy("原 App", "Tracked", "原应用"),
      "Inactive machines retain their tasks and source indicators in inbox",
    );
    all("button.item")
      .find((b) => b.textContent.includes("外部追蹤"))
      .click();
    expect(
      page === "thread" &&
        one("#replyBox").hidden &&
        one("#turnActions").textContent.includes(tr("trackedHint")),
      "External tasks are read-only",
    );
    one("#backThread").click();
    one("button.item:not(:has(.origin))").click();
    expect(
      !one("#replyBox").hidden &&
        one("#transcript").textContent.includes("確認用字"),
      "Reply in task thread",
    );
    changeText("#quickReply", "確認通過");
    one("#quickReply").dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        key: "Enter",
        cancelable: true,
      }),
    );
    await until(
      () => !busy && !quickSending && one("#replyBox").hidden,
      "Reply delivered",
    );
    expect(
      one("#transcript .mine:last-of-type p").textContent === "確認通過" &&
        !one("#quickReply").value,
      "User reply in timeline",
    );
    one("#backThread").click();
    expect(
      sent[0].op === "reply" &&
        sent[0].id === "remote" &&
        sent[0].version === 3 &&
        sent[0].answer === "確認通過",
      "Reply payload",
    );
    expect(all("button.item").length === 1, "Clearing cloud inbox");
    assign();
    expect(
      all(".choices label:not([hidden])").length === 1 &&
        one(".choices label:not([hidden]) .grant-dot"),
      "Only authorized recipients shown by default",
    );
    one(".other-targets").click();
    one("input[value=duet]").click();
    one("[name=title]").value = "測試派工";
    one("[name=detail]").value = "預期成果";
    await submit();
    expect(
      sent.length === 2 &&
        sent[1].op === "assign" &&
        sent[1].agent === "duet" &&
        sent[1].title === "測試派工" &&
        sent[1].detail === "預期成果" &&
        !("note" in sent[1]) &&
        !("stage" in sent[1]),
      "Cloud dispatch payload",
    );
    assign();
    one(".other-targets").click();
    one('input[value="' + second + '"]').click();
    expect(
      one(".actions .primary").textContent ===
        copy("儲存到本機", "Save on Mac", "保存到本地") &&
        one("[name=note]") &&
        !one("[name=note]").disabled,
      "Mixed mode isolates local-only machines",
    );
    one("#close").click();
    navigate("machines");
    openConnection(second);
    expect(
      one("#content .example").textContent.includes(second),
      "Machine registration must show ID",
    );
    one("#content .primary").click();
    await until(() => !busy && one('.pair-flow[data-step="connect"]'), "Registration opens pairing");
    expect(
      sent[2].op === "createMachine" &&
        sent[2].name === "Research Mac" &&
        sent[2].provider === "dot" &&
        sent[2].agent === second &&
        Object.keys(sent[2]).length === 4 && sent[3].op === "arm" && sent[3].agent === second,
      "Registration and the pairing window use the same ID",
    );
    one("#close").click();
    snapshot.armed = [];
    navigate("home");
    await refresh(true);
    expect(
      !one('.agent[data-machine="' + second + '"]'),
      "Cloud registration alone does not authorize",
    );
    snapshot.connections.push(second);
    await refresh(true);
    expect(
      all(".agent .connection.ok").length === 2 &&
        all("#people .grant-dot").length === 2,
      "Two independent granted Dot computers",
    );
    one('.agent[data-machine="' + second + '"] .square').click();
    expect(
      page === "write" && draftAgent === second,
      "Computer card directs to second Dot",
    );
    one("#advanced").click();
    one("[name=title]").value = "Send to second Dot";
    await submit();
    expect(
      sent[4].op === "assign" &&
        sent[4].agent === second &&
        !Object.hasOwn(sent[4], "note"),
      "Target second machine",
    );
    const extraGrok = "55551111-2222-4333-8444-000000000009";
    snapshot.agents[extraGrok] = "Grok B";
    snapshot.machines.push({
      agent: extraGrok,
      name: "Grok B",
      provider: "grok",
      project: "",
      archived: false,
      version: 0,
      cloudVersion: 1,
      remote: true,
      cloudName: "Grok B",
    });
    snapshot.connections.push(extraGrok);
    await refresh(true);
    one('.agent[data-machine="' + extraGrok + '"] .connection').click();
    expect(
      !one(".notification-settings").open && one(".sync-toggle").offsetWidth &&
        all(".grant-row").length === 1 &&
        one(".grant-row").dataset.machine === extraGrok,
      "The selected computer opens directly. Optional webhook instructions start folded",
    );
    one(".notification-settings > summary").click();
    expect(
      one(".notification-settings[open] [name=url]").offsetWidth > 0,
      "Grok settings belong to the selected machine",
    );
    one("details[open] [name=url]").value = "https://example.invalid/test";
    expect(
      one(".hook-note") && all(".hook-step").length === 2 &&
        one(".hook-step .pair-copy") && !one(".hook-edit"),
      "Optional Grok webhook steps appear after pairing",
    );
    one("details[open] [name=secret]").value = "Bearer mock-key-only";
    one("details[open] form").requestSubmit();
    await until(() => !busy && !!one(".hook-edit"), "Mock Grok webhook");
    expect(
      sent[5].agent === extraGrok && sent[5].op === "grok" &&
        sent[5].secret === "mock-key-only" && dlg.open &&
        !one(".hook-edit").open && !one(".hook-edit [name=secret]").value &&
        !one(".hook-edit [name=url]").value &&
        one('.grant-row .notification-settings[open] .hook-status[data-configured="true"]') &&
        !one(".hook-step") && one(".hook-setup .pair-copy") &&
        !one(".hook-setup").textContent.includes("mock-key-only"),
      "Second Grok webhook saved in place without keeping entered secrets",
    );
    one("#close").click();
    manageFromSettings();
    expect(!one("#extras #setup, #extras #syncSettings"), "No separate settings dialogs");
    const toggle = (id) => one('#content [data-sync-agent="' + id + '"]');
    const syncing = (id) => toggle(id).getAttribute("aria-checked") === "true";
    const syncState = (id) => machine(id).querySelector(".device-state").dataset.sync;
    openConnection(second);
    expect(
      !syncing(second) && !toggle("dot") &&
        syncState("dot") === "false" &&
        syncState(extraGrok) === "false" &&
        !syncState("muse") && !syncState("grok") &&
        toggle(second).getAttribute("aria-label").includes("Research Mac"),
      "Only this account's permissions can change",
    );
    const switchSync = async (id) => {
      const before = sent.length;
      const enabled = !syncing(id);
      toggle(id).click();
      toggle(id).click();
      await until(() => !busy, "Sync permission saved in place");
      const action = sent[before];
      expect(
        sent.length === before + 1 &&
          action.op === "track" &&
          action.agent === id &&
          action.enabled === enabled &&
          one("dialog[open]") &&
          !toggle(id).hasAttribute("aria-busy"),
        "One exact-machine permission change, keeping settings open",
      );
    };
    await switchSync(second);
    expect(
      syncing(second) && syncState(second) === "true" && syncState("dot") === "false",
      "Separate permissions for two Dots",
    );
    one("#close").click();
    openConnection(second);
    expect(syncing(second), "Permission retained when settings reopen");
    await switchSync(second);
    expect(!syncing(second), "Switch also disables reporting");
    one("#close").click();
    openConnection("dot");
    rejectTracking = true;
    await switchSync("dot");
    expect(
      !syncing("dot") && one("#warning").textContent.includes("Test denied"),
      "Rejected access change leaves confirmed permission visible",
    );
    snapshot.tracking = [second];
    await refresh(true);
    expect(syncState(second) === "true" && !syncing("dot"), "Sync changes refresh in place");
    snapshot.tracking = [second, "dot"];
    await refresh(true);
    expect(syncing("dot"), "The open computer updates without reopening the dialog");
    snapshot.tracking = [second];
    snapshot.connections = snapshot.connections.filter((a) => a !== "dot");
    await refresh(true);
    expect(
      !dlg.open && !authorized("dot") && !one('#people [data-machine="dot"]') &&
        !machine("dot").querySelector(".grant-dot") &&
        machine("dot").querySelector(".device-link").textContent === tr("resumeLink"),
      "Revocation removes paired access and keeps only the reconnect action in the directory",
    );
    snapshot.connections.push("dot");
    await refresh(true);
    one("#close").click();
    navigate("home");
    one("[data-view=tasks]").click();
    all("button.item")
      .find((b) => b.textContent.includes("測試雲端"))
      .click();
    expired = true;
    await refresh(true);
    expect(
      !one("dialog[open]") &&
        !document.body.textContent.includes("測試雲端") &&
        one("#sync").textContent === copy("本機模式", "Local mode", "本地模式") &&
        !one(".agent") &&
        !one(".grant-dot") &&
        one(".local-cards") &&
        one("#login").textContent.includes(
          copy("登入雲端", "Sign in to cloud", "登录云端"),
        ),
      "Expired access must reveal local data only",
    );
    expired = offline = false;
    snapshot.sessionUntil = Date.now() + 550;
    await refresh(true);
    failSnapshot = 503;
    await refresh(true);
    expect(reconnecting && !model.local, "Network interruption before expiry");
    await until(
      () => offline && model?.local,
      "Expiry still locks while reconnecting",
    );
    expect(
      !reconnecting &&
        !lastInterruption &&
        one("#login .primary") &&
        !one(".grant-dot"),
      "Expiry cancels any automatic cloud retry",
    );
  } finally {
    window.fetch = original;
  }
  return (
    "OK (" +
    initial +
    ") — Solo OFF opening, multi-machine create, rename, filters, archive, restore, guided pairing, Muse client ID, multi-account resume, registration and dispatch, switching languages, 24h follow-up, quick progress, roles, task, decision, drag, reopen, history, search, demo isolation, simulated cloud dispatch, reply and sign-out, scaled composer, file library and filters, attachment picker/drop, SHA-256, limits, staging, cancel, retry, draft publish, expiry, quota, manual-only downloads, all cleanup states and session isolation, unified directory, per-device sync, paired-only overview, pending/expired/revoked grants, reconnect, sidebar, daily summary, activity/task views, storage reminders and refresh continuity, conversation composer, Enter and IME, local save, draft preservation, multi-Dot targeting, activity feed, threaded replies, conflict and text-size guards, inline upload cancellation, schedule prompt and payload preview, v0.10 compatibility, reports, private marks, cloud schedule previews, past and next runs, reply links, monitor and dispatch states, plus menu and shortcut routes"
  );
}

// No mock route falls through to the network. No results are read or written.
function fileFixture(local) {
  const now = Date.now(),
    hour = 3600000;
  const lang = (zh, en) => (language === "en" ? en : zh);
  const task = (id, agent, title, note, status = "done") => ({
    id,
    agent,
    title,
    note,
    status,
    updated: now - 300000,
    version: 1,
  });
  const file = (id, task_id, name, bytes, h, direction = "output") => ({
    id,
    task_id,
    direction,
    name,
    bytes,
    expires: now + h * hour,
    created: now + (h - (direction === "output" ? 72 : 48)) * hour,
  });
  const second =
    local.machines.find(
      (m) => !["muse", "dot", "grok", "duet"].includes(m.agent),
    )?.agent || crypto.randomUUID();
  const agents = {
    muse: "Muse 01",
    dot: "Dot 01",
    grok: "Grok Bot 01",
    duet: "Claude Duet",
    [second]: "Dot 02",
  };
  const agentsList = Object.entries(agents).map(([agent, name]) => ({
    agent,
    name,
    provider: agent === second ? "dot" : agent,
    project:
      agent === "dot" || agent === "duet"
        ? lang("產品開發", "Product")
        : lang("品牌企劃", "Brand"),
    remote: agent !== second,
    archived: false,
    cloudVersion: 1,
    cloudName: name,
  }));
  const snapshot = {
    ...local,
    origin: "https://workspace.example.invalid",
    local: false,
    rev: 100,
    multiMachine: true,
    sessionUntil: now + 600000,
    agents,
    machines: agentsList,
    roles: {
      muse: tr("museRole"),
      dot: tr("dotRole"),
      grok: tr("grokRole"),
      duet: tr("duetRole"),
      [second]: tr("demoRoleResearch"),
    },
    connections: ["dot", "muse", "grok"],
    expired: ["grok"],
    seen: [
      { agent: "dot", seen: now - 120000 },
      { agent: "muse", seen: now - 360000 },
    ],
    requests: [],
    armed: [],
    hooks: [],
    history: [],
    tasks: [
      task(
        "hero",
        "muse",
        lang("設計夏季新品主視覺", "Summer collection artwork"),
        lang(
          "已完成兩種比例，請確認首圖裁切。",
          "Both sizes are ready. Please check the cover crop.",
        ),
        "waiting",
      ),
      task(
        "report",
        "dot",
        lang("整理訪談洞察與建議", "Customer interview findings"),
        lang(
          "已整理 12 份訪談，附上逐項分析與建議。",
          "Analyzed 12 interviews and attached a report.",
        ),
      ),
      task(
        "guide",
        "duet",
        lang("校對產品使用手冊", "Review the product guide"),
        lang(
          "已核對中英文對照與頁碼。",
          "Checked pagination and translations.",
        ),
      ),
      {
        ...task(
          "draft-test",
          "muse",
          lang("製作社群封面", "Social cover design"),
          "",
          "draft",
        ),
        personal: 1,
        detail: lang(
          "請製作兩款直式封面。",
          "Please prepare two portrait covers.",
        ),
      },
    ],
    files: [
      file("cover", "hero", "Summer-cover@2x.png", 12468352, 3.25),
      file("report-file", "report", "Interview-insights.pdf", 3452000, 19.65),
      file("guide-file", "guide", "Product-guide-v3.docx", 816200, 37.1),
      file("art", "hero", "Summer-collection.zip", 58210000, 53.25),
      file("brief", "hero", "Campaign-brief.pdf", 1730000, 16.6, "input"),
      file("notes", "report", "Interviews.csv", 164000, 30, "input"),
    ],
    storage: { used: 6560000000, limit: 8000000000, maxFile: 100000000 },
  };
  const state = {
    snapshot,
    second,
    gets: [],
    uploads: [],
    downloads: [],
    sent: [],
    unknown: [],
    cloud: "deleted",
  };
  window.fetch = async (url, init) => {
    const fail = (error = "附件傳輸失敗。", status = 400) =>
      Response.json({ error }, { status });
    if (url === "/local" && !init.body) return Response.json(local);
    if (state.expire && init.body) return fail("請重新登入雲端。", 401);
    if (url.startsWith("/api") && !init.body) {
      state.gets.push(url);
      return Response.json(
        state.unchanged && url.includes("?rev=")
          ? { unchanged: true, sessionUntil: snapshot.sessionUntil }
          : snapshot,
      );
    }
    if (url === "/files/input") {
      const f = init.body;
      state.uploads.push(init);
      if (state.failInput === state.uploads.length) return fail();
      if (state.hold) await state.hold;
      const stored = file(
        crypto.randomUUID(),
        null,
        f.name,
        f.size,
        48,
        "input",
      );
      init.savedId = stored.id;
      return Response.json({ ok: true, file: stored });
    }
    if (url === "/files/download") {
      const { id } = JSON.parse(init.body);
      state.downloads.push(init);
      if (state.failDownload)
        return fail("寫入或驗證失敗，未要求刪除雲端檔案。");
      if (state.hold) await state.hold;
      const f = snapshot.files.find((f) => f.id === id);
      if (!f) return fail("成果已過期或不存在。");
      if (state.cloud !== "unconfirmed")
        snapshot.files = snapshot.files.filter((x) => x !== f);
      return Response.json({
        ok: true,
        cloud: state.cloud,
        path:
          "/Example/MiceCrew/local-data/results/download-" + id + "/" + f.name,
        bytes: f.bytes,
        sha256: "0".repeat(64),
      });
    }
    if (url === "/api" && init.body) {
      const body = JSON.parse(init.body);
      state.sent.push(body);
      if (body.op === "assign" && state.lost) {
        snapshot.tasks.push(
          task("local-" + body.draft, body.agent, body.title, "", "queued"),
        );
        throw new TypeError("Lost mock response");
      }
      if (["assign", "publishDraft", "discard_input"].includes(body.op))
        return Response.json({ ok: true });
    }
    state.unknown.push(url);
    return fail();
  };
  return state;
}
function mockSelection(files, drop = false) {
  const dt = new DataTransfer();
  for (const file of files) dt.items.add(file);
  if (drop) {
    const event = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "dataTransfer", { value: dt });
    document.querySelector(".drop-files").dispatchEvent(event);
  } else {
    const input = document.querySelector(".attachment-picker input[type=file]");
    input.files = dt.files;
    input.dispatchEvent(new Event("change"));
  }
}

async function verifyFiles(
  local,
  { one, all, copy, expect, until, navigate, search },
) {
  const original = window.fetch;
  const sim = fileFixture(local),
    s = sim.snapshot;
  const button = () => one("#content .actions .primary");
  const close = () => one("#close").click();
  const pick = (...files) => mockSelection(files);
  const drop = (...files) => mockSelection(files, true);
  const a = new File(["abc"], "圖稿 01.pdf"),
    b = new File(["data"], "brief.txt");
  const startTask = () => {
    assign();
    one("input[value=dot]").click();
    one("[name=title]").value = "Design";
  };
  const idle = () => !busy && !loading;
  const finished = () => !dlg.open && idle();
  const authLocked = () =>
    offline &&
    model?.local &&
    !dlg.open &&
    !one('[data-page="files"]') &&
    one("#fileSummary").hidden;
  try {
    navigate("home");
    assign();
    expect(
      !one(".attachment-picker") && !one('[data-page="files"]'),
      "Local mode isolation",
    );
    close();
    await refresh(true);
    expect(
      one(".storage-meter.high") &&
        one(".storage-meter").textContent.includes("1.44 GB") &&
        one(".file-summary-link.urgent") &&
        one('[data-page="files"] .counter').textContent === "4",
      "Storage and urgent results in overview",
    );
    expect(
      one("#lastCheck").textContent &&
        !one("#quota").hidden &&
        one("#panel").hidden,
      "Visible sync time, capacity available and one view",
    );
    expect(
      !one("#lowStorage").hidden && one("#quota").closest("#extras") &&
        one("#tabs [data-page=files]").textContent.includes(tr("sideFiles")),
      "High usage surfaces one warning and keeps the full meter in settings",
    );
    one("#extras summary").click();
    one("#quota").click();
    expect(
      page === "files" && !one("#extras").open && one("#lowStorage").hidden &&
        !sim.downloads.length,
      "Selecting capacity opens Files without a download",
    );
    navigate("home");
    const storage = s.storage,
      files = s.files,
      tasks = s.tasks;
    const connections = s.connections;
    s.files = [];
    s.storage = { ...storage, used: 0 };
    s.connections = ["dot"];
    s.tasks = [tasks.find((t) => t.agent === "dot")];
    const oldUpdate = s.tasks[0].updated;
    s.tasks[0].updated = Date.now();
    await refresh(true);
    expect(
      one("#fileSummary").hidden && one("#lowStorage").hidden &&
        !one(".empty") &&
        one(".spotlight") &&
        !one(".agent .square") &&
        one(".focus-line").textContent === tr("focusDoneOne"),
      "Quiet single-computer workspace has no empty panels",
    );
    assign();
    expect(
      one(".choices.solo .picked-status") &&
        one(".choices input:checked").value === "dot" &&
        one(".choices.solo .picked-status").textContent.includes(
          tr("paired"),
        ) &&
        one(".find-computer").hidden &&
        !one(".other-targets").hidden,
      "One paired target is clear, with a way to switch computers",
    );
    one(".other-targets").click();
    expect(
      !one(".find-computer").hidden &&
        !one(".choices.solo") &&
        !one(".picked-status"),
      "Searchable expanded computer picker",
    );
    close();
    one(".focus-line").click();
    expect(
      !one("#panel").hidden &&
        one("#controls select").value === "today" &&
        all("button.item").length === 1 &&
        !one(".agent"),
      "Click the daily focus to see today's completed work",
    );
    await refresh(true);
    expect(
      one("[data-view=tasks]").getAttribute("aria-pressed") === "true" &&
        one("#controls select").value === "today",
      "Refresh keeps the selected view and filter",
    );
    one("[data-view=activity]").click();
    s.tasks[0].updated = oldUpdate;
    s.tasks = tasks;
    s.connections = connections;
    s.files = files;
    s.storage = storage;
    await refresh(true);
    one(".file-summary-link").click();
    expect(
      page === "files" && !sim.downloads.length,
      "Reminder opens results without downloading",
    );
    navigate("home");
    delete s.storage;
    await refresh(true);
    startTask();
    expect(
      !one('[data-page="files"]') &&
        !one("input[type=file]") &&
        one("#fileSummary").hidden,
      "Older cloud without file support",
    );
    close();
    s.storage = storage;
    const { used } = s.storage;
    s.storage.used = 6400000000;
    await refresh(true);
    expect(one(".storage-meter.high"), "80% inclusive");
    s.storage.used = 6399999999;
    await refresh(true);
    expect(!one(".storage-meter.high"), "Below 80%");
    s.storage.used = s.storage.limit - 1;
    await refresh(true);
    assign();
    one(".other-targets").click();
    for (const target of ["duet", "grok", sim.second]) {
      one('input[value="' + target + '"]').click();
      expect(
        one(".drop-files").disabled && one("input[type=file]").disabled,
        "Block unpaired, expired and local targets",
      );
      drop(a);
      expect(!one(".queued-file"), "Reject files dropped on blocked target");
    }
    one("input[value=dot]").click();
    expect(
      !one(".drop-files").disabled &&
        one(".drop-files b").textContent ===
          copy("選擇檔案或拖放至此", "Choose files or drop them here", "选择文件或拖放到这里"),
      "Cloud picker language",
    );
    pick(a);
    expect(
      button().disabled && one(".file-notice").textContent.includes("1 B"),
      "Quota prevents any upload",
    );
    one(".queued-file button").click();
    expect(!button().disabled && !one(".queued-file"), "Removal");
    pick(new File([], "zero.txt"));
    expect(button().disabled && !one(".queued-file"), "Empty file rejected");
    expect(
      attachmentProblem({ size: 100000001, name: "big" }, 100000000) &&
        !attachmentProblem({ size: 100000000, name: "max" }, 100000000),
      "100 MB boundary",
    );
    drop(...Array.from({ length: 33 }, (_, i) => new File(["a"], "file" + i)));
    expect(
      button().disabled &&
        one(".file-notice").textContent.includes("32") &&
        !one(".queued-file"),
      "32 file limit, no partial selection",
    );
    one(".file-notice button").click();
    s.storage.used = used;
    await refresh(true);
    pick(a);
    drop(b);
    expect(
      all(".queued-file").length === 2 &&
        one(".queued-file").textContent.includes("3 B") &&
        one("input[value=muse]").disabled &&
        one(".actions button:nth-child(2)").disabled,
      "Picker and drop with locked target",
    );
    expect(
      !one("input[type=file]").name &&
        ![...new FormData(one("dialog form")).values()].some(
          (x) => x instanceof File,
        ) &&
        !JSON.stringify(localStorage).includes(a.name),
      "Files not serialized",
    );
    close();
    expect(
      !sim.uploads.length && !sim.sent.length,
      "Cancel before confirmation sends nothing",
    );
    startTask();
    pick(a);
    drop(b);
    sim.failInput = 2;
    button().click();
    await until(
      () => idle() && one(".queued-file.failed"),
      "Show failed upload",
    );
    expect(
      one("[name=title]").value === "Design" &&
        sim.uploads.length === 2 &&
        !sim.sent.length &&
        all(".queued-file").length === 2,
      "Preserve failed form without dispatch",
    );
    const first = sim.uploads[0],
      headers = first.headers;
    expect(
      first.method === "POST" &&
        first.body instanceof File &&
        (await first.body.text()) === "abc" &&
        headers["X-File-Name"] === encodeURIComponent(a.name) &&
        headers["X-File-SHA256"] ===
          "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" &&
        headers["Content-Type"] === "application/octet-stream" &&
        session &&
        headers["X-Hub"] === session,
      "Raw File, SHA-256, encoded filename, session",
    );
    button().click();
    button().click();
    await until(finished, "Resume partial upload");
    const sent = sim.sent[0];
    expect(
      sim.uploads.length === 3 &&
        sim.uploads[2].body.name === b.name &&
        sim.sent.length === 1 &&
        sent.op === "assign" &&
        sent.agent === "dot" &&
        sent.input_ids.join() ===
          [first.savedId, sim.uploads[2].savedId].join() &&
        !JSON.stringify(sent).includes(a.name),
      "Reuse complete uploads and bind once",
    );
    startTask();
    pick(a, b);
    sim.failInput = 5;
    button().click();
    await until(
      () => idle() && one(".queued-file.failed"),
      "Second partial upload",
    );
    close();
    await until(() => sim.sent.length === 2 && idle(), "Cancel staged uploads");
    expect(
      sim.sent[1].op === "discard_input" &&
        sim.sent[1].id === sim.uploads[3].savedId,
      "Discard only unbound inputs",
    );
    let release;
    startTask();
    drop(a, b);
    sim.hold = new Promise((resolve) => {
      release = resolve;
    });
    button().click();
    await until(() => sim.uploads.length === 6, "Mid-transfer cancel");
    expect(
      one(".actions .stop-upload").textContent === tr("stopUpload"),
      "Visible transfer cancellation",
    );
    one(".actions .stop-upload").click();
    release();
    sim.hold = null;
    await until(
      () => finished() && sim.sent.length === 3,
      "Discard in-flight file",
    );
    expect(
      sim.sent[2].op === "discard_input" && sim.uploads.length === 6,
      "Stop before next file and never assign",
    );
    detail(model.tasks.find((t) => t.personal));
    all("#content button")
      .find((x) => x.textContent === tr("assignTo", { name: "Muse 01" }))
      .click();
    drop(a);
    expect(sim.uploads.length === 6, "Staged draft selection is local");
    button().click();
    await until(finished, "Publish draft with attachments");
    expect(
      sim.sent[3].op === "publishDraft" &&
        sim.sent[3].id === "draft-test" &&
        sim.sent[3].version === 1 &&
        sim.sent[3].input_ids[0] === sim.uploads[6].savedId,
      "Publish uses exact version and input id",
    );
    startTask();
    pick(a);
    sim.lost = true;
    button().click();
    await until(finished, "Reconcile lost assignment response");
    expect(
      sim.sent.length === 5 && sim.sent[4].draft,
      "Avoid duplicate assignment on lost response",
    );
    sim.lost = false;
    navigate("files");
    expect(
      all(".download-mac").length === 4 &&
        all(".expiry.soon").length === 2 &&
        one(".file-item").dataset.file === "cover",
      "Expiration order and urgency",
    );
    const filter = (id, value) => {
      const input = one(id);
      input.value = value;
      input.dispatchEvent(new Event("change"));
    };
    expect(
      one("#fileFilters").hidden &&
        one("#fleetTools").hidden &&
        one("#fileSummary").hidden &&
        one(".library-capacity.high") &&
        one(".file-help").textContent === tr("resultsHelp") &&
        one("[data-file=cover] [data-kind=photo]") &&
        one("[data-file=report-file] [data-kind=pdf]") &&
        one("[data-file=cover] .download-mac")
          .getAttribute("aria-label")
          .includes(tr("downloadMac")),
      "Library, quota, file types and accessible download action",
    );
    one(".filter-files").click();
    filter("#fileFilters #platformFilter", "muse");
    expect(
      !one("#fileFilters").hidden &&
        all(".file-item").length === 2 &&
        all(".file-task").every((b) => b.textContent.includes("Muse 01")),
      "Filter by platform and preserve the full source label",
    );
    filter(
      "#fileFilters #projectFilter",
      s.machines.find((m) => m.agent === "muse").project,
    );
    filter("#fileFilters > select", "muse");
    one(".filter-files").click();
    const quota = one(".library-capacity summary");
    quota.click();
    await refresh(true);
    expect(
      one(".library-capacity[open]") &&
        one("#fileFilters").hidden &&
        one(".filter-files span").textContent === "3" &&
        all(".file-item").length === 2,
      "Active filters and storage details survive polling",
    );
    all("#controls .seg button")[1].click();
    expect(
      one("[data-file=brief]") &&
        !one(".download-mac") &&
        !sim.downloads.length &&
        one(".file-help").textContent === tr("inputHelp"),
      "Sent files are never download actions",
    );
    one(".filter-files + .square").click();
    expect(
      all(".file-item").length === 2 &&
        !person &&
        !platformFilter &&
        !projectFilter,
      "One click clears the three file filters",
    );
    all("#controls .seg button")[0].click();
    expect(
      all(".download-mac").length === 4 && !sim.downloads.length,
      "Tabs never trigger downloads",
    );
    search("interview");
    expect(all(".download-mac").length === 1, "File search");
    const typeGlobal = (value) => {
      const input = one("#workspaceInput");
      input.value = value;
      input.dispatchEvent(new Event("input"));
      return input;
    };
    const keyGlobal = (key, options = {}) =>
      one("#workspaceInput").dispatchEvent(
        new KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
          ...options,
        }),
      );
    one("#searchWorkspace").click();
    typeGlobal("Campaign-brief.pdf");
    expect(
      one('.find-hit[data-kind="files"] b')?.textContent ===
        "Campaign-brief.pdf" && one("#query").value === "interview",
      "Workspace results ignore page scopes without changing page search",
    );
    keyGlobal("Escape");
    expect(
      !dlg.open && one("#query").value === "interview",
      "Esc closes global search only",
    );
    search("Campaign-brief.pdf");
    expect(
      one(".file-other-tab")?.textContent.includes(tr("tab_input")),
      "Search looks across file tabs",
    );
    one(".file-other-tab").click();
    expect(
      fileTab === "input" &&
        one('[data-file="brief"]') &&
        !sim.downloads.length,
      "Jump to sent attachment only",
    );
    for (const dest of ["home", "files", "schedules", "machines", "history"]) {
      navigate(dest);
      document.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "k",
          metaKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );
      const input = typeGlobal("INTERVIEW-INSIGHTS.pdf");
      expect(
        one(".find-hit")?.dataset.kind === "files" &&
          one(".find-hit b").textContent === "Interview-insights.pdf",
        "Same file via Cmd-K from " + dest,
      );
      keyGlobal("Enter", { isComposing: true });
      expect(
        dlg.open && page === dest,
        "IME confirmation never opens a search result",
      );
      one('.find-types [data-kind="tasks"]').click();
      expect(
        !one(".find-hit") && one(".find-empty .link"),
        "No result in chosen category",
      );
      one(".find-empty .link").click();
      expect(
        input.value === "INTERVIEW-INSIGHTS.pdf" && one(".find-hit"),
        "Keep text across categories",
      );
      if (dest === "history") {
        keyGlobal("Enter");
        expect(
          page === "files" &&
            fileTab === "output" &&
            one('[data-file="report-file"]') &&
            !sim.downloads.length,
          "Jump to exact file without downloading",
        );
      } else keyGlobal("Escape");
    }
    focusSearch();
    one('.find-types [data-kind="machines"]').click();
    expect(
      all(".find-hit").length === 2 &&
        all(".find-hit").every((r) => r.dataset.kind === "machines"),
      "Cloud search lists only granted machines",
    );
    keyGlobal("ArrowDown");
    expect(
      one("#workspaceInput").getAttribute("aria-activedescendant") ===
        "ws-hit-1",
      "Keyboard result navigation",
    );
    keyGlobal("Escape");
    search("");
    one(".file-task").click();
    expect(
      all("#taskFiles .file-item").length === 3 &&
        all("#taskFiles .download-mac").length === 2 &&
        one("#taskFiles [data-file=brief]") &&
        !one("#taskFiles [data-file=brief] button"),
      "Attachments mapped to task, inputs never downloadable",
    );
    close();
    await until(() => !one("#taskFiles"), "Task dialog released");
    sim.unchanged = true;
    // A background test window is normally excluded from periodic refresh.
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    try {
      await refresh();
    } finally {
      delete document.hidden;
    }
    expect(
      sim.gets.at(-1).includes("?rev=") &&
        all(".file-center .download-mac").length === 4,
      "Unchanged snapshot retains files",
    );
    sim.unchanged = false;
    s.files.find((f) => f.id === "art").expires = Date.now() + 100;
    await refresh(true);
    await until(
      () => one("[data-file=art] .download-mac").disabled,
      "Live expiry countdown",
    );
    one("[data-file=art] .download-mac").click();
    expect(
      one("[data-file=art] .expiry b").textContent === tr("fileExpired") &&
        one('[data-page="files"] .counter').textContent === "3",
      "Expired result cannot be downloaded",
    );
    s.files = s.files.filter((f) => f.id !== "art");
    await refresh(true);
    expect(
      !sim.downloads.length && !one(".receipt") && !receipts.size,
      "Browsing, polling, expiry and disappearance never imply a download",
    );
    sim.failDownload = true;
    one("[data-file=cover] .download-mac").click();
    await until(
      () => one(".transfer-error") && !transfers.size,
      "Download error",
    );
    expect(
      !one(".receipt") &&
        one(".download-mac").textContent === tr("retryDownload"),
      "Show manual retry",
    );
    sim.failDownload = false;
    for (const [id, cloud, label] of [
      ["cover", "deleted", "cloudDeleted"],
      ["report-file", "pending", "cloudPending"],
      ["guide-file", "unconfirmed", "cloudUnknown"],
    ]) {
      const count = sim.downloads.length,
        gets = sim.gets.length;
      sim.cloud = cloud;
      sim.hold = new Promise((resolve) => {
        release = resolve;
      });
      const selector = '[data-file="' + id + '"] .download-mac';
      const action = one(selector);
      action.click();
      action.click();
      one(selector).click();
      expect(
        sim.downloads.length === count + 1 && one(selector).disabled,
        "Suppress duplicate download requests",
      );
      release();
      sim.hold = null;
      await until(
        () => !transfers.size && one(".receipt"),
        "Download receipt for " + cloud,
      );
      expect(
        sim.gets.length > gets &&
          sim.gets.at(-1) === "/api" &&
          one(".receipt b").textContent === tr(label) &&
          one(".result-path").hidden &&
          one(".path-toggle").getAttribute("aria-expanded") === "false" &&
          one(".result-path").textContent.includes("download-" + id + "/") &&
          one(".copy-path") &&
          sim.downloads.at(-1).body === JSON.stringify({ id }),
        "Refresh full snapshot and show exact path with " + cloud,
      );
    }
    all("#controls .seg button")[2].click();
    expect(
      all(".receipt").length === 3 &&
        !one(".download-mac") &&
        !one('[data-page="files"] .counter') &&
        sim.downloads.length === 4 &&
        sim.sent.length === 5 &&
        !sim.unknown.length,
      "Session receipts, no extra delete/ack",
    );
    let copied = "";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (x) => {
          copied = x;
        },
      },
    });
    try {
      const toggle = one(".path-toggle");
      toggle.click();
      expect(
        !one(".result-path").hidden &&
          toggle.getAttribute("aria-expanded") === "true" &&
          toggle.getAttribute("aria-controls") === one(".result-path").id &&
          all(".result-path:not([hidden])").length === 1,
        "Show only the selected saved path",
      );
      renderList();
      expect(
        !one(".result-path").hidden,
        "Keep selected location visible after refresh",
      );
      one(".path-toggle").click();
      expect(
        one(".result-path").hidden && sim.downloads.length === 4,
        "Hide storage location without a new request",
      );
      one(".copy-path").click();
      await until(
        () => one(".copy-path").textContent === tr("pathCopied"),
        "Copy verified path",
      );
      expect(
        one(".result-path").hidden &&
          copied === one(".result-path").textContent,
        "Copy exact path without opening it",
      );
    } finally {
      delete navigator.clipboard;
    }
    s.machines.find((m) => m.agent === sim.second).remote = true;
    s.connections.push(sim.second);
    await refresh(true);
    startTask();
    one('input[value="' + sim.second + '"]').click();
    pick(b);
    button().click();
    await until(finished, "Registered second Dot attachment");
    expect(
      sim.sent.length === 6 &&
        sim.sent[5].agent === sim.second &&
        sim.sent[5].input_ids[0] === sim.uploads.at(-1).savedId,
      "Per-machine attachment isolation",
    );
    await demo();
    expect(
      preview &&
        !one(".attachment-picker") &&
        !one("[data-page=files]") &&
        !one(".download-mac") &&
        !one(".receipt") &&
        !document.body.textContent.includes("Interview-insights") &&
        !receipts.size,
      "Demo is isolated from attachments and paths",
    );
    await demo();
    startTask();
    pick(a);
    sim.expire = true;
    button().click();
    await until(
      () => authLocked() && idle(),
      "Upload 401 clears cloud fields and locks",
    );
    expect(
      !one(".attachment-picker") && !document.body.textContent.includes(a.name),
      "No file leaked on login expiry",
    );
    offline = false;
    authError = "";
    sim.expire = false;
    await refresh(true);
    navigate("files");
    sim.expire = true;
    one(".download-mac").click();
    await until(authLocked, "Download 401 locks");
    expect(
      !one(".result-path") && !one(".download-mac") && !sim.unknown.length,
      "No receipts after lock",
    );
  } finally {
    window.fetch = original;
    offline = false;
    authError = "";
    await refresh(true);
  }
}

async function verifyChat(
  local,
  { one, all, copy, expect, until, navigate, search, changeText, switchTo },
) {
  const original = window.fetch,
    originalLanguage = language;
  const sim = fileFixture(local),
    s = sim.snapshot;
  const idle = () => !busy && !quickSending && !loading;
  const enter = (selector, extra = {}) =>
    one(selector).dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "Enter",
        ...extra,
      }),
    );
  const choose = (id) =>
    one('.recipient-option[data-agent="' + id + '"]').click();
  const draft = (text) => changeText("#prompt", text);
  const asFile = new File(["abc"], "brief.txt");
  const drop = () => {
    const dt = new DataTransfer();
    dt.items.add(asFile);
    const event = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "dataTransfer", { value: dt });
    one("#prompt").dispatchEvent(event);
  };
  try {
    resetWriter();
    await refresh(true);
    one("#new").click();
    expect(
      page === "write" &&
        !one("#writer").hidden &&
        one("#panel").hidden &&
        !one("#threadFiles button"),
      "New chat opens main composer",
    );
    expect(
      !draftAgent &&
        all(".activity-row").length === 2 &&
        all("#recentList button").length === 3 &&
        !sim.downloads.length,
      "Only authorized activity and recents",
    );
    expect(
      one(".activity-row").dataset.agent === "muse" &&
        one(".activity-row").textContent.includes(s.tasks[0].note),
      "Needs attention comes first",
    );
    const toggler = one("#foldMachines");
    toggler.click();
    renderNav();
    expect(
      one("#people").hidden &&
        one("#manageSlot [data-page=machines]") &&
        !one("#tabs [data-page=machines]") &&
        toggler.getAttribute("aria-expanded") === "false",
      "Collapse authorized computers",
    );
    toggler.click();
    navigatePage(3);
    expect(page === "history", "History shortcut ignores sidebar order");
    navigatePage(4);
    expect(page === "machines", "Computer shortcut ignores sidebar order");
    one("#new").click();
    draft("My unsent request\nMac only for now");
    enter("#prompt", { isComposing: true });
    enter("#prompt", { shiftKey: true });
    expect(
      one("#recipientMenu").hidden && !sim.sent.length,
      "IME composition and Shift+Enter cannot submit",
    );
    enter("#prompt");
    expect(
      all(".recipient-option").length === 2 &&
        !one(".recipient-option[data-agent=grok]") &&
        !one(".recipient-option[data-agent=duet]"),
      "Choose a paired computer before sending",
    );
    choose("dot");
    one("#advanced").click();
    expect(
      one("input[name=title]").value === "My unsent request" &&
        one("[name=detail]").value === "Mac only for now" &&
        one(".choices :checked").value === "dot",
      "Detailed form uses draft and exact computer",
    );
    one("#close").click();
    switchTo(language === "en" ? "zh-Hant" : "en");
    await refresh(true);
    one("#recentList button[data-task=hero]").click();
    expect(
      page === "thread" &&
        all("#threadFiles .download-mac").length === 2 &&
        !sim.downloads.length,
      "Mapped task attachments never auto-download",
    );
    // Exercise the real transcript and clipboard without touching the Mac clipboard.
    const summaryTask = { ...s.tasks[0], status: "done", who: "muse" };
    const transfer =
      "CDAE1340｜Summer-cover@2x.png｜1440×900 RGB PNG｜12468352 bytes｜SHA-256 " +
      "c4".repeat(32) +
      "。已以完整授權 headers（含指定 User-Agent）、Content-Length 12468352 直接 HTTPS PUT 原檔，不跟隨轉址。HTTP 200，ok=true；list_files 證實檔名、大小一致。";
    summaryTask.note = transfer;
    const instruction =
      "第一張封面已確認，請保留這次的輸出設定。" +
      "保留顏色與尺寸，請一併回報檔名與大小。".repeat(7);
    const originalHistory = model.history;
    const botLine = "#transcript .turn:not(.mine)";
    const ownerLine = "#transcript .turn.mine:has(.disclosure)";
    const now = Date.now();
    const history = [
      { task: "hero", who: "muse", stamp: now, status: "done", note: transfer },
      {
        task: "hero",
        who: "owner",
        stamp: now - 100,
        status: "working",
        note: instruction,
      },
    ];
    let copied = "";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value) => {
          copied = value;
        },
      },
    });
    try {
      model.history = history;
      buildTranscript(summaryTask);
      expect(
        one(botLine + " p").textContent ===
          "Summer-cover@2x.png · 1440 × 900 · " + fileSize(12468352) &&
          one(botLine + " .disclosure").textContent ===
            tr("technicalDetails") &&
          one(ownerLine + " .disclosure").textContent ===
            tr("showFullMessage") &&
          !one("#transcript").textContent.includes("SHA-256") &&
          !one("#transcript").textContent.includes(instruction) &&
          !one(".turn.mine:first-child .disclosure"),
        "Readable completed report, short prompt and long owner reply",
      );
      expect(
        delivery(summaryTask) === one(botLine + " p").textContent &&
          delivery({ ...summaryTask, status: "blocked" }) === transfer &&
          historyRows("c4".repeat(32), "").some(
            (row) => row.h.note === transfer,
          ),
        "Summarize the activity and board without removing history search matches",
      );
      one(botLine + " .square").click();
      expect(
        copied === transfer,
        "Collapsed report copies original checksum and text",
      );
      one(ownerLine + " .square").click();
      expect(
        copied === instruction,
        "Collapsed request copies full instruction",
      );
      one(botLine + " .disclosure").click();
      one(ownerLine + " .disclosure").click();
      buildTranscript(summaryTask);
      expect(
        one(botLine + " p").textContent === transfer &&
          one(ownerLine + " p").textContent === instruction &&
          all("#transcript .disclosure[aria-expanded=true]").length === 2,
        "Expanded messages survive refresh",
      );
      one(ownerLine + " .disclosure").click();
      one(botLine + " .disclosure").click();
      expect(
        !one("#transcript").textContent.includes("SHA-256"),
        "Collapse technical details again",
      );
      navigator.clipboard.writeText = async () => {
        throw Error("denied");
      };
      one(botLine + " .square").click();
      await until(
        () =>
          one(botLine + " p").textContent === transfer &&
          window.getSelection().toString() === transfer,
        "Clipboard fallback selects the original report",
      );
      window.getSelection().removeAllRanges();

      model.history = [];
      for (const status of ["waiting", "blocked", "working"]) {
        buildTranscript({ ...summaryTask, status });
        expect(
          !one(botLine + " .disclosure") &&
            one(botLine + " p").textContent === transfer,
          "Keep " + status + " messages visible",
        );
      }
      for (const more of [
        "HTTP 403",
        "HTTPS PUT 失敗，請重新授權。",
        "list_files 確認大小不符。",
        "Please choose which version to keep.",
        "ok=false",
        "The client has one question.",
      ]) {
        buildTranscript({ ...summaryTask, note: transfer + more });
        expect(
          !one(botLine + " .disclosure") &&
            one(botLine + " p").textContent === transfer + more,
          "Keep warnings or unrecognized notes visible",
        );
      }
      const english =
        "cover.png | 1,240,000 bytes | 1200x800 | SHA256: " +
        "a".repeat(64) +
        ". HTTPS PUT with all headers. HTTP 200, ok=true. list_files confirmed name and size.";
      const output = { name: "cover.png", direction: "output", bytes: 1240000 };
      expect(
        fileReportPreview(english, [output]) ===
          tr("imageReturned", { type: "PNG" }) + " · 1200 × 800" &&
          fileReportPreview(english, [
            { ...output, direction: "input" },
          ]).startsWith("cover.png") &&
          fileReportPreview(english, [{ ...output, bytes: 20 }]).startsWith(
            "cover.png",
          ) &&
          !fileReportPreview(english.replace("a".repeat(64), "abc")) &&
          !fileReportPreview("Keep this explanation in full. " + english),
        "Only deduplicate an unambiguous output, never treat an input or a malformed report as a receipt",
      );
      expect(
        requestPreview("Short text") === "" &&
          requestPreview("Line\n".repeat(10)).length < 30 &&
          requestPreview("🧑‍🎨".repeat(120)).endsWith("🧑‍🎨…") &&
          !sim.downloads.length &&
          !sim.unknown.length,
        "Fold pasted requests safely, without network calls",
      );
    } finally {
      delete navigator.clipboard;
      model.history = originalHistory;
      buildTranscript(activeTask());
      error("");
    }

    const reply = one("#quickReply");
    expect(
      reply.clientWidth &&
        getComputedStyle(reply).overflowY === "hidden" &&
        reply.scrollWidth <= reply.clientWidth + 1,
      "Reply placeholder fits at native zoom",
    );
    changeText("#quickReply", "For Muse");
    navigate("board");
    one("#new").click();
    expect(
      one("#prompt").value === "My unsent request\nMac only for now" &&
        draftAgent === "dot",
      "Return to draft after refresh, language and navigation",
    );
    one(".activity-row").click();
    expect(
      one("#quickReply").value === "For Muse",
      "Recover unsent thread reply",
    );
    s.tasks[0].version += 1;
    await refresh(true);
    expect(
      one("#sendReply").disabled &&
        one("#turnActions .link").textContent === tr("confirmLatest"),
      "Block stale reply after remote change",
    );
    one("#turnActions .link").click();
    expect(!one("#sendReply").disabled, "Reviewed update");
    changeText("#quickReply", "");
    one("#backThread").click();
    switchTo(originalLanguage);
    draft("測試".repeat(2001));
    enter("#prompt");
    expect(
      one("#sendQuick").disabled && !sim.sent.length,
      "Long pasted content is never silently truncated",
    );
    const long = "Test".repeat(70) + "🪁";
    const split = taskParts(long);
    expect(
      split.title.length <= 140 && split.detail === long,
      "Keep complete long prompt",
    );
    draft("Keep this text");
    s.connections = ["muse"];
    await refresh(true);
    expect(
      !draftAgent &&
        one("#prompt").value === "Keep this text" &&
        !one("#recipient .grant-dot"),
      "No silent retargeting on revocation",
    );
    s.machines.find((m) => m.agent === sim.second).remote = true;
    s.connections = ["muse", "dot", sim.second];
    await refresh(true);
    one("#recipient").click();
    choose(sim.second);
    drop();
    enter("#prompt");
    expect(
      !sim.sent.length &&
        !sim.uploads.length &&
        one("#recipient").disabled &&
        one("#draftFiles .queued-file .file-kind") &&
        one("#draftFiles .queued-file .square") &&
        !one("#draftFiles .attachment-summary").hidden,
      "No upload or recipient change before explicit send",
    );
    navigate("inbox");
    await refresh(true);
    one("#new").click();
    expect(
      one("#draftFiles .queued-file") &&
        draftAgent === sim.second &&
        !sim.uploads.length,
      "Attachment preserved across views",
    );
    sim.failInput = 1;
    one("#sendQuick").click();
    await until(
      () => idle() && one("#draftFiles .file-notice span"),
      "Inline attachment failure",
    );
    expect(
      !sim.sent.length &&
        !one("#sendQuick").disabled &&
        one("#prompt").value === "Keep this text",
      "Failure retains composer",
    );
    sim.lost = true;
    one("#sendQuick").click();
    one("#sendQuick").click();
    await until(
      () => idle() && page === "thread",
      "Open assigned task after lost response",
    );
    expect(
      sim.sent.length === 1 &&
        sim.sent[0].agent === sim.second &&
        sim.sent[0].input_ids[0] === sim.uploads[1].savedId &&
        activeTask().id === "local-" + sim.sent[0].draft &&
        one("#replyBox").hidden,
      "Attachment sent once to the selected Dot",
    );
    one("#new").click();
    expect(!hasDraft(), "No old draft or attachments after success");
    draft("Simple text\nSecond line");
    sim.lost = false;
    enter("#prompt");
    await until(idle, "Send plain text");
    expect(
      sim.sent.length === 2 &&
        sim.sent[1].detail === "Second line" &&
        sim.sent[1].title === "Simple text" &&
        sim.sent[1].agent === sim.second &&
        !sim.sent[1].input_ids,
      "Plain Enter payload",
    );
    draft("Stop a transfer");
    drop();
    let release;
    sim.hold = new Promise((resolve) => (release = resolve));
    one("#sendQuick").click();
    await until(
      () => sim.uploads.length === 3 && !one("#stopQuick").hidden,
      "Stop button available during inline upload",
    );
    one("#stopQuick").click();
    release();
    sim.hold = null;
    await until(
      () => idle() && sim.sent.length === 3 && !one("#draftFiles .queued-file"),
      "Cancel selected upload",
    );
    expect(
      sim.sent[2].op === "discard_input" &&
        one("#prompt").value === "Stop a transfer" &&
        !one("#recipient").disabled,
      "Cancellation cleans staged ID and keeps task text",
    );
    draft("Local only");
    one("#recipient").click();
    all("#recipientMenu .seg button")[1].click();
    choose("muse");
    expect(
      one("#attach").hidden && one("#recipient .local-chip"),
      "Visible local boundary",
    );
    one("#advanced").click();
    expect(
      !one("#content .attachment-picker") &&
        one("#content .actions .primary").textContent === tr("saveLocal"),
      "Local options cannot switch destination",
    );
    one("#close").click();
    const baseFetch = window.fetch;
    const writes = [];
    window.fetch = async (url, init) => {
      if (url === "/local" && init.body) {
        const b = JSON.parse(init.body);
        writes.push(b);
        s.tasks.push({
          ...b,
          id: "new-local",
          personal: 1,
          version: 1,
          status: "draft",
          updated: Date.now(),
        });
        return Response.json({ ok: true });
      }
      return baseFetch(url, init);
    };
    enter("#prompt");
    await until(
      () => idle() && page === "thread" && activeTask()?.personal,
      "Local composer save",
    );
    expect(
      writes.length === 1 &&
        writes[0].title === "Local only" &&
        !writes[0].draft &&
        sim.sent.length === 3,
      "Separate local save route",
    );
    one("#new").click();
    one("#recipient").click();
    all("#recipientMenu .seg button")[0].click();
    choose("muse");
    draft("Session-only data");
    drop();
    sim.expire = true;
    one("#sendQuick").click();
    await until(
      () => idle() && !hasDraft() && model?.local,
      "Clear inline draft and files on 401",
    );
    expect(
      !one(".queued-file") &&
        !one(".grant-dot") &&
        !one("#prompt").value &&
        !one("#quickReply").value &&
        !sim.downloads.length &&
        !sim.unknown.length,
      "Session-only data cleared",
    );
  } finally {
    window.fetch = original;
    offline = false;
    authError = "";
    await refresh(true);
    navigate("home");
  }
}

async function verifyFollowUp(
  local,
  { one, expect, until, navigate, changeText },
) {
  const original = window.fetch;
  const sim = fileFixture(local),
    s = sim.snapshot,
    base = window.fetch;
  const task = s.tasks.find((t) => t.id === "report");
  const originalNote = task.note;
  s.supportsFollowUp = true;
  s.supportsConsecutiveReplies = true;
  task.who = task.agent;
  const post = (who, status, note) => {
    const stamp = Date.now();
    s.history.unshift({
      task: task.id,
      stamp,
      who,
      status,
      note,
      queued_reply: status === "queued" && who === "owner",
    });
    Object.assign(task, {
      who,
      status,
      updated: stamp,
      version: task.version + 1,
    });
    if (who === "owner") task.answer = note;
    else task.note = note;
    s.rev++;
  };
  post(task.agent, "done", originalNote);
  const sent = [];
  let delay = null,
    pickup = "",
    failNext = false;
  window.fetch = async (url, init) => {
    if (url === "/api" && init?.body) {
      const b = JSON.parse(init.body);
      if (delay) await delay;
      if (failNext) {
        failNext = false;
        return Response.json({ error: "Temporary failure" }, { status: 503 });
      }
      if (pickup === "before") {
        pickup = "";
        post(task.agent, "working", "");
      }
      if (b.version !== task.version)
        return Response.json({ error: "Version changed" }, { status: 409 });
      sent.push(b);
      post("owner", task.status === "queued" ? "queued" : "working", b.answer);
      if (pickup === "after") {
        pickup = "";
        post(task.agent, "working", "");
      }
      return Response.json({ ok: true });
    }
    return base(url, init);
  };
  try {
    resetWriter();
    navigate("home");
    await refresh(true);
    openThread(task);
    const hint = one("#memoryHint"),
      field = one("#quickReply");
    const button = one("#sendReply");
    expect(
      !one("#replyBox").hidden &&
        !hint.hidden &&
        hint.textContent.includes(tr("memoryHint")) &&
        hint.title === tr("memoryHelp") &&
        field.getAttribute("aria-describedby") === "memoryHint" &&
        !one("#turnActions button") &&
        one("#turnActions").textContent.includes(tr("followUpKey")),
      "Direct completed task offers a follow-up and an upper-right memory hint",
    );
    changeText("#quickReply", "Reply in the original thread");
    one("#new").click();
    expect(
      page === "write" &&
        draftAgent === task.agent &&
        !localDraft() &&
        !one("#prompt").value &&
        !sent.length,
      "New chat keeps the same computer and starts with an empty composer",
    );
    chooseDraft("muse", false);
    changeText("#prompt", "Separate draft for Muse");
    openThread(task);
    expect(
      field.value === "Reply in the original thread" &&
        !one("#turnActions button"),
      "Keep a reply separate from a new chat draft without a second shortcut",
    );
    one("#quickWrite").click();
    expect(
      page === "write" &&
        draftAgent === "muse" &&
        one("#prompt").value === "Separate draft for Muse" &&
        !sent.length,
      "New chat restores an existing draft with its original recipient",
    );
    resetWriter();
    openThread(task);
    const firstVersion = task.version;
    changeText("#quickReply", "Explain point two");
    button.click();
    button.click();
    await until(
      () => !busy && !quickSending && sent.length === 1,
      "Send one continuation",
    );
    expect(
      sent[0].op === "reply" &&
        sent[0].follow_up &&
        sent[0].agent === task.agent &&
        sent[0].id === task.id &&
        sent[0].version === firstVersion &&
        sent[0].answer === "Explain point two" &&
        !("detail" in sent[0]) &&
        activeTask()?.status === "working" &&
        one("#transcript").textContent.includes(originalNote) &&
        one("#transcript").textContent.includes(sent[0].answer) &&
        !one("#turnActions button") &&
        one("#threadFiles .file-item") &&
        !sim.downloads.length,
      "Stay on the original task without copying earlier messages or downloading files",
    );
    changeText("#quickReply", "What about the third?");
    let release;
    delay = new Promise((resolve) => {
      release = resolve;
    });
    button.click();
    changeText("#quickReply", "Include links");
    field.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      }),
    );
    changeText("#quickReply", "Working draft");
    expect(
      !field.readOnly &&
        !button.disabled &&
        sent.length === 1 &&
        one("#transcript").textContent.includes("What about the third?") &&
        one("#transcript").textContent.includes("Include links") &&
        one("#turnActions").textContent.includes(tr("replyKey")),
      "Type and send more messages while an earlier turn is in transit",
    );
    delay = null;
    release();
    await until(
      () => !busy && !quickSending && sent.length === 3,
      "Deliver consecutive replies",
    );
    expect(
      sent[1].answer === "What about the third?" &&
        sent[2].answer === "Include links" &&
        sent[1].version === firstVersion + 1 &&
        sent[2].version === firstVersion + 2 &&
        field.value === "Working draft" &&
        !button.disabled &&
        one("#transcript").textContent.split("Include links").length === 2,
      "Preserve message order and a draft typed during refresh without duplicates",
    );
    post(task.agent, "working", "Here are more details.");
    await refresh(true);
    expect(
      field.value === "Working draft" &&
        button.disabled &&
        one("#turnActions .link").textContent === tr("confirmLatest"),
      "Review a new report before sending a pending draft",
    );
    one("#turnActions .link").click();
    button.click();
    await until(
      () => !busy && !quickSending && sent.length === 4,
      "Send a follow-up during work",
    );
    expect(
      sent[3].follow_up &&
        sent[3].id === task.id &&
        sent[3].version === firstVersion + 4 &&
        sent[3].answer === "Working draft",
      "Use the current version and same computer",
    );
    post(task.agent, "done", "Final report");
    await refresh(true);
    expect(
      !one("#replyBox").hidden &&
        !field.value &&
        one("#transcript").textContent.includes("Final report"),
      "Keep the composer available when the next answer finishes",
    );
    Object.assign(task, {
      status: "queued",
      who: "owner",
      note: "",
      answer: "",
    });
    await refresh(true);
    changeText("#quickReply", "Before pickup");
    button.click();
    await until(
      () => !busy && !quickSending && sent.length === 5,
      "Send while queued",
    );
    expect(
      activeTask().status === "queued" &&
        !one("#turnActions button") &&
        one("#transcript").textContent.includes("Before pickup"),
      "Keep a queued task claimable and show the added message",
    );
    failNext = true;
    changeText("#quickReply", "Return this");
    button.click();
    changeText("#quickReply", "And this");
    button.click();
    await until(() => !busy && !quickSending, "Recover unsent text");
    expect(
      field.value === "Return this\nAnd this" && sent.length === 5,
      "Do not drop or silently replay a burst after failure",
    );
    changeText("#quickReply", "");
    for (const when of ["before", "after"]) {
      Object.assign(task, { status: "queued", who: "owner", note: "" });
      await refresh(true);
      const version = task.version;
      const offset = sent.length;
      pickup = when;
      changeText("#quickReply", "First " + when);
      button.click();
      changeText("#quickReply", "Second " + when);
      button.click();
      changeText("#quickReply", "Still typing");
      await until(() => !busy && !quickSending, "Claim during delivery");
      expect(
        sent.length === offset + 2 &&
          sent[offset].version === version + (when === "before" ? 1 : 0) &&
          sent[offset].answer === "First " + when &&
          sent[offset + 1].version === version + 2 &&
          sent[offset + 1].answer === "Second " + when &&
          field.value === "Still typing" &&
          !button.disabled,
        "A pickup " + when + " the first reply must not interrupt typing",
      );
      changeText("#quickReply", "");
    }
    post(task.agent, "done", "Final report");
    await refresh(true);
    for (const patch of [
      { schedule_id: "slot" },
      { ext: "native" },
      { status: "cancelled" },
      { agent: "duet" },
    ]) {
      const old = { ...task };
      Object.assign(task, patch);
      await refresh(true);
      expect(
        one("#replyBox").hidden && hint.hidden && !one("#turnActions button"),
        "Protect unrelated records from follow-up",
      );
      for (const key of Object.keys(patch)) task[key] = old[key];
    }
    await refresh(true);
    one("#backThread").click();
    expect(
      hint.hidden && !sim.unknown.length && !sim.sent.length,
      "No memory hint outside cloud conversations",
    );
  } finally {
    window.fetch = original;
    resetWriter();
    await refresh(true);
    navigate("home");
  }
}

async function verifyEnrollment(local, { one, expect, until, navigate }) {
  const original = window.fetch;
  const { snapshot: s } = fileFixture(local);
  const read = window.fetch;
  const second = crypto.randomUUID();
  const preset = s.machines.find((m) => m.agent === "muse");
  Object.assign(preset, { name: "Meta Muse", cloudName: "Meta Muse", version: 1, project: "" });
  s.agents.muse = preset.name;
  delete s.roles.muse;
  s.tasks = [];
  s.seen = [];
  s.connections = ["dot", "grok"];
  s.expired = ["grok"];
  s.tracking = [];
  s.schedules = [];
  s.authorizing = [];
  const calls = [];
  let rejectRegistration = false;
  let dismissWhileSaving = false;
  window.fetch = async (url, init) => {
    if (url === "/muse-client")
      return Response.json({ origin: s.origin, clientId: "public.demo" });
    if (!init?.body || !["/local", "/api"].includes(url)) return read(url, init);
    const b = JSON.parse(init.body);
    calls.push(b);
    const m = s.machines.find((x) => x.agent === b.agent);
    if (url === "/local" && b.op === "saveMachine") {
      const agent = b.agent || (dismissWhileSaving ? crypto.randomUUID() : second);
      const row = m || { agent, remote: false, cloudVersion: 0, version: 0 };
      if (!m) s.machines.push(row);
      Object.assign(row, { name: b.name, project: b.project, provider: b.provider, version: row.version + 1 });
      s.agents[agent] = b.name;
      s.roles[agent] = b.job;
      if (dismissWhileSaving) one("#close").click();
      return Response.json({ ok: true, agent });
    }
    if (b.op === "createMachine" && rejectRegistration)
      return Response.json({ error: "Test registration failure" }, { status: 409 });
    if (b.op === "createMachine" || b.op === "renameMachine")
      Object.assign(m, { remote: true, cloudVersion: m.cloudVersion + 1, cloudName: b.name });
    else if (b.op === "arm")
      s.armed = [{ agent: b.agent, armed: Date.now() + 600000 }];
    else if (b.op === "revoke") {
      s.connections = s.connections.filter((id) => id !== b.agent);
      s.expired = [];
    } else throw Error("Unexpected registration action");
    return Response.json({ ok: true });
  };
  const open = () => one("#addMachine").click();
  const pick = () => one(".platform-option[data-provider=muse]").click();
  const connectedStep = (id) => until(
    () => !busy && one('.pair-flow[data-step="connect"]')?.dataset.machine === id,
    "Go straight to the connector for " + id,
  );
  try {
    await refresh(true);
    navigate("machines");
    expect(!one('.machine-line[data-machine=muse]') && one('.machine-line[data-machine=duet]'),
      "Hide untouched defaults but retain configured computers");
    open();
    expect(document.querySelectorAll(".platform-option").length === 4 &&
      !one(".resume-machine[data-machine=muse]") && !calls.length,
      "Offer all four platforms without creating a computer");
    pick();
    expect(one(".computer-form [name=name]").value === "Meta Muse", "Use the free default name");
    one(".computer-form [name=name]").value = "Muse Work";
    one(".computer-form [name=project]").value = "private project";
    one(".computer-form [name=job]").value = "private role";
    one(".computer-form .primary").click();
    await connectedStep("muse");
    expect(
      calls.map((b) => b.op).join() === "saveMachine,renameMachine,arm" &&
        calls.every((b) => b.agent === "muse") && calls[1].version === 1 &&
        !JSON.stringify(calls.slice(1)).includes("private") &&
        one(".pair-address") && !one(".approve-pairing"),
      "First account reuses its default ID and opens pairing without approving it",
    );
    one("#close").click();
    open();
    pick();
    await connectedStep("muse");
    expect(calls.length === 3, "Resume the open window without creating a duplicate");
    s.armed = [];
    s.connections.push("muse");
    await refresh(true);
    expect(one('.pair-flow[data-step="done"]'), "Finish in the same dialog");
    one("#close").click();
    open();
    pick();
    rejectRegistration = true;
    one(".computer-form .primary").click();
    await until(() => !busy && one(".add-computer .primary"), "Registration failure keeps saved computer");
    expect(calls[3].op === "saveMachine" && !calls[3].agent &&
      calls[4].op === "createMachine" && calls[4].agent === second &&
      one('.machine-line[data-machine="' + second + '"] .device-link') &&
      authorized("muse") && calls.length === 5, "Failed registration never opens another window");
    one("#close").click();
    open();
    pick();
    one('.resume-machine[data-machine="' + second + '"]').click();
    rejectRegistration = false;
    one(".pair-enroll .primary").click();
    await connectedStep(second);
    expect(calls[5].agent === second && calls[5].op === "createMachine" &&
      calls[6].agent === second && calls[6].op === "arm" && authorized("muse"),
      "Resume the saved second ID without touching the first grant");
    one("#close").click();
    one(".machine-line[data-machine=grok] .device-link").click();
    expect(calls.length === 7 && one(".pair-enroll .primary").textContent === tr("reconnectConfirm"),
      "Reconnecting an expired grant waits for confirmation");
    one(".pair-enroll .primary").click();
    await connectedStep("grok");
    expect(calls[7].op === "revoke" && calls[8].op === "arm" &&
      calls.slice(7).every((b) => b.agent === "grok"), "Renew only the selected expired grant");
    one("#close").click();
    open();
    one(".platform-option[data-provider=dot]").click();
    dismissWhileSaving = true;
    one(".computer-form .primary").click();
    await until(() => !busy && !dlg.open && calls.length >= 10, "Dismiss during local save");
    expect(calls.length === 10 && calls[9].op === "saveMachine" &&
      one('.machine-line[data-machine="' + s.machines.at(-1).agent + '"] .device-link'),
      "Closing during save leaves the local computer available without registering or arming it");
  } finally {
    if (dlg.open) dlg.close();
    window.fetch = original;
    await refresh(true);
    navigate("home");
  }
}

async function verifyPairing(local, { one, expect, until, navigate }) {
  const real = window.fetch,
    sim = fileFixture(local),
    base = window.fetch,
    s = sim.snapshot;
  s.connections = ["dot", "grok"];
  s.expired = [];
  s.authorizing = [];
  const first = s.machines.find((m) => m.agent === "muse");
  first.cloudName = "Meta Muse";
  const second = crypto.randomUUID();
  s.agents[second] = "Muse 02";
  s.machines.push({ ...first, agent: second, name: "Muse 02", cloudName: "Muse 02" });
  const url = s.origin + "/mcp";
  const clientId = "mock-public-muse.." + "A".repeat(320) + ".end";
  let clientReads = 0, failClient = false;
  const clientReady = () => until(
    () => one(".pair-client input")?.value === clientId,
    "Show a complete Muse client ID",
  );
  let copied = "";
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: async (value) => { copied = value; } },
  });
  const sent = [];
  const button = () => one(".approve-pairing");
  const stage = (step) => one("dialog[open] .pair-flow")?.dataset.step === step;
  const settled = (step) =>
    until(() => !busy && stage(step), "Pairing stage " + step);
  const request = (id) => ({
    id,
    agent: "muse",
    label: id.slice(0, 8),
    until: Date.now() + 300000,
    callback: "https://example.invalid/pair",
  });
  window.fetch = async (url, init) => {
    if (url === "/muse-client") {
      clientReads++;
      if (failClient) return Response.json({}, { status: 503 });
      return Response.json({ origin: s.origin, clientId });
    }
    if (url !== "/api" || !init?.body) return base(url, init);
    const b = JSON.parse(init.body);
    sent.push(b);
    if (b.op === "arm")
      s.armed = [{ agent: b.agent, armed: Date.now() + 600000 }];
    else if (b.op === "closePairing") {
      s.armed = [];
      s.requests = [];
    } else if (b.op === "approve") {
      s.requests = [];
      s.authorizing = [{ agent: "muse", until: Date.now() + 300000 }];
    } else throw Error("Unexpected operation in pairing dialog");
    s.rev++;
    return Response.json({ ok: true });
  };
  try {
    navigate("home");
    await refresh(true);
    navigate("machines");
    for (const [id, path, field] of [
      ["duet", "Customize", "Remote MCP server URL"],
      ["grok", "Remote HTTPS", "Server URL"],
      ["dot", "Plugins", "Connection"],
    ]) {
      setup(id);
      one(".guide-toggle")?.click();
      const guide = one(".pair-guide");
      expect(
        !one(".pair-client, .muse-sign-in") && !clientReads &&
          guide?.offsetWidth && guide.textContent.includes(path) &&
          guide.textContent.includes(field) &&
          (one(".pair-url input")?.value || one(".pair-address code")?.textContent) === url,
        "Provider-specific MCP guide for " + id,
      );
      one("#close").click();
    }
    one('.machine-line[data-machine="muse"] .device-link').click();
    const origin = s.origin;
    s.origin = "";
    await refresh(true);
    expect(
      !one(".open-pairing, .pair-address") && one(".pair-body").textContent.includes(tr("noAddress")),
      "Never offer an incomplete URL",
    );
    failClient = true;
    s.origin = origin;
    await refresh(true);
    await until(() => one(".pair-client button"), "Retry a failed client ID lookup");
    expect(
      one(".pair-client button").textContent === tr("retry") &&
        one(".pair-client input").hidden && !sent.length,
      "Never copy an unavailable ID or start a pairing request",
    );
    failClient = false;
    one(".pair-client button").click();
    await clientReady();
    one(".pair-address-heading button").click();
    expect(
      stage("ready") && one(".pair-address code").textContent === url &&
        one(".pair-guide b").textContent.includes("Custom connectors") &&
        one(".pair-guide p").textContent.includes("MCP server URL") &&
        one(".pair-body").textContent.includes(tr("museAccount", { name: "Muse 01" })) &&
        one(".pair-guide").textContent.includes("Client Secret") &&
        one(".pair-guide .muse-sign-in").textContent.includes("muse.ai") &&
        !one(".pair-address .pair-copies") && copied === url && !sent.length,
      "Preview and copy only the public URL before opening pairing",
    );
    one(".pair-client button").click();
    expect(
      copied === clientId && one(".pair-client input").readOnly &&
        dlg.scrollWidth <= dlg.clientWidth + 1 && !sent.length,
      "Copy the entire public ID independently of the URL without horizontal overflow",
    );
    one(".open-pairing").click();
    await settled("connect");
    await clientReady();
    one(".pair-address .pair-copies button").click();
    expect(
      sent[0].agent === "muse" &&
        one(".pair-address code").textContent === url && copied === assistantText.setup(url, "muse") &&
        !copied.includes(clientId) && copied.includes("Client ID") && !copied.includes("DCR") &&
        one(".pair-clock").textContent,
      "Show the correct address, chat prompt and deadline",
    );
    one("#close").click();
    setup(second);
    expect(
      !one(".open-pairing, .pair-address") &&
        one(".pair-body").textContent.includes(tr("samePlatformBusy", { name: "Muse 01" })),
      "Do not direct a second account to the first account’s pairing window",
    );
    one("#close").click();
    one('.machine-line[data-machine="grok"] .device-link').click();
    one(".notification-settings > summary").click();
    const key = one(".grant-row [name=secret]");
    key.value = "mock-webhook-draft";
    one(".pair-resume").click();
    expect(stage("connect"), "Resume an existing pairing without losing a webhook draft");
    const firstWindow = s.armed[0].armed;
    one(".pair-live .link").click();
    await settled("ready");
    expect(
      sent[1].armed === firstWindow && sent[1].op === "closePairing",
      "Cancel only the displayed window",
    );
    one(".open-pairing").click();
    await settled("connect");
    s.armed = [];
    s.requests = [request("FirstReq-old")];
    await refresh(true);
    const old = button();
    expect(
      stage("review") &&
        one(".pair-code").textContent === "FirstReq" &&
        one(".pair-body").textContent.includes("Meta Muse · muse") &&
        one(".muse-sign-in").textContent === tr("museSignIn") &&
        !one(".pair-flow .pair-address") &&
        sent.length === 3,
      "Review inside the open dialog, never auto-approve",
    );
    s.requests = [request("NextCode-new")];
    await refresh(true);
    old.click();
    expect(
      sent.length === 3 && one(".pair-code").textContent === "NextCode",
      "A detached confirmation cannot approve another request",
    );
    one(".decline-pairing").click();
    await settled("ready");
    expect(
      sent[3].op === "closePairing" &&
        sent[3].id === "NextCode-new" &&
        key.value === "mock-webhook-draft" &&
        key.isConnected,
      "Decline only this request, preserve unrelated webhook draft",
    );
    s.requests = [request("LastCode-final")];
    await refresh(true);
    one("#close").click();
    navigate("machines");
    const resume = one('.machine-line[data-machine="muse"] .device-link');
    expect(resume.offsetWidth && !one('#people [data-machine="muse"]'),
      "Pending approval stays visible only in management");
    resume.click();
    expect(
      stage("review") && one(".pair-code").textContent === "LastCode",
      "Resume review from settings",
    );
    button().click();
    await settled("finishing");
    expect(
      sent[4].op === "approve" &&
        sent[4].id === "LastCode-final" &&
        !authorized("muse") &&
        one(".pair-steps li:last-child").getAttribute("aria-current") === "step" &&
        one(".pair-body").textContent.includes(tr("museSignIn")) &&
        one(".pair-body").textContent.includes(tr("museWaitForGrant", { name: "Muse 01" })) &&
        !button(),
      "Approval waits for the token exchange",
    );
    s.authorizing = [];
    s.connections.push("muse");
    await refresh(true);
    expect(
      stage("done") && authorized("muse") && !one(".pair-code") &&
        one(".pair-next").textContent.includes("Muse 02"),
      "Grant appears without leaving settings",
    );
    one(".pair-next").click();
    await clientReady();
    one(".pair-client button").click();
    expect(
      stage("ready") && one(".pair-flow").dataset.machine === second &&
        copied === clientId &&
        one(".pair-flow .pair-address code").textContent === url &&
        one(".pair-flow .pair-guide b").textContent.includes("Custom connectors") &&
        sent.length === 5,
      "Preview the same endpoint for another Muse without automatically arming it",
    );
    one(".open-pairing").click();
    await settled("connect");
    expect(sent[5].agent === second && authorized("muse"), "Arm the exact second Muse");
    s.armed = [];
    s.connections.push(second);
    await refresh(true);
    expect(stage("done") && !one(".pair-next"), "No more unpaired Muse accounts");
    const reads = clientReads;
    one(".pair-actions .primary").click();
    await clientReady();
    expect(
      one(".granted-machines [data-sync-agent]").dataset.syncAgent === second &&
        sent.length === 6 && clientReads === reads + 1 &&
        one(".pair-help .pair-guide").hidden && one(".pair-help .pair-client input").offsetWidth &&
        one(".pair-url input").value === url && one(".pair-url input").readOnly &&
        one(".pair-url button").getAttribute("aria-label") === tr("pairCopyURL") &&
        one(".pair-client button").getAttribute("aria-label") === tr("copyMuseClientId") &&
        dlg.scrollWidth <= dlg.clientWidth + 1,
      "Show both connection fields and distinct copy actions with the guide closed",
    );
    one(".pair-url button").click();
    expect(copied === url, "Copy full MCP URL from settings");
    one(".pair-client button").click();
    expect(copied === clientId, "Copy full Muse client ID from settings");
    one(".guide-toggle").click();
    expect(
      one(".guide-toggle").getAttribute("aria-expanded") === "true" &&
        one("#connectionGuide").offsetWidth && one("#connectionGuide .muse-sign-in") &&
        one("#connectionGuide").textContent.includes("Client Secret") &&
        clientReads === reads + 1 && sent.length === 6,
      "Expand pairing help without registering again or affecting either grant",
    );
    one(".guide-toggle").click();
    one(".notification-settings summary").click();
    one(".connection-help summary").click();
    expect(
      one(".pair-guide").hidden && one(".notification-settings p").textContent === tr("museSetup") &&
        one(".connection-help .pair-copy").offsetWidth,
      "Pickup and shared instructions work independently of the pairing guide",
    );
    const confirmRevoke = window.confirm;
    let question;
    try {
      window.confirm = (message) => { question = message; return false; };
      one(".device-access .disconnect").click();
      expect(
        question === tr("confirmRevoke", { name: "Muse 02" }) &&
          sent.length === 6 && authorized("muse") && authorized(second),
        "Identify the selected account before revoking and preserve both grants on cancel",
      );
    } finally {
      window.confirm = confirmRevoke;
    }
    const write = navigator.clipboard.writeText;
    navigator.clipboard.writeText = async () => { throw Error("Clipboard unavailable"); };
    one(".pair-client button").click();
    const field = one(".pair-help .pair-client input");
    await until(
      () => field.selectionStart === 0 && field.selectionEnd === clientId.length,
      "Select the full client ID if WebKit blocks clipboard access",
    );
    navigator.clipboard.writeText = write;
    one("#close").click();
    s.requests = [
      { ...request("ExpireMe-more"), agent: "duet", until: Date.now() - 1 },
    ];
    await refresh(true);
    one("#pairs summary").click();
    one("#pairs .pair button").click();
    expect(
      stage("review") && button().disabled,
      "Expired requests cannot be approved from the workspace shortcut",
    );
  } finally {
    delete navigator.clipboard;
    if (dlg.open) dlg.close();
    window.fetch = real;
    await refresh(true);
    navigate("home");
  }
}

// Only the mock receives dispatches. The app stores marks inside the same
// temporary test root as the disposable local database.
async function verifySchedules(
  local,
  { one, all, copy, expect, until, navigate, search, changeText, switchTo },
) {
  const original = window.fetch,
    originalLanguage = language;
  const sim = fileFixture(local),
    s = sim.snapshot;
  const idle = () => !busy && !quickSending && !loading;
  const pick = (selector, value) => {
    const control = one(selector);
    control.value = String(value);
    control.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const select = (name, value) =>
    pick('.plan-editor [name="' + name + '"]', value);
  const apply = () => one(".plan-editor button.primary").click();
  const rows = () => all("#schedulePage .plan-link");
  try {
    resetWriter();
    const fake = "Schedule report | active | Every day | Asia/Taipei";
    s.tasks[2].title = "Scheduled daily job";
    s.tasks[2].ext = "scheduled-123";
    s.tasks[2].who = "owner";
    s.tasks[2].note = fake;
    s.history = [
      { who: "owner", task: "guide", note: fake, stamp: Date.now() },
      { who: "grok", task: "guide", note: fake, stamp: Date.now() - 30000 },
    ];
    await refresh(true);
    expect(
      markStore && !scheduleIndex.size,
      "Do not infer schedules from names, tracked jobs, other agents or owner quotes",
    );
    navigatePage(6);
    expect(
      !one("#schedulePage").hidden &&
        one(".plans-empty") &&
        !rows().length &&
        one("#panel").hidden,
      "Schedule shortcut and empty state",
    );
    one(".plans-toolbar .primary").click();
    expect(
      page === "write" && one(".plan-editor") && !sim.sent.length,
      "Schedule action leads to the composer",
    );
    select("frequency", "custom");
    select("spec", "Time | injected");
    expect(
      one(".plan-editor .primary").disabled,
      "Reject ambiguous custom schedules",
    );
    select("frequency", "interval");
    select("interval", 30);
    expect(one(".plan-sample").textContent.includes("30"), "Interval preview");
    select("frequency", "monthly");
    select("monthday", 28);
    expect(one(".plan-sample").textContent.includes("28"), "Monthly preview");
    select("frequency", "weekly");
    select("weekday", 5);
    select("clock", "16:30");
    select("zone", "Asia/Taipei");
    const previewText = one(".plan-preview p").textContent;
    expect(
      previewText.startsWith(messages.schedPrompt[1] + "\n") &&
        previewText.includes("Every Friday 16:30 | Asia/Taipei") &&
        !/\p{Script=Han}/u.test(previewText),
      "Preview the opening instruction before applying",
    );
    apply();
    expect(
      !dlg.open &&
        draftSchedule?.day === 5 &&
        one("#scheduleDraft").textContent.includes("16:30"),
      "Schedule draft with a time zone",
    );
    chooseDraft("dot", false);
    one(".fold-activity").click();
    await refresh(true);
    expect(
      !one(".activity-row") &&
        one(".fold-activity").getAttribute("aria-expanded") === "false",
      "Collapsed activity survives refresh",
    );
    one(".fold-activity").click();
    changeText("#prompt", "X".repeat(3999));
    expect(
      one("#sendQuick").disabled &&
        one("#draftHint").textContent === tr("scheduleLong"),
      "Count the request against the detail limit",
    );
    const originalPrompt = "Schedule test\nKeep this text";
    changeText("#prompt", originalPrompt);
    const draftPreview = () => one("#schedulePreface p").textContent;
    const expectedDetails = previewText.replace(
      "\n\n",
      "\n\nKeep this text\n\n",
    );
    expect(
      !one("#schedulePreface").hidden &&
        one("#schedulePreface b").textContent === "Schedule test" &&
        draftPreview() === expectedDetails &&
        one("#prompt").value === originalPrompt,
      "Preview the exact message, preserve the original typing",
    );
    one("#schedulePreface summary").click();
    expect(one("#schedulePreface").open, "Open the inline preview");
    switchTo(originalLanguage === "en" ? "zh-Hant" : "en");
    expect(
      draftPreview() === expectedDetails &&
        one("#prompt").value === originalPrompt,
      "Switching languages preserves the English template and owner input",
    );
    switchTo(originalLanguage);
    one("#scheduleDraft").click();
    expect(
      one(".plan-preview p").textContent === expectedDetails &&
        one(".plan-preview b").textContent === "Schedule test",
      "Inline and dialog previews agree",
    );
    select("clock", "11:15");
    apply();
    expect(
      draftPreview().includes("11:15") &&
        !draftPreview().includes("16:30") &&
        draftPreview().split(messages.schedPrompt[1]).length === 2,
      "Replace the schedule without stacking prompts",
    );
    one("#scheduleDraft").click();
    select("clock", "16:30");
    apply();
    one("#schedulePreface summary").click();
    one("#composePlus").click();
    expect(
      !one("#composeMenu").hidden &&
        !one("#attach").hidden &&
        one("#advanced span").textContent === tr("advanced"),
      "Secondary task controls in the plus menu",
    );
    one("#advanced").click();
    expect(
      dlg.open &&
        one("#composeMenu").hidden &&
        one('[name="detail"]').value === expectedDetails &&
        one('[name="title"]').value === "Schedule test",
      "Advanced form keeps schedule",
    );
    one("#close").click();
    navigate("schedules");
    one("#new").click();
    await refresh(true);
    expect(
      draftSchedule && one("#sendQuick").textContent === tr("sendTask"),
      "Schedule preserved after navigation and sync",
    );
    one("#prompt").dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        key: "Enter",
        cancelable: true,
      }),
    );
    expect(
      !sim.sent.length && !busy && !quickSending,
      "No schedule request from Return",
    );
    one("#sendQuick").click();
    await until(
      () => idle() && sim.sent.length === 1,
      "Explicitly send a setup request",
    );
    const b = sim.sent[0];
    expect(
      b.op === "assign" &&
        b.agent === "dot" &&
        b.title === "Schedule test" &&
        b.detail === expectedDetails &&
        one("#schedulePreface").hidden &&
        !draftPreview() &&
        !("schedule" in b) &&
        !draftSchedule,
      "Use the existing assignment API",
    );
    s.tasks[1].title = b.title;
    s.tasks[1].detail = b.detail;
    s.tasks[1].who = "dot";
    s.tasks[1].note = b.detail;
    s.tasks[0].note = "Progress\n排程回報｜已暫停｜每天 09:00｜Asia/Taipei";
    s.tasks[0].who = "muse";
    s.tasks[3].detail = b.detail;
    const now = Date.now();
    s.tasks[2].schedule = {
      state: "active",
      summary: "Hourly",
      timezone: "Asia/Taipei",
      next_run_at: now + 3600000,
      reported_at: now,
    };
    await refresh(true);
    navigate("schedules");
    expect(
      rows().length === 4 &&
        one(".plan-state.schedUnconfirmed") &&
        one(".plan-state.schedDraft") &&
        one(".plan-state.paused") &&
        one(".plan-state.active") &&
        rows()[0].dataset.task === "guide",
      "Separate closed, draft, paused and explicitly reported states",
    );
    pick(".plans-toolbar select", "requested");
    expect(rows().length === 2, "Requests filter");
    pick(".plans-toolbar select", "reported");
    expect(rows().length === 2, "Reports filter");
    pick(".plans-toolbar select:nth-of-type(2)", "duet");
    expect(rows().length === 1, "Schedules by computer");
    search("Not listed");
    expect(!rows().length && one(".plans-empty"), "Schedule search");
    one(".plans-empty button").click();
    expect(rows().length === 4, "Clear schedule filters");
    search("hourly");
    rows()[0].click();
    expect(
      page === "thread" &&
        one("#threadPlan .reported.active") &&
        closed(activeTask()),
      "Schedule and task lifecycles are independent",
    );
    one("#threadPlan button").click();
    expect(
      !one(".plan-editor") && one(".plan-original .reported.active"),
      "Read the reported schedule before adding a private mark",
    );
    one("#close").click();
    one("#backThread").click();
    expect(
      page === "schedules" &&
        rows().length === 1 &&
        one("#query").value === "hourly",
      "Return to search",
    );
    search("");
    s.tasks[2].schedule.next_run_at = now - 10000;
    s.history.unshift({
      who: "dot",
      task: "report",
      stamp: now,
      note: fake + " | 2030-01-02T12:00:00+08:00",
    });
    await refresh(true);
    expect(
      scheduleOf(model.tasks[1]).reported &&
        scheduleOf(model.tasks[1]).next ===
          Date.parse("2030-01-02T12:00:00+08:00") &&
        nextLabel(scheduleOf(model.tasks[2])) === tr("schedOld"),
      "Read explicit agent history and age old next runs",
    );
    openThread(model.tasks[1]);
    expect(
      one(".mine .request-details") &&
        !one(".mine .request-details").open &&
        one(".mine .request-details").textContent.includes(previewText) &&
        one(".mine p").textContent === originalPrompt &&
        one(".turn:not(.mine) .request-details").textContent.includes(fake),
      "Keep original request and report details accessible",
    );
    const scheduledTask = activeTask();
    const originalDetails = scheduledTask.detail;
    const marker = previewText.split("\n")[1];
    const report = previewText.split("\n").at(-1);
    for (const i of [0, 1]) {
      const prefix = marker.replace("Schedule request", messages.schedReqLine[i]);
      const legacy = [prefix, messages.schedInstruction[i], report].join("\n");
      scheduledTask.detail = "Legacy content\n\n" + legacy;
      expect(
        splitScheduledText(scheduledTask)?.body === "Legacy content",
        "Read older schedule suffixes in both languages",
      );
      const previous = [messages.schedPrompt[i], prefix].join("\n") +
        "\n\n任務原文\n\n" + [messages.schedConfirm[i], report].join("\n");
      scheduledTask.detail = previous;
      expect(
        splitScheduledText(scheduledTask)?.body === "任務原文",
        "Recognize earlier full templates without altering the original task",
      );
    }
    scheduledTask.detail = originalDetails + "\nCustom text";
    expect(
      !splitScheduledText(scheduledTask),
      "Never collapse an edited template",
    );
    scheduledTask.detail = originalDetails;
    leaveThread();
    expect(
      !parseNext("2027-02-30T12:00:00Z") &&
        !parseNext("2028-01-01T12:00") &&
        !parseReported({ state: "unknown", summary: "x", timezone: "UTC" }) &&
        !parseReported({
          state: "active",
          summary: "x",
          timezone: "not-a-zone",
        }),
      "Ignore invalid metadata",
    );
    delete s.tasks[2].schedule;
    await refresh(true);
    one(".plans-toolbar button:not(.primary)").click();
    changeText("dialog input[type=search]", "Scheduled daily");
    expect(all(".mark-choices button").length === 1, "Find existing task");
    one(".mark-choices button").click();
    select("frequency", "interval");
    select("interval", 120);
    apply();
    await until(
      () => !dlg.open && scheduleOf(model.tasks[2])?.local,
      "Save private mark via native bridge",
    );
    scheduleMarks.clear();
    await refresh(true);
    expect(
      scheduleOf(model.tasks[2])?.kind === "local" &&
        !scheduleOf(model.tasks[2]).next &&
        one(".plan-state.local"),
      "Reload private mark in isolated workspace",
    );
    const location = s.origin;
    s.origin = "https://other.example.invalid";
    await refresh(true);
    expect(
      !scheduleOf(model.tasks[2]),
      "Keep local marks scoped to original cloud",
    );
    s.origin = location;
    await refresh(true);
    pick(".plans-toolbar select", "local");
    expect(rows().length === 1, "Mark filter");
    switchTo(language === "en" ? "zh-Hant" : "en");
    expect(
      rows().length === 1 &&
        one(".plan-state.local").textContent === tr("schedLocal"),
      "Translate labels, preserve filters",
    );
    switchTo(originalLanguage);
    rows()[0].click();
    one("#threadPlan button").click();
    expect(one('[name="interval"]').value === "120", "Edit saved interval");
    one(".remove-plan").click();
    await until(() => !dlg.open && !scheduleOf(activeTask()), "Remove mark");
    await refresh(true);
    expect(
      !scheduleOf(activeTask()) &&
        sim.sent.length === 1 &&
        !sim.downloads.length &&
        !sim.uploads.length &&
        !sim.unknown.length,
      "No implicit assignment, upload or download",
    );
    one("#new").click();
    chooseDraft("muse", true);
    changeText("#prompt", "Local only");
    one("#scheduleDraft").click();
    expect(
      one(".plan-editor").textContent.includes(tr("localScheduleWillSend")),
      "Explain local-only draft",
    );
    apply();
    one("#scheduleDraft").click();
    one(".remove-plan").click();
    expect(
      !draftSchedule &&
        sim.sent.length === 1 &&
        one("#prompt").value === "Local only" &&
        one("#schedulePreface").hidden &&
        !draftPreview(),
      "Remove draft schedule without sending",
    );
    changeText("#prompt", "");
    await demo();
    navigatePage(6);
    expect(
      rows().length === 2 &&
        !one(".plans-toolbar button") &&
        !scheduleMarks.size &&
        !one(".plan-link[data-task=hero]"),
      "Isolated read-only sample schedules",
    );
    await demo();
    s.schedules = [];
    s.tracking = ["muse"];
    await refresh(true);
    resetWriter();
    one("#new").click();
    chooseDraft("muse", false);
    const normalTask = "Cloud task\nKeep only these instructions";
    changeText("#prompt", normalTask);
    const sentBefore = sim.sent.length;
    const chooseMethod = (mode) =>
      one('.cycle-form [name=mode][value="' + mode + '"]').click();
    expect(
      one("#scheduleDraft").title === tr("planNew"),
      "The composer identifies the managed schedule action",
    );
    one("#scheduleDraft").click();
    expect(
      one(".cycle-form [name=instruction]").value === normalTask &&
        one(".cycle-form [name=mode]:checked").value === "dispatch" &&
        !draftSchedule,
      "Managed dispatch uses the original instructions without a setup prompt",
    );
    const cycle = one(".cycle-form");
    const frequency = cycle.querySelector("[name=frequency]");
    expect(
      frequency.value === "1440" &&
        cycle.querySelector("[name=clock]").value === "09:00" &&
        !cycle.querySelector(".cycle-choice").open &&
        !!(
          frequency.compareDocumentPosition(
            cycle.querySelector("[name=instruction]"),
          ) & Node.DOCUMENT_POSITION_FOLLOWING
        ),
      "New schedule defaults to daily at 09:00 with timing before the task",
    );
    const describeSchedule = (value) => {
      const field = one(".cycle-form [name=instruction]");
      field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };
    describeSchedule(
      copy("請每 3 小時整理新聞", "Every 3 hours review the news", "请每 3 小时整理新闻"),
    );
    expect(
      !one(".cycle-mismatch").hidden && frequency.value === "1440",
      "Text never silently changes timing",
    );
    one(".cycle-mismatch button").click();
    expect(
      frequency.value === "180" && one(".cycle-mismatch").hidden,
      "Apply three-hour hint explicitly",
    );
    describeSchedule(copy("每天彙整新聞", "Daily news", "每天汇总新闻"));
    one(".cycle-mismatch button").click();
    expect(
      frequency.value === "1440" && sim.sent.length === sentBefore,
      "Apply daily hint without dispatch",
    );
    describeSchedule(normalTask);
    one(".cycle-choice summary").click();
    expect(
      one(".cycle-choice").open && all(".cycle-options input").length === 3,
      "Choose among all execution methods",
    );
    chooseMethod("native");
    const nativePreview = () => one(".cycle-form .plan-preview p").textContent;
    const nativeBody = nativePreview();
    expect(
      nativeBody.includes(normalTask) &&
        nativeBody.includes("register_schedule") &&
        nativeBody.includes("begin_schedule_run") &&
        nativeBody.includes("request_upload") === Boolean(model.storage) &&
        one(".cycle-form .cycle-alt").hidden &&
        !one(".cycle-form .plan-preview").hidden &&
        !one(".cycle-form .primary").disabled &&
        one(".cycle-form [name=grace_minutes]").disabled &&
        one(".cycle-form [name=timeout_minutes]").disabled,
      "Selecting native reporting adds the English rule without changing the task",
    );
    chooseMethod("dispatch");
    expect(
      one(".cycle-form [name=instruction]").value === normalTask &&
        !nativePreview() &&
        !one(".cycle-form .cycle-alt").hidden &&
        one(".cycle-form .plan-preview").hidden &&
        !one(".cycle-form [name=grace_minutes]").disabled,
      "Removing the native rule preserves the original input",
    );
    chooseMethod("native");
    expect(
      nativePreview() === nativeBody,
      "Repeated toggles never stack rules",
    );
    chooseMethod("dispatch");
    one(".cycle-form .cycle-alt").click();
    expect(
      one(".plan-preview p").textContent.startsWith(messages.schedPrompt[1]) &&
        one("#prompt").value === normalTask &&
        !one(".cycle-form"),
      "Only switching to the bot request introduces the prompt",
    );
    apply();
    expect(
      draftPreview().startsWith(messages.schedPrompt[1]) &&
        draftPreview().includes("Keep only these instructions") &&
        sim.sent.length === sentBefore,
      "Switching methods does not send any requests",
    );
    one("#scheduleDraft").click();
    one(".remove-plan").click();
    expect(
      one("#prompt").value === normalTask && !draftSchedule,
      "Switching back leaves the original task intact",
    );
    resetWriter();
    navigate("schedules");
    expect(one(".cycle-blank") && one(".cycle-tabs"), "Empty schedule manager");
    one("#cycleControls .primary").click();
    expect(
      one(".cycle-form") && !one(".plan-editor"),
      "Schedule form is separate from bot requests",
    );
    pick(".cycle-form [name=agent]", "duet");
    expect(
      one(".cycle-form .primary").textContent === tr("planSaveOff"),
      "Unpaired schedule saves paused",
    );
    pick(".cycle-form [name=agent]", "muse");
    chooseMethod("monitor");
    expect(
      one(".cycle-form .primary").textContent === tr("planStartMonitor") &&
        one(".cycle-method").textContent === tr("planMonitorNote") &&
        one(".cycle-preview").textContent.includes(s.agents.muse),
      "Monitor linked machine without dispatch",
    );
    one("#close").click();
    const hero = s.tasks.find((t) => t.id === "hero");
    const slot = Date.now() - 1800000,
      run = { ...hero, scheduled_for: slot, schedule_id: crypto.randomUUID() };
    s.schedules = [
      {
        id: run.schedule_id,
        agent: "muse",
        mode: "monitor",
        version: 1,
        enabled: true,
        title: "News",
        instruction: "Track news",
        anchor: slot,
        interval_minutes: 180,
        grace_minutes: 15,
        timeout_minutes: 60,
        next_due: slot + 10800000,
        alerts: ["missed"],
        last_run: run,
      },
    ];
    const fetchSim = window.fetch;
    window.fetch = (url, options) =>
      options?.body &&
      typeof options.body === "string" &&
      JSON.parse(options.body).op === "schedule_runs"
        ? Promise.resolve(
            Response.json({ ok: true, runs: [run], next_before: null }),
          )
        : fetchSim(url, options);
    await refresh(true);
    expect(
      one(".cycle-row .warning") && one('[data-page="schedules"] .counter'),
      "Show missed runs on the schedule and sidebar",
    );
    focusSearch();
    changeText("#workspaceInput", "Track news");
    const planMatch = one('.find-hit[data-kind="schedules"]');
    expect(
      planMatch && planMatch.textContent.includes("News"),
      "Find scheduled instructions",
    );
    planMatch.click();
    expect(
      page === "schedules" && planView.id === run.schedule_id,
      "Open schedule by exact ID",
    );
    await until(
      () => one(".cycle-run .file-item"),
      "Schedule attachments use the same file center",
    );
    expect(
      !sim.downloads.length,
      "Viewing schedules does not download attachments",
    );
    expect(
      one(".cycle-action").textContent.includes(tr("planPauseTrack")) &&
        one(".cycle-advice").textContent.includes(tr("planHelp_missed")) &&
        one(".cycle-disclosure:not([open])"),
      "Monitor shows a reporting action and never offers to pause the other app",
    );
    one("#cycleSection button").click();
    const auto = {
      ...s.schedules[0],
      id: crypto.randomUUID(),
      title: "Morning brief",
      agent: "dot",
      mode: "dispatch",
      interval_minutes: 1440,
      anchor: Math.floor(slot / 60000) * 60000,
      alerts: [],
      enabled: false,
      next_due: null,
      last_run: {
        ...run,
        id: "old-run",
        note: "Technical details at the end",
        status: "done",
        updated: slot + 660000,
      },
      last_success: slot + 660000,
    };
    const monitor = s.schedules[0];
    s.schedules = [auto];
    await refresh(true);
    expect(
      one("#cycleSection").textContent === tr("planNoSend") &&
        one(".cycle-row .cycle-next").textContent.includes(tr("planPaused")) &&
        one(".cycle-row").textContent.includes(planTime(auto.last_success)) &&
        one(".cycle-row").textContent.includes(clock(auto.anchor)) &&
        !one(".cycle-row").textContent.includes(auto.last_run.note) &&
        !one(".cycle-filters"),
      "One paused schedule shows cadence and actual last completion, never a scheduled future run or raw note",
    );
    const posted = [];
    window.fetch = async (url, options) => {
      if (url === "/api" && typeof options?.body === "string") {
        const b = JSON.parse(options.body);
        if (b.op === "schedule_runs") {
          const latest = s.schedules.find((p) => p.id === b.id)?.last_run;
          return Response.json({
            ok: true,
            runs: latest ? [latest] : [],
            next_before: null,
          });
        }
        if (
          ["set_schedule_state", "update_schedule", "create_schedule"].includes(
            b.op,
          )
        ) {
          posted.push(b);
          const plan = s.schedules.find((p) => p.id === b.id);
          if (b.op === "create_schedule")
            s.schedules.push({
              ...b,
              version: 1,
              alerts: [],
              next_due: b.anchor,
              last_run: null,
            });
          else if (b.op === "set_schedule_state") {
            plan.enabled = b.enabled;
            plan.next_due = b.enabled
              ? planForecast(plan.anchor, plan.interval_minutes)
              : null;
            plan.version++;
          } else Object.assign(plan, b, { version: plan.version + 1 });
          return Response.json({ ok: true });
        }
      }
      return fetchSim(url, options);
    };
    one(".cycle-row").click();
    await until(() => one(".cycle-run details"), "Show a past result");
    expect(
      one(".cycle-action").textContent.includes(tr("planResumeAuto")) &&
        one(".cycle-action").textContent.includes(
          planTime(planForecast(auto.anchor, 1440)),
        ) &&
        !one(".cycle-run details").open &&
        !posted.length,
      "Only forecast the next dispatch until explicit resume",
    );
    one(".cycle-run summary").click();
    await until(() => planView.disclosures.size, "Record expanded report");
    await refresh(true);
    expect(
      one(".cycle-run details").open &&
        one(".cycle-run details").textContent.includes(auto.last_run.note),
      "Keep the requested report open after sync",
    );
    one("#cycleControls button").click();
    expect(
      one(".cycle-preview").textContent === tr("planPreviewHold"),
      "Editing a paused schedule won't start it",
    );
    expect(
      Number(one(".cycle-form [name=frequency]").value) ===
        auto.interval_minutes && !one(".cycle-choice"),
      "Preserve the original interval and mode on edit",
    );
    one(".cycle-form details").open = true;
    changeText(".cycle-form [name=title]", "New name");
    one(".cycle-form .primary").click();
    await until(
      () => idle() && !dlg.open && posted.length === 1,
      "Save a paused edit",
    );
    expect(
      posted[0].op === "update_schedule" &&
        posted[0].id === auto.id &&
        posted[0].version === 1 &&
        !("enabled" in posted[0]) &&
        !("mode" in posted[0]) &&
        !("agent" in posted[0]) &&
        posted[0].anchor === auto.anchor &&
        !auto.enabled,
      "Editing keeps mode, anchor and paused state",
    );
    one(".cycle-action button").click();
    await until(
      () =>
        idle() &&
        posted.length === 2 &&
        one(".cycle-action button")?.textContent === tr("planPauseAuto"),
      "Resume only from the explicit control",
    );
    expect(
      posted[1].op === "set_schedule_state" &&
        posted[1].version === 2 &&
        posted[1].enabled,
      "Resume targets exact ID and version",
    );
    one(".cycle-action button").click();
    await until(
      () => idle() && posted.length === 3 && !auto.enabled,
      "Pause the mock schedule",
    );
    one("#cycleSection button").click();
    Object.assign(monitor, {
      alerts: ["overlap", "waiting"],
      active_run: { ...run, status: "waiting" },
    });
    Object.assign(hero, { status: "waiting", schedule_id: monitor.id });
    s.schedules.push(monitor);
    await refresh(true);
    expect(
      one(".cycle-row .warning").textContent === tr("planIssue_waiting") &&
        one(".cycle-direct").textContent === tr("planReply"),
      "Prioritize a reply over an overlapping run",
    );
    one(".cycle-direct").click();
    expect(
      page === "thread" &&
        activeTask().id === run.id &&
        !one("#replyBox").hidden,
      "Direct link to the right open conversation",
    );
    one("#backThread").click();
    pick(".cycle-filters select", "dot");
    expect(
      all(".cycle-row").length === 1 &&
        one(".cycle-info").textContent.includes(auto.title),
      "Filter schedules by computer",
    );
    all(".cycle-filters .seg button")[1].click();
    expect(
      !one(".cycle-row") && one(".cycle-blank .link"),
      "Clear a no-result filter",
    );
    one(".cycle-blank .link").click();
    search("New name");
    one(".cycle-row").click();
    one("#cycleSection button").click();
    expect(
      one("#query").value === "New name" && all(".cycle-row").length === 1,
      "Keep query when returning to list",
    );
    search("");
    one("#cycleControls .primary").click();
    const choosePlan = (name, value) =>
      pick(".cycle-form [name=" + name + "]", value);
    choosePlan("agent", "dot");
    const writeInstruction = (value) => {
      const instruction = one(".cycle-form [name=instruction]");
      instruction.value = value;
      instruction.dispatchEvent(new Event("input", { bubbles: true }));
    };
    writeInstruction(auto.instruction);
    expect(
      all(".cycle-form .cycle-warning").some(
        (x) => !x.hidden && x.textContent === tr("planNoDuplicate"),
      ),
      "Flag same instructions on same machine",
    );
    writeInstruction("Check updates\nLink sources");
    choosePlan("frequency", "custom");
    choosePlan("interval_minutes", "10");
    expect(
      one(".cycle-form [name=grace_minutes]").value === "10",
      "Default reminder fits the shortest allowed interval",
    );
    choosePlan("day", "custom");
    expect(!one(".cycle-form [name=date]").disabled, "Allow a custom day");
    const tomorrow = one(".cycle-form [name=day]").options[1].value;
    choosePlan("day", tomorrow);
    choosePlan("clock", "09:00");
    choosePlan("frequency", "1440");
    const nextTime = new Date(tomorrow + "T09:00").getTime();
    expect(
      one(".cycle-preview").textContent.includes(tr("planTomorrow")) &&
        one(".cycle-preview").textContent.includes("09:00") &&
        one(".cycle-preview").textContent.includes(s.agents.dot) &&
        one(".cycle-form .primary").textContent === tr("planStartDispatch") &&
        posted.length === 3,
      "Saving preview updates without network writes",
    );
    one(".cycle-form .primary").click();
    await until(
      () => !dlg.open && idle() && posted.length === 4,
      "Create simulated dispatch",
    );
    const created = posted[3];
    expect(
      created.op === "create_schedule" &&
        created.agent === "dot" &&
        created.enabled &&
        created.mode === "dispatch" &&
        created.anchor === nextTime &&
        created.interval_minutes === 1440 &&
        created.title === "Check updates" &&
        created.instruction === "Check updates\nLink sources" &&
        !sim.downloads.length &&
        sim.sent.length === sentBefore &&
        !sim.unknown.length,
      "Cloud API compatibility, auto name, no template or extra task",
    );
    one("#cycleSection button").click();
    one("#cycleControls .primary").click();
    choosePlan("agent", "muse");
    chooseMethod("monitor");
    writeInstruction("Existing routine");
    expect(
      !one(".cycle-form .primary").disabled &&
        one(".cycle-method").textContent === tr("planMonitorNote") &&
        posted.length === 4,
      "Explicitly show that a monitor does not assign tasks",
    );
    one(".cycle-form .primary").click();
    await until(
      () => idle() && !dlg.open && posted.length === 5,
      "Register simulated monitor",
    );
    expect(
      posted[4].mode === "monitor" &&
        posted[4].op === "create_schedule" &&
        posted[4].enabled &&
        one(".cycle-action").textContent.includes(tr("planPauseTrack")) &&
        !sim.downloads.length &&
        !sim.unknown.length &&
        sim.sent.length === sentBefore,
      "Tracking uses the schedule API alone",
    );
    one("#cycleSection button").click();
    one(".cycle-tabs button:last-child").click();
    expect(one(".plans-toolbar"), "Keep manual marks");
    window.fetch = fetchSim;
    resetWriter();
    one("#new").click();
    chooseDraft("dot", false);
    changeText("#prompt", normalTask);
    one("#scheduleDraft").click();
    chooseMethod("native");
    expect(
      one(".cycle-form .primary").disabled &&
        one(".cycle-form").textContent.includes(tr("planActivate")),
      "Connected machine without tracking cannot request native reporting",
    );
    choosePlan("agent", "duet");
    expect(
      one(".cycle-form .primary").disabled &&
        one(".cycle-form").textContent.includes(tr("planNativeAuth")),
      "Disconnected target cannot start native setup",
    );
    choosePlan("agent", "muse");
    choosePlan("frequency", "60");
    choosePlan("day", tomorrow);
    choosePlan("clock", "09:10");
    writeInstruction("x".repeat(3980));
    expect(
      one(".cycle-form .primary").disabled &&
        all(".cycle-form .cycle-warning").some(
          (x) => !x.hidden && x.textContent === tr("scheduleLong"),
        ),
      "Count the English rule in the detail limit without truncation",
    );
    writeInstruction(normalTask);
    const fullRequest = nativePreview();
    expect(
      fullRequest.includes("Every 60 min from " + tomorrow + "T09:10:00") &&
        fullRequest.includes(systemZone) &&
        fullRequest.includes("current_slot") &&
        fullRequest.includes("scheduled_for") &&
        fullRequest.includes("Schedule report | active |") &&
        fullRequest.split("begin_schedule_run").length === 2 &&
        fullRequest.includes(normalTask) &&
        sim.sent.length === sentBefore,
      "An English preview contains the selected cadence and the real run rule exactly once",
    );
    s.tracking = [];
    await refresh(true);
    expect(one(".cycle-form .primary").disabled, "Recheck access on refresh");
    s.tracking = ["muse"];
    await refresh(true);
    const oldNow = Date.now,
      sessionUntil = model.sessionUntil;
    try {
      Date.now = () => new Date(tomorrow + "T09:11").getTime();
      model.sessionUntil = Date.now() + 600000;
      one(".cycle-form .primary").click();
      expect(
        sim.sent.length === sentBefore &&
          one("#warning").textContent === tr("planNativeShifted") &&
          nativePreview().includes(tomorrow + "T10:10:00"),
        "A passed slot updates the preview before dispatch",
      );
    } finally {
      Date.now = oldNow;
      model.sessionUntil = sessionUntil;
      updateScheduleTimes();
    }
    one(".cycle-form .primary").click();
    await until(
      () => !dlg.open && idle() && sim.sent.length === sentBefore + 1,
      "Send simulated native setup",
    );
    const setupBody = sim.sent.at(-1);
    expect(
      setupBody.op === "assign" &&
        setupBody.agent === "muse" &&
        setupBody.title === "Cloud task" &&
        setupBody.detail === fullRequest &&
        setupBody.draft &&
        !("mode" in setupBody) &&
        !one("#prompt").value &&
        !sim.downloads.length &&
        !sim.unknown.length &&
        posted.length === 5,
      "One setup assignment, no extra scheduling, permissions or downloads",
    );
    const setupRecord = {
      ...setupBody,
      id: "local-" + setupBody.draft,
      status: "queued",
      updated: Date.now(),
    };
    s.tasks.push(setupRecord);
    await refresh(true);
    expect(
      splitScheduledText(setupRecord)?.body === normalTask &&
        !splitScheduledText({
          ...setupRecord,
          detail: fullRequest + "\nExtra",
        }),
      "Display the original task and only collapse the exact English template",
    );
    s.tasks.pop();
    delete s.schedules;
  } finally {
    window.fetch = original;
    resetWriter();
    await refresh(true);
    navigate("home");
  }
}
