import AppKit
import WebKit

private final class ZoomBadge: NSVisualEffectView {
  override func hitTest(_ point: NSPoint) -> NSView? { nil }
}

final class Desk: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate,
  NSWindowDelegate, WKScriptMessageHandler, WKScriptMessageHandlerWithReply, NSMenuItemValidation
{
  private let appName =
    Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String ?? "MiceCrew"
  let testing = CommandLine.arguments.contains("--verify-ui")
  let testRoot = FileManager.default.temporaryDirectory.appendingPathComponent(
    "MiceCrew-" + UUID().uuidString)
  let child = Process()
  let output = Pipe()
  let input = Pipe()
  var window: NSWindow!
  var page: WKWebView!
  var port: Int?
  var filesAvailable = false
  var filesMenuItem: NSMenuItem?
  var shuttingDown = false
  private var receivedPendingCount = false
  private let sidebarKeys = ["taskLinks", "people", "recentBody"]
  private let languageOptions = [
    ("zh-Hant", "繁體中文"), ("zh-Hans", "简体中文"), ("en", "English"), ("es", "Español"),
  ]
  private let languageKey = "MiceCrewUILanguage"
  private var languages: Set<String> { Set(languageOptions.map { $0.0 }) }
  private var uiLanguage = "zh-Hant"
  private var testedLanguages = Set<String>()
  private var loadingView: NSView?
  // The web view uses a different loopback port on every launch. Keep zoom
  // with the Mac app, independent of the website, language and workspace.
  private let zoomKey = "MiceCrewZoomPercent"
  private let zoomSteps = [75, 80, 90, 100, 110, 125, 150]
  private lazy var uiDefaults: UserDefaults = testing
    ? UserDefaults(suiteName: testRoot.lastPathComponent)! : .standard
  private var zoomPercent = 100
  private var zoomMenu: NSMenuItem?
  private var zoomCommands: [NSMenuItem] = []
  private var zoomBadge: NSView?
  private var hideBadge: DispatchWorkItem?

  private func readZoom(_ defaults: UserDefaults) -> Int {
    let value = defaults.integer(forKey: zoomKey)
    return zoomSteps.contains(value) ? value : 100
  }

  private func addZoomMenu(_ view: NSMenu) {
    view.addItem(.separator())
    zoomCommands.removeAll()
    for (title, key, step) in [
      (label("放大介面", "Zoom In", "放大界面", "Ampliar"), "+", 1),
      (label("縮小介面", "Zoom Out", "缩小界面", "Reducir"), "-", -1),
      (label("原始大小", "Actual Size", "实际大小", "Tamaño real"), "0", 0),
      // Accept Command and the unshifted key on a Mac keyboard, too.
      (label("放大介面", "Zoom In", "放大界面", "Ampliar"), "=", 1),
    ] {
      let item = view.addItem(withTitle: title, action: #selector(changeZoom(_:)), keyEquivalent: key)
      item.target = self
      item.tag = step
      if key == "=" {
        item.isHidden = true
        item.allowsKeyEquivalentWhenHidden = true
      }
      zoomCommands.append(item)
    }
    let levels = NSMenu()
    for percent in zoomSteps {
      let item = levels.addItem(
        withTitle: "\(percent)%", action: #selector(changeZoom(_:)), keyEquivalent: "")
      item.target = self
      item.tag = percent
    }
    let parent = view.addItem(withTitle: "", action: nil, keyEquivalent: "")
    parent.submenu = levels
    zoomMenu = parent
    updateZoomMenu()
  }

  private func updateZoomMenu() {
    zoomMenu?.title = label("介面縮放", "Interface Zoom", "界面缩放", "Zoom de la interfaz") + "  \(zoomPercent)%"
    for item in zoomMenu?.submenu?.items ?? [] {
      item.state = item.tag == zoomPercent ? .on : .off
    }
  }

  func validateMenuItem(_ menuItem: NSMenuItem) -> Bool {
    guard menuItem.action == #selector(changeZoom(_:)) else { return true }
    if menuItem.tag == 1 { return zoomPercent != zoomSteps.last }
    if menuItem.tag == -1 { return zoomPercent != zoomSteps.first }
    return true
  }

  @objc private func changeZoom(_ sender: NSMenuItem) {
    let percent: Int
    switch sender.tag {
    case 0:
      percent = 100
    case -1, 1:
      guard let index = zoomSteps.firstIndex(of: zoomPercent),
            zoomSteps.indices.contains(index + sender.tag) else { return }
      percent = zoomSteps[index + sender.tag]
    default:
      guard zoomSteps.contains(sender.tag) else { return }
      percent = sender.tag
    }
    zoomPercent = percent
    uiDefaults.set(percent, forKey: zoomKey)
    page.pageZoom = CGFloat(percent) / 100
    updateZoomMenu()
    if !testing { showZoomBadge() }
  }

  // A short, noninteractive indication also works above an open web dialog.
  private func showZoomBadge() {
    guard let host = window.contentView else { return }
    hideBadge?.cancel()
    zoomBadge?.removeFromSuperview()
    let badge = ZoomBadge()
    badge.material = .hudWindow
    badge.blendingMode = .withinWindow
    badge.state = .active
    badge.wantsLayer = true
    badge.layer?.cornerRadius = 15
    badge.layer?.masksToBounds = true
    badge.translatesAutoresizingMaskIntoConstraints = false
    let text = NSTextField(labelWithString: "\(zoomPercent)%")
    text.font = .monospacedDigitSystemFont(ofSize: 14, weight: .semibold)
    text.translatesAutoresizingMaskIntoConstraints = false
    badge.addSubview(text)
    host.addSubview(badge)
    NSLayoutConstraint.activate([
      badge.centerXAnchor.constraint(equalTo: host.centerXAnchor),
      badge.topAnchor.constraint(equalTo: host.topAnchor, constant: 12),
      badge.widthAnchor.constraint(equalToConstant: 78),
      badge.heightAnchor.constraint(equalToConstant: 32),
      text.centerXAnchor.constraint(equalTo: badge.centerXAnchor),
      text.centerYAnchor.constraint(equalTo: badge.centerYAnchor),
    ])
    zoomBadge = badge
    let hide = DispatchWorkItem { [weak badge] in badge?.removeFromSuperview() }
    hideBadge = hide
    DispatchQueue.main.asyncAfter(deadline: .now() + 1, execute: hide)
  }

  private func verifyZoom() -> Bool {
    guard testing, let levels = zoomMenu?.submenu, zoomCommands.count == 4,
          zoomCommands.map({ $0.keyEquivalent }) == ["+", "-", "0", "="],
          zoomCommands[3].allowsKeyEquivalentWhenHidden, zoomCommands[3].isHidden,
          zoomPercent == 100, page.pageZoom == 1 else { return false }
    uiDefaults.set(500, forKey: zoomKey)
    guard readZoom(uiDefaults) == 100 else { return false }
    changeZoom(zoomCommands[0])
    guard zoomPercent == 110 else { return false }
    changeZoom(zoomCommands[3])
    guard zoomPercent == 125,
          let reopened = UserDefaults(suiteName: testRoot.lastPathComponent),
          readZoom(reopened) == 125 else { return false }
    changeZoom(zoomCommands[1])
    guard zoomPercent == 110 else { return false }
    for item in levels.items {
      changeZoom(item)
      guard abs(page.pageZoom * 100 - CGFloat(item.tag)) < 0.01,
            item.state == .on, levels.items.filter({ $0.state == .on }).count == 1,
            zoomMenu?.title.hasSuffix("\(item.tag)%") == true else { return false }
    }
    changeZoom(zoomCommands[0])
    guard zoomPercent == 150, !validateMenuItem(zoomCommands[0]) else { return false }
    for _ in zoomSteps { changeZoom(zoomCommands[1]) }
    guard zoomPercent == 75, !validateMenuItem(zoomCommands[1]) else { return false }
    changeZoom(zoomCommands[2])
    return zoomPercent == 100 && page.pageZoom == 1 && readZoom(reopened) == 100
  }

  private func showStartup(in host: NSView) {
    // Cover the initial blank WebKit frame with the first shot's background.
    // Only show a spinner if the local service actually takes time to start.
    let cover = NSView(frame: host.bounds)
    cover.autoresizingMask = [.width, .height]
    cover.wantsLayer = true
    let dark = host.effectiveAppearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
    cover.layer?.backgroundColor = dark
      ? NSColor(srgbRed: 0.090, green: 0.094, blue: 0.102, alpha: 1).cgColor
      : NSColor(srgbRed: 0.949, green: 0.949, blue: 0.937, alpha: 1).cgColor
    host.addSubview(cover)
    loadingView = cover
    let spinner = NSProgressIndicator()
    spinner.style = .spinning
    spinner.controlSize = .regular
    let title = NSTextField(labelWithString: label("正在開啟 \(appName)", "Opening \(appName)", "正在打开 \(appName)", "Abriendo \(appName)"))
    title.font = .systemFont(ofSize: 18, weight: .semibold)
    let detail = NSTextField(
      wrappingLabelWithString: label("正在讀取電腦與任務…", "Loading computers and tasks…", "正在加载电脑和任务…", "Cargando equipos y tareas…"))
    detail.alignment = .center
    detail.textColor = .secondaryLabelColor
    detail.preferredMaxLayoutWidth = 440
    let stack = NSStackView(views: [spinner, title, detail])
    stack.isHidden = true
    stack.orientation = .vertical
    stack.alignment = .centerX
    stack.spacing = 13
    stack.translatesAutoresizingMaskIntoConstraints = false
    cover.addSubview(stack)
    NSLayoutConstraint.activate([
      stack.centerXAnchor.constraint(equalTo: cover.centerXAnchor),
      stack.centerYAnchor.constraint(equalTo: cover.centerYAnchor),
      detail.widthAnchor.constraint(equalToConstant: 440),
    ])
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.55) { [weak stack, weak spinner] in
      stack?.isHidden = false
      spinner?.startAnimation(nil)
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self, weak detail] in
      guard let self, self.loadingView != nil, self.port == nil else { return }
      detail?.stringValue = self.label(
        "正在等候讀取專案資料夾。若 macOS 詢問是否允許存取，請確認後再繼續。工作台會自動載入原有資料。",
        "Waiting for access to the project folder. If macOS asks for folder access, review the request. Your existing workspace will load automatically once access is available.",
        "正在等待访问项目文件夹。如果 macOS 询问是否允许访问，请确认后继续。工作台将自动加载原有数据。",
        "Esperando acceso a la carpeta del proyecto. Si macOS pide permiso, revisa la solicitud. Cuando haya acceso, el espacio de trabajo se cargará automáticamente."
      )
    }
  }
  private func label(_ traditional: String, _ english: String, _ simplified: String, _ spanish: String) -> String {
    switch uiLanguage {
    case "zh-Hans": return simplified
    case "zh-Hant": return traditional
    case "es": return spanish
    default: return english
    }
  }
  private func preferredLanguage(_ saved: String?, preferences: [String]) -> String {
    if let saved, languages.contains(saved) { return saved }
    for tag in preferences {
      let parts = tag.lowercased().split(whereSeparator: { $0 == "-" || $0 == "_" })
      guard let code = parts.first else { continue }
      if code == "es" || code == "en" { return String(code) }
      if code == "zh" {
        // A script takes priority over a region. Bare zh uses Traditional Chinese.
        let scriptOrRegion = parts.dropFirst().first.map(String.init) ?? ""
        return ["hans", "cn", "sg", "my"].contains(scriptOrRegion) ? "zh-Hans" : "zh-Hant"
      }
    }
    return "en"
  }
  private func initialLanguage() -> String {
    if testing {
      if CommandLine.arguments.contains("--simplified") { return "zh-Hans" }
      return CommandLine.arguments.contains("--english") ? "en" : "zh-Hant"
    }
    return preferredLanguage(uiDefaults.string(forKey: languageKey), preferences: Locale.preferredLanguages)
  }
  private func installPreferences(_ controller: WKUserContentController) {
    // The page is ephemeral and loads on a new local port at every launch.
    controller.removeAllUserScripts()
    let code = uiLanguage
    let sections = sidebarKeys.compactMap { id -> String? in
      guard let value = uiDefaults.object(forKey: "MiceCrew.Sidebar." + id) as? Bool
        else { return nil }
      return "\(id):\(value)"
    }.joined(separator: ",")
    let script = WKUserScript(
      source: "window.miceCrewLanguage = '\(code)';window.miceCrewSidebar = {\(sections)}",
      injectionTime: .atDocumentStart,
      forMainFrameOnly: true)
    controller.addUserScript(script)
  }
  private func installOpening(_ controller: WKUserContentController) {
    // Run separately from the board's JS and its native message handlers.
    // Missing art or reduced motion should go straight to the workspace.
    guard !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion,
          let script = Bundle.main.url(forResource: "opening", withExtension: "js"),
          let art = Bundle.main.url(forResource: "Opening", withExtension: "json"),
          let source = try? String(contentsOf: script, encoding: .utf8),
          let outlines = try? String(contentsOf: art, encoding: .utf8) else { return }
    controller.addUserScript(WKUserScript(
      source: "(() => {\n\(source)\nplayOpening(\(outlines), '\(uiLanguage)');\n})();",
      injectionTime: .atDocumentEnd, forMainFrameOnly: true, in: .defaultClient))
  }
  let project = Bundle.main.bundleURL.deletingLastPathComponent()
  func applicationDidFinishLaunching(_ notification: Notification) {
    uiLanguage = initialLanguage()
    zoomPercent = readZoom(uiDefaults)
    buildMenu()
    let conf = WKWebViewConfiguration()
    conf.websiteDataStore = .nonPersistent()
    conf.userContentController.add(self, name: "pending")
    conf.userContentController.add(self, name: "filesAvailable")
    conf.userContentController.add(self, name: "language")
    conf.userContentController.add(self, name: "sidebar")
    conf.userContentController.addScriptMessageHandler(
      self, contentWorld: .page, name: "scheduleMarks")
    installPreferences(conf.userContentController)
    installOpening(conf.userContentController)
    page = WKWebView(frame: .zero, configuration: conf)
    page.pageZoom = CGFloat(zoomPercent) / 100
    page.navigationDelegate = self
    page.uiDelegate = self
    window = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: 1260, height: 820),
      styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false
    )
    window.isReleasedWhenClosed = false
    window.delegate = self
    let host = NSView(frame: window.contentLayoutRect)
    window.contentView = host
    page.frame = host.bounds
    page.autoresizingMask = [.width, .height]
    host.addSubview(page)
    window.title = appName
    window.minSize = NSSize(width: 830, height: 550)
    if let screen = NSScreen.main {
      let frame = screen.visibleFrame
      window.setContentSize(
        NSSize(width: min(1280, frame.width * 0.92), height: min(850, frame.height * 0.89)))
    }
    window.center()
    if !testing {
      window.setFrameAutosaveName("DeskMain")
      showStartup(in: host)
      window.makeKeyAndOrderFront(nil)
      NSApp.activate(ignoringOtherApps: true)
    }
    let paths = [
      "/opt/homebrew/opt/node@22/bin", "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin",
    ]
    guard
      let node = paths.map({ $0 + "/node" }).first(
        where: FileManager.default.isExecutableFile(atPath:))
    else {
      fail(
        "請先安裝 Node.js 22.19 或更新版本。",
        "Install Node.js 22.19 or later.",
        "请先安装 Node.js 22.19 或更高版本。",
        "Instala Node.js 22.19 o una versión posterior."
      )
      return
    }
    guard FileManager.default.fileExists(atPath: project.appendingPathComponent("local.mjs").path)
    else {
      fail(
        "請把 \(appName).app 放回含有 local.mjs 的專案資料夾。可將 App 拖到 Dock 建立捷徑。",
        "Move \(appName).app back into the project folder containing local.mjs. Drag it to the Dock for quick access.",
        "请将 \(appName).app 放回包含 local.mjs 的项目文件夹。可将应用拖到程序坞创建快捷方式。",
        "Devuelve \(appName).app a la carpeta del proyecto que contiene local.mjs. Para acceder más rápido, arrastra la aplicación al Dock."
      )
      return
    }
    child.executableURL = URL(fileURLWithPath: node)
    child.currentDirectoryURL = project
    var env = ProcessInfo.processInfo.environment
    env["PATH"] = paths.joined(separator: ":")
    env.removeValue(forKey: "NODE_OPTIONS")
    env.removeValue(forKey: "NODE_PATH")
    child.environment = env
    var args = [
      Bundle.main.resourceURL!.appendingPathComponent("Engine/local.mjs").path, "--desktop",
    ]
    if testing {
      args += ["--verify-ui", testRoot.path]
    }
    child.arguments = args
    child.standardInput = input
    child.standardOutput = output
    child.standardError = FileHandle.nullDevice
    child.terminationHandler = { [weak self] _ in
      DispatchQueue.main.async {
        self?.fail(
          "本機服務已停止。請檢查 Node.js 版本和工作台資料夾的讀寫權限。",
          "The local service stopped. Check the Node.js version and permissions for the project folder.",
          "本地服务已停止。请检查 Node.js 版本和项目文件夹的读写权限。",
          "El servicio local se ha detenido. Comprueba la versión de Node.js y los permisos de la carpeta del proyecto."
        )
      }
    }
    do { try child.run() } catch {
      fail(
        "無法啟動本機服務。",
        "Could not start the local service.",
        "无法启动本地服务。",
        "No se pudo iniciar el servicio local."
      )
      return
    }
    let handle = output.fileHandleForReading
    DispatchQueue.global().async { [weak self] in
      let text =
        String(data: handle.availableData, encoding: .utf8)?.trimmingCharacters(
          in: .whitespacesAndNewlines) ?? ""
      DispatchQueue.main.async { [weak self] in
        guard let self else { return }
        guard let url = URL(string: text), url.host == "127.0.0.1",
          url.scheme == "http", let port = url.port, url.fragment?.count == 43
        else {
          self.fail(
            "無法開啟 \(self.appName)，請檢查 Node.js 版本和資料夾權限。",
            "Check your Node.js version and folder permissions, then reopen \(self.appName).",
            "无法打开 \(self.appName)，请检查 Node.js 版本和文件夹权限。",
            "Comprueba la versión de Node.js y los permisos de la carpeta y vuelve a abrir \(self.appName)."
          )
          return
        }
        self.port = port
        self.page.load(URLRequest(url: url))
      }
    }
    if testing {
      DispatchQueue.main.asyncAfter(deadline: .now() + 40) { self.fail("WKWebView test timed out") }
    }
  }
  func buildMenu() {
    let main = NSMenu()
    func sub(_ name: String) -> NSMenu {
      let item = NSMenuItem()
      main.addItem(item)
      let menu = NSMenu(title: name)
      item.submenu = menu
      return menu
    }
    let menu = sub(appName)
    // Language names remain available when the sidebar is hidden.
    let languages = NSMenu(title: label("語言", "Language", "语言", "Idioma"))
    for (code, name) in languageOptions {
      let item = languages.addItem(
        withTitle: name, action: #selector(chooseLanguage(_:)), keyEquivalent: "")
      item.representedObject = code
      item.target = self
      item.state = code == uiLanguage ? .on : .off
    }
    menu.addItem(withTitle: languages.title, action: nil, keyEquivalent: "").submenu = languages
    menu.addItem(.separator())
    menu.addItem(
      withTitle: label("隱藏 \(appName)", "Hide \(appName)", "隐藏 \(appName)", "Ocultar \(appName)"), action: #selector(NSApplication.hide(_:)),
      keyEquivalent: "h")
    menu.addItem(
      withTitle: label("結束 \(appName)", "Quit \(appName)", "退出 \(appName)", "Salir de \(appName)"), action: #selector(NSApplication.terminate(_:)),
      keyEquivalent: "q")
    let task = sub(label("任務", "Tasks", "任务", "Tareas"))
    for (name, sel, key) in [
      (label("新對話", "New Chat", "新对话", "Nuevo chat"), #selector(add), "n"),
      (label("搜尋整個工作區", "Search Workspace", "搜索工作区", "Buscar en el espacio"), #selector(search), "k"),
      (label("在目前頁面尋找", "Find on Page", "在当前页面查找", "Buscar en la página"), #selector(findOnPage), "f"),
      (label("重新整理", "Refresh", "刷新", "Actualizar"), #selector(refresh), "r"),
    ] {
      task.addItem(withTitle: name, action: sel, keyEquivalent: key).target = self
    }
    task.addItem(
      withTitle: label("關閉視窗", "Close Window", "关闭窗口", "Cerrar ventana"), action: #selector(NSWindow.performClose(_:)),
      keyEquivalent: "w")
    let view = sub(label("檢視", "View", "显示", "Ver"))
    for (index, title) in [
      label("工作總覽", "Overview", "工作概览", "Resumen"), label("等我處理", "Needs Attention", "待我处理", "Requiere atención"), label("任務看板", "Task Board", "任务看板", "Tablero"),
      label("歷史紀錄", "History", "历史记录", "Historial"), label("電腦管理", "Computers", "电脑管理", "Equipos"),
      label("成果與附件", "Files & Results", "成果与附件", "Archivos y resultados"), label("排程", "Schedules", "定时任务", "Rutinas"),
    ].enumerated() {
      let item = view.addItem(
        withTitle: title, action: #selector(navigate(_:)), keyEquivalent: String(index + 1))
      if index == 5 {
        filesMenuItem = item
        item.isHidden = !filesAvailable
      }
      item.tag = index
      item.target = self
    }
    addZoomMenu(view)
    let edit = sub(label("編輯", "Edit", "编辑", "Edición"))
    for (name, sel, key) in [
      (label("復原", "Undo", "撤销", "Deshacer"), "undo:", "z"), (label("剪下", "Cut", "剪切", "Cortar"), "cut:", "x"),
      (label("拷貝", "Copy", "复制", "Copiar"), "copy:", "c"), (label("貼上", "Paste", "粘贴", "Pegar"), "paste:", "v"),
      (label("全選", "Select All", "全选", "Seleccionar todo"), "selectAll:", "a"),
    ] {
      edit.addItem(withTitle: name, action: NSSelectorFromString(sel), keyEquivalent: key)
    }
    let windows = sub(label("視窗", "Window", "窗口", "Ventana"))
    windows.addItem(
      withTitle: label("縮到最小", "Minimize", "最小化", "Minimizar"), action: #selector(NSWindow.performMiniaturize(_:)),
      keyEquivalent: "m")
    windows.addItem(
      withTitle: label("縮放", "Zoom", "缩放", "Zoom"), action: #selector(NSWindow.performZoom(_:)), keyEquivalent: ""
    )
    NSApp.windowsMenu = windows
    NSApp.mainMenu = main
  }
  func showWindow() {
    if window.isMiniaturized { window.deminiaturize(nil) }
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
  }
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool
  {
    if !testing { showWindow() }
    return true
  }
  func applicationDockMenu(_ sender: NSApplication) -> NSMenu? {
    let menu = NSMenu()
    menu.addItem(withTitle: label("新對話", "New Chat", "新对话", "Nuevo chat"), action: #selector(add), keyEquivalent: "")
      .target = self
    let inbox = menu.addItem(
      withTitle: label("等我處理", "Needs Attention", "待我处理", "Requiere atención"), action: #selector(navigate(_:)),
      keyEquivalent: "")
    inbox.tag = 1
    inbox.target = self
    let machines = menu.addItem(
      withTitle: label("電腦管理", "Computers", "电脑管理", "Equipos"), action: #selector(navigate(_:)), keyEquivalent: "")
    machines.tag = 4
    machines.target = self
    let schedules = menu.addItem(
      withTitle: label("排程", "Schedules", "定时任务", "Rutinas"), action: #selector(navigate(_:)), keyEquivalent: "")
    schedules.tag = 6
    schedules.target = self
    if filesAvailable {
      let files = menu.addItem(
        withTitle: label("成果與附件", "Files & Results", "成果与附件", "Archivos y resultados"), action: #selector(navigate(_:)),
        keyEquivalent: "")
      files.tag = 5
      files.target = self
    }
    return menu
  }
  func userContentController(
    _ userContentController: WKUserContentController, didReceive message: WKScriptMessage
  ) {
    let origin = message.frameInfo.securityOrigin
    guard message.frameInfo.isMainFrame, origin.protocol == "http", origin.host == "127.0.0.1",
      origin.port == port
    else { return }
    if message.name == "filesAvailable", let enabled = message.body as? Bool {
      filesAvailable = enabled
      filesMenuItem?.isHidden = !enabled
      return
    }
    if message.name == "sidebar" {
      guard let body = message.body as? [String: Any],
            let id = body["id"] as? String, sidebarKeys.contains(id),
            let expanded = body["expanded"] as? Bool else { return }
      uiDefaults.set(expanded, forKey: "MiceCrew.Sidebar." + id)
      installPreferences(userContentController)
      return
    }
    if message.name == "language" {
      guard let code = message.body as? String, languages.contains(code) else { return }
      uiLanguage = code
      uiDefaults.set(code, forKey: languageKey)
      installPreferences(userContentController)
      buildMenu()
      if testing {
        let expected = [
          "en": ("Quit MiceCrew", "New Chat"), "zh-Hant": ("結束 MiceCrew", "新對話"),
          "zh-Hans": ("退出 MiceCrew", "新对话"), "es": ("Salir de MiceCrew", "Nuevo chat"),
        ]
        if let titles = expected[code], window.title == "MiceCrew",
           uiDefaults.string(forKey: languageKey) == code,
           NSApp.mainMenu?.items.first?.submenu?.items.last?.title == titles.0,
           applicationDockMenu(NSApp)?.items.first?.title == titles.1 {
          testedLanguages.insert(code)
        }
      }
      return
    }
    guard message.name == "pending", let count = message.body as? Int, count >= 0 else { return }
    if testing {
      if count == 1 { receivedPendingCount = true }
      return
    }
    NSApp.dockTile.badgeLabel = count == 0 ? nil : (count > 99 ? "99+" : String(count))
  }
  @objc private func chooseLanguage(_ sender: NSMenuItem) {
    guard let code = sender.representedObject as? String, languages.contains(code) else { return }
    page.evaluateJavaScript("void changeLanguage('\(code)')")
  }
  @objc func navigate(_ sender: NSMenuItem) {
    showWindow()
    page.evaluateJavaScript("void navigatePage(\(sender.tag))")
  }
  @objc func add() {
    showWindow()
    page.evaluateJavaScript(
      "if (!document.querySelector('dialog').open) document.getElementById('new').click()")
  }
  @objc func search() { page.evaluateJavaScript("void focusSearch()") }
  @objc func findOnPage() { page.evaluateJavaScript("void focusPageSearch()") }
  @objc func refresh() { page.evaluateJavaScript("void refresh(true)") }
  func webView(
    _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    let url = action.request.url
    decisionHandler(
      url?.host == "127.0.0.1" && url?.scheme == "http" && url?.port == port
        && action.targetFrame?.isMainFrame == true ? .allow : .cancel)
  }
  func webView(
    _ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void
  ) {
    let origin = frame.securityOrigin
    guard frame.isMainFrame, origin.protocol == "http", origin.host == "127.0.0.1",
      origin.port == port, filesAvailable
    else {
      completionHandler(nil)
      return
    }
    let panel = NSOpenPanel()
    panel.canChooseFiles = true
    panel.canChooseDirectories = false
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection
    panel.beginSheetModal(for: window) { response in
      completionHandler(response == .OK ? panel.urls : nil)
    }
  }
  func webView(
    _ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void
  ) {
    let alert = NSAlert()
    alert.messageText = message
    alert.addButton(withTitle: label("取消", "Cancel", "取消", "Cancelar"))
    alert.addButton(withTitle: label("確認", "Confirm", "确认", "Confirmar"))
    alert.beginSheetModal(for: window) { completionHandler($0 == .alertSecondButtonReturn) }
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    guard port != nil, webView.url?.host == "127.0.0.1" else { return }
    // The animation belongs only to the initial document, including on reload.
    installPreferences(webView.configuration.userContentController)
    webView.pageZoom = CGFloat(zoomPercent) / 100
    loadingView?.removeFromSuperview()
    loadingView = nil
    if testing {
      guard preferredLanguage(nil, preferences: ["fr", "es-MX", "en"]) == "es",
            preferredLanguage("en", preferences: ["zh-CN"]) == "en",
            preferredLanguage("zh-Hans", preferences: ["es"]) == "zh-Hans",
            preferredLanguage("es", preferences: ["zh"]) == "es",
            preferredLanguage(nil, preferences: ["fr"]) == "en",
            ["zh", "zh-HK", "zh-MO", "zh-TW", "zh-Hant-CN"].allSatisfy({
              preferredLanguage(nil, preferences: [$0]) == "zh-Hant"
            }),
            ["zh-CN", "zh-SG", "zh_MY", "zh-Hans", "zh_Hans_HK"].allSatisfy({
              preferredLanguage("invalid", preferences: ["ja", $0, "en"]) == "zh-Hans"
            })
      else { fail("Initial language or saved preference failed"); return }
      guard verifyZoom() else { fail("Interface zoom checks failed"); return }
      // Exercise real page zoom during editing and attachment selection.
      // WebKit rounds the placeholder width differently at fractional scales.
      changeZoom(zoomCommands[0])
      if uiLanguage == "en" { changeZoom(zoomCommands[0]) }
      checkPage()
    }
  }
  func webView(
    _ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
    withError error: Error
  ) {
    if (error as NSError).code != NSURLErrorCancelled {
      fail(
        "無法連上本機服務。請重新開啟 \(appName)。",
        "Could not reach the local service. Reopen \(appName).",
        "无法连接本地服务。请重新打开 \(appName)。",
        "No se pudo conectar con el servicio local. Vuelve a abrir \(appName)."
      )
    }
  }
  // A note describes a task observed elsewhere. It cannot register timers,
  // dispatch work, or change the task. Reads are limited to the keys requested
  // by the current snapshot. Tests use a disposable workspace.
  private var marksURL: URL {
    (testing ? testRoot : project.appendingPathComponent("local-data"))
      .appendingPathComponent("schedule-marks-v1.json")
  }
  func userContentController(
    _ controller: WKUserContentController, didReceive message: WKScriptMessage,
    replyHandler: @escaping (Any?, String?) -> Void
  ) {
    let origin = message.frameInfo.securityOrigin
    guard message.name == "scheduleMarks", message.frameInfo.isMainFrame,
          origin.protocol == "http", origin.host == "127.0.0.1", origin.port == port,
          let body = message.body as? [String: Any], let action = body["action"] as? String
    else { replyHandler(nil, "Unavailable"); return }
    do {
      let url = marksURL
      var notes = [String: String]()
      if FileManager.default.fileExists(atPath: url.path) {
        let attributes = try FileManager.default.attributesOfItem(atPath: url.path)
        guard (attributes[.type] as? FileAttributeType) == .typeRegular else {
          replyHandler(nil, "Unavailable"); return
        }
        notes = try JSONDecoder().decode([String: String].self, from: Data(contentsOf: url))
      }
      if action == "read", let keys = body["keys"] as? [String] {
        var result = [String: String]()
        for key in keys { result[key] = notes[key] }
        replyHandler(result, nil)
        return
      }
      guard action == "write", let key = body["key"] as? String,
            !key.isEmpty, key.utf8.count <= 1024,
            let value = body["value"] as? String, value.utf8.count <= 2000
      else { replyHandler(nil, "Invalid note"); return }
      notes[key] = value.isEmpty ? nil : value
      try JSONEncoder().encode(notes).write(to: url, options: .atomic)
      try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: url.path)
      replyHandler(true, nil)
    } catch { replyHandler(nil, "Cannot access schedule notes") }
  }
  func checkPage() {
    guard let url = Bundle.main.url(forResource: "verify", withExtension: "js"),
      let script = try? String(contentsOf: url, encoding: .utf8)
    else {
      fail("Missing UI checks")
      return
    }
    page.callAsyncJavaScript(
      script + "\nreturn await verifyDesk()", arguments: [:], in: nil, in: .page
    ) { result in
      switch result {
      case .success(let value):
        guard let report = value as? String, report.hasPrefix("OK") else {
          self.fail("Invalid UI test result")
          return
        }
        guard self.receivedPendingCount else {
          self.fail("Missing pending count for Dock")
          return
        }
        guard self.testedLanguages == self.languages else {
          self.fail("Missing window or Dock labels for \(self.languages.subtracting(self.testedLanguages))")
          return
        }
        guard let saved = UserDefaults(suiteName: self.testRoot.lastPathComponent),
              self.sidebarKeys.allSatisfy({ saved.bool(forKey: "MiceCrew.Sidebar." + $0) })
        else {
          self.fail("Sidebar preferences did not persist independently of demo changes")
          return
        }
        guard saved.string(forKey: self.languageKey) == self.uiLanguage,
              let options = NSApp.mainMenu?.items.first?.submenu?.items.first?.submenu?.items,
              options.map({ $0.title }) == self.languageOptions.map({ $0.1 }),
              options.map({ $0.state }) == self.languageOptions.map({ $0.0 == self.uiLanguage ? .on : .off })
        else {
          self.fail("Saved language and native menu selection do not match")
          return
        }
        print("WKWebView " + report + ", Dock count and language, zoom shortcuts, bounds and preferences")
        NSApp.terminate(nil)
      case .failure(let error):
        self.fail("WKWebView: " + String(describing: error))
      }
    }
  }
  func fail(_ traditional: String, _ english: String, _ simplified: String, _ spanish: String) {
    fail(label(traditional, english, simplified, spanish))
  }
  func fail(_ message: String) {
    if shuttingDown { return }
    shuttingDown = true
    if testing {
      print(message)
      stopService()
      exit(1)
    }
    let alert = NSAlert()
    alert.messageText = label(
      "無法開啟 \(appName)",
      "Couldn’t open \(appName)",
      "无法打开 \(appName)",
      "No se pudo abrir \(appName)"
    )
    alert.informativeText = message
    alert.runModal()
    NSApp.terminate(nil)
  }
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    fail(
      "視窗已停止，請重新開啟。",
      "The window stopped responding. Please reopen \(appName).",
      "窗口已停止响应。请重新打开 \(appName)。",
      "La ventana no responde. Vuelve a abrir \(appName)."
    )
  }
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
  func applicationWillTerminate(_ notification: Notification) {
    shuttingDown = true
    stopService()
  }
  func stopService() {
    try? input.fileHandleForWriting.close()
    if child.isRunning { child.terminate() }
    if testing {
      if child.isRunning { child.waitUntilExit() }
      uiDefaults.removePersistentDomain(forName: testRoot.lastPathComponent)
      try? FileManager.default.removeItem(at: testRoot)
    }
  }
}
let app = NSApplication.shared
let desk = Desk()
app.setActivationPolicy(desk.testing ? .accessory : .regular)
app.delegate = desk
app.run()
