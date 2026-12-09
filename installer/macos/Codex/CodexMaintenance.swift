// SPDX-License-Identifier: GPL-3.0-only
import AppKit

@MainActor
enum CodexMaintenance {
    private static let chinese = Locale.preferredLanguages.first?.lowercased().hasPrefix("zh") == true

    fileprivate static func copy(_ zh: String, _ en: String) -> String { chinese ? zh : en }

    private struct Status {
        let installed: Bundle?
        let installedVersion: CodexUpdateVersion?
        let registered: Bool
        let running: Bool
        let host: URL?

        var hasHost: Bool { running || host != nil }

        init(_ installation: Installation, directory: URL) {
            installed = LauncherDeployment.installedLauncher(in: [directory] + installation.launcherDirectories)
            installedVersion = installed.flatMap { LauncherDeployment.version(of: $0.bundleURL) }
            registered = installed?.executableURL.map { installation.hasRunningRegistration(for: $0) } ?? false
            running = !NSRunningApplication.runningApplications(withBundleIdentifier: hostID).isEmpty
            host = NSWorkspace.shared.urlForApplication(withBundleIdentifier: hostID)
        }
    }

    static func run() async {
        NSApplication.shared.setActivationPolicy(.regular)
        let installation = Installation.standard
        let source = Bundle.main.bundleURL
        let installDirectory = LauncherDeployment.applicationsDirectory(for: source)
        let installerVersion = LauncherDeployment.version(of: source)
        let dialog = MaintenanceWindow(
            title: copy("Prism 安装与维护", "Prism Setup & Maintenance"),
            description: copy("升级会保留 Prism 设置和壁纸。", "Upgrades keep your Prism settings and wallpapers."),
            labels: [copy("本机 Prism", "Installed Prism"), copy("Codex 中的 Prism", "Prism in Codex"),
                     copy("当前安装包", "Opened version"), "Codex",
                     copy("后台服务", "Background service")],
            close: copy("关闭", "Close"))
        dialog.show()
        dialog.report(copy("正在检查本机安装和运行版本…", "Checking the installed and running versions…"), progress: .working)
        var status = Status(installation, directory: installDirectory)
        var runtime = await runningPrismVersion(installation)
        var candidate: CodexUpdateSource.Candidate?
        var confirmingUninstall = false
        var restartTarget: NSRunningApplication?
        if let runtime, let installed = status.installedVersion, runtime < installed {
            let canApply = status.registered && (installerVersion.map { $0 <= installed } ?? true)
            dialog.report(copy("本机已安装 \(installed.text)，Codex 仍在运行 \(runtime.text)。",
                               "Version \(installed.text) is installed, and Codex is running \(runtime.text)."),
                          progress: .idle, hint: canApply
                            ? copy("点击「应用升级」即可更新，无需退出 Codex。",
                                   "Choose Apply upgrade to update while Codex stays open.")
                            : nil)
        } else {
            dialog.report(copy("本机检查完成。", "Local check complete."), progress: .idle)
        }

        while true {
            let installedVersion = status.installedVersion
            let offlineUpgrade = if let installerVersion, let installedVersion { installerVersion > installedVersion } else { false }
            let checkVersion = offlineUpgrade ? installerVersion : installedVersion ?? installerVersion
            let runningBehind = if let runtime, let installedVersion { runtime < installedVersion } else { false }
            let fromInstalledApp = status.installed?.bundleURL.resolvingSymlinksInPath() == source.resolvingSymlinksInPath()
            let codexState = status.running ? copy("运行中", "Running")
                : (status.hasHost ? copy("已安装", "Installed") : copy("未检测到", "Not found"))
            let hostVersion = status.host.flatMap { Bundle(url: $0)?.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String }
            dialog.setDetails([
                installedVersion?.text ?? copy("未安装", "Not installed"),
                runtime.map { runningBehind ? copy("\($0.text) · 待应用", "\($0.text) · Apply required") : $0.text }
                    ?? (status.running ? copy("未连接", "Not connected") : "—"),
                installerVersion?.text ?? "—",
                hostVersion.map { "\($0) · \(codexState)" } ?? codexState,
                status.registered ? copy("已启用", "Enabled") : copy("未运行", "Inactive"),
            ])

            if confirmingUninstall {
                dialog.setActions([
                    (copy("卸载并保留设置", "Uninstall, keep settings"), .remove),
                    (copy("卸载并清除设置", "Uninstall, clear settings"), .purge),
                    (copy("取消卸载", "Cancel uninstall"), .cancelRemoval),
                ], primary: false)
            } else if restartTarget != nil {
                dialog.setActions([
                    (copy("重启并连接", "Restart and connect"), .restartCodex),
                    (copy("取消", "Cancel"), .cancelRestart),
                ], primary: false)
            } else {
                let checkAction: (String, MaintenanceWindow.Action) = (copy("检查更新", "Check for updates"), .check)
                let primary: (String, MaintenanceWindow.Action)
                if status.installed == nil {
                    primary = (copy("安装并启动", "Install and open"), .install)
                } else if offlineUpgrade {
                    primary = (copy("直接升级", "Upgrade now"), .install)
                } else if status.registered && runningBehind {
                    primary = (copy("应用升级", "Apply upgrade"), .reload)
                } else if status.registered && status.running && runtime == nil {
                    primary = (copy("重新连接", "Reconnect"), .reconnect)
                } else if !fromInstalledApp && (!status.registered || candidate != nil) {
                    primary = (copy("打开 Prism", "Open Prism"), .openPrism)
                } else if !status.registered {
                    primary = (copy("修复后台服务", "Repair background service"), .install)
                } else if candidate != nil {
                    primary = (copy("下载并升级", "Download and upgrade"), .download)
                } else if !status.running {
                    primary = (copy("启动 Codex", "Open Codex"), .openCodex)
                } else {
                    primary = checkAction
                }
                let canPerformPrimary = primary.1 == .check ? checkVersion != nil
                    : status.installed != nil || FileManager.default.fileExists(atPath: source.path)
                var actions = canPerformPrimary ? [primary] : []
                if primary.1 != .check && checkVersion != nil {
                    actions.append(checkAction)
                }
                if status.installed != nil {
                    actions.append((copy("卸载", "Uninstall"), .confirmRemoval))
                }
                dialog.setActions(actions, primary: true)
            }

            let action = await dialog.nextAction()
            var confirmedRuntime = false
            do {
                switch action {
                case .close:
                    return
                case .openPrism:
                    if let installed = status.installed {
                        let options = NSWorkspace.OpenConfiguration()
                        options.createsNewApplicationInstance = true
                        _ = try await NSWorkspace.shared.openApplication(at: installed.bundleURL, configuration: options)
                        return
                    }
                case .openCodex:
                    dialog.report(copy("正在打开 Codex…", "Opening Codex…"), progress: .working)
                    _ = try await launchCodex()
                    dialog.report(copy("已打开 Codex。", "Codex is open."), progress: .complete)
                case .reconnect:
                    dialog.report(copy("正在检查 Codex 连接…", "Checking the Codex connection…"), progress: .working)
                    let connections = await maintenanceRendererConnections(installation)
                    connections.forEach { $0.close() }
                    if !connections.isEmpty {
                        try installation.restartWatcher()
                        runtime = await waitForRuntime(installation, version: nil, dialog: dialog, timeout: .seconds(15))
                        confirmedRuntime = true
                    } else if let app = try CodexLaunchRecovery.hostForReconnect(installation) {
                        restartTarget = app
                        dialog.report(copy("等待确认重启 Codex。", "Waiting for confirmation to restart Codex."), progress: .idle,
                                      hint: copy("当前 Codex 无法直接连接。请先结束正在运行的任务，再重启 Codex 应用主题。",
                                                 "This Codex process cannot connect directly. Finish active tasks before restarting Codex to apply the theme."))
                    } else if let host = status.host {
                        try await startCodex(host: host, installation: installation)
                        runtime = await waitForRuntime(installation, version: nil, dialog: dialog, timeout: .seconds(15))
                        confirmedRuntime = true
                    }
                case .restartCodex:
                    guard let app = restartTarget else { break }
                    restartTarget = nil
                    dialog.report(copy("正在重启 Codex 并连接 Prism…", "Restarting Codex and connecting Prism…"), progress: .working)
                    try await CodexLaunchRecovery.reopen(app, installation: installation)
                    runtime = await waitForRuntime(installation, version: nil, dialog: dialog, timeout: .seconds(15))
                    confirmedRuntime = true
                case .cancelRestart:
                    restartTarget = nil
                    dialog.report(copy("已取消重新连接。", "Reconnect canceled."), progress: .idle)
                case .confirmRemoval:
                    confirmingUninstall = true
                    dialog.report(copy("等待确认卸载。", "Waiting for uninstall confirmation."), progress: .idle,
                                  hint: copy("Codex 的会话与设置会保留。若要一并清除 Prism 的设置和壁纸，请保持通过 Prism 启动的 Codex 窗口打开。",
                                             "Codex chats and settings are kept. To clear Prism settings and wallpapers too, leave the Codex window opened through Prism running."))
                case .cancelRemoval:
                    confirmingUninstall = false
                    dialog.report(copy("已取消卸载。", "Uninstall canceled."), progress: .idle)
                case .remove, .purge:
                    confirmingUninstall = false
                    dialog.report(copy("正在移除 Prism 和后台服务…", "Removing Prism and its background service…"), progress: .working)
                    try await uninstall(installation, purgeSettings: action == .purge)
                    candidate = nil
                    dialog.report(copy("已卸载 Prism，Codex 已恢复原版。", "Prism was uninstalled and the native Codex appearance was restored."), progress: .complete)
                case .check:
                    dialog.report(copy("正在检查更新…", "Checking for updates…"), progress: .working)
                    candidate = nil
                    guard let checkVersion else { break }
                    candidate = try await CodexUpdateSource().latest(after: checkVersion)
                    if let candidate {
                        let message = copy("发现新版本 \(candidate.version.text)。", "Version \(candidate.version.text) is available.")
                        let nextStep: String
                        if offlineUpgrade || status.installed == nil {
                            nextStep = copy("可获取新版安装包。", "Get the newer installer to update.")
                        } else if status.registered && runningBehind {
                            nextStep = copy("请先点击「应用升级」。", "Apply the installed upgrade first.")
                        } else if status.registered && status.running && runtime == nil {
                            nextStep = copy("请先点击「重新连接」。", "Connect to Codex first.")
                        } else if !fromInstalledApp {
                            nextStep = copy("点击「打开 Prism」可进入本机维护窗口升级。",
                                        "Open the installed Prism app to upgrade.")
                        } else if !status.registered {
                            nextStep = copy("请先修复后台服务。", "Repair the background service first.")
                        } else {
                            nextStep = copy("点击「下载并升级」即可安装。",
                                        "Choose Download and upgrade to install it.")
                        }
                        dialog.report("\(message) \(nextStep)", progress: .complete)
                    } else if offlineUpgrade {
                        dialog.report(copy("安装包已是最新版本 \(checkVersion.text)。点击「直接升级」即可安装。",
                                           "This installer is up to date (\(checkVersion.text)). Choose Upgrade now to install it."), progress: .complete)
                    } else if status.registered && runningBehind {
                        dialog.report(copy("本机已是最新版本 \(checkVersion.text)。请点击「应用升级」。",
                                           "Version \(checkVersion.text) is installed. Choose Apply upgrade."), progress: .complete)
                    } else {
                        dialog.report(copy("已是最新版本 \(checkVersion.text)。", "Up to date (\(checkVersion.text))."), progress: .complete)
                    }
                case .install:
                    dialog.report(copy("正在安装 Prism 并配置后台服务…", "Installing Prism and configuring its background service…"), progress: .working)
                    try await Task.detached { try installLauncher(installation, in: installDirectory) }.value
                    candidate = nil
                    if !status.running && status.hasHost {
                        dialog.report(copy("正在启动 Codex…", "Launching Codex…"), progress: .working)
                        _ = try await launchCodex()
                    }
                    dialog.report(status.hasHost
                        ? copy("已安装 Prism。", "Prism is installed.")
                        : copy("已安装 Prism。安装 Codex 后即可启动。", "Prism is installed. Install Codex to get started."), progress: .complete)
                    if status.hasHost, let installerVersion {
                        runtime = await waitForRuntime(installation, version: installerVersion, dialog: dialog)
                        confirmedRuntime = true
                    }
                case .reload:
                    dialog.report(copy("正在重新加载 Prism 后台服务…", "Reloading the Prism background service…"), progress: .working)
                    try await Task.detached { try installation.restartWatcher() }.value
                    if let installedVersion {
                        runtime = await waitForRuntime(installation, version: installedVersion, dialog: dialog)
                        confirmedRuntime = true
                    }
                case .download:
                    guard let update = candidate else { break }
                    dialog.report(copy("正在验证发布签名并下载 \(update.version.text)…",
                                       "Verifying the release signature and downloading \(update.version.text)…"), progress: .working)
                    let stage = try installation.updateStage()
                    let downloaded = try await CodexUpdateSource().download(update, stage: stage)
                    dialog.report(copy("正在校验安装包并应用升级…", "Verifying the package and applying the upgrade…"), progress: .working)
                    try await Task.detached { try applyStagedUpdate(installation, downloaded: downloaded) }.value
                    candidate = nil
                    if status.running {
                        runtime = await waitForRuntime(installation, version: update.version, dialog: dialog)
                        confirmedRuntime = true
                    } else {
                        dialog.report(copy("已升级至 \(update.version.text)。", "Updated to \(update.version.text)."), progress: .complete)
                    }
                }
            } catch {
                let error = error as NSError
                if error.domain == "org.prism-for-codex.update", error.localizedDescription == "github-rate-limited" {
                    dialog.report(copy("GitHub 暂时限制了更新查询，请稍后点击「检查更新」重试。",
                                       "GitHub is limiting update checks. Choose Check for updates to try again later."), progress: .idle)
                } else if action == .check {
                    dialog.report(copy("暂时无法获取更新信息（\(error.localizedDescription)）。请点击「检查更新」重试。",
                                       "Could not check for updates (\(error.localizedDescription)). Choose Check for updates to try again."),
                                  progress: .idle)
                } else {
                    dialog.report(copy("操作失败（\(error.localizedDescription)）。", "Operation failed (\(error.localizedDescription))."), progress: .idle)
                }
            }
            switch action {
            case .check, .confirmRemoval, .cancelRemoval, .cancelRestart: break
            default:
                status = Status(installation, directory: installDirectory)
                if !confirmedRuntime { runtime = await runningPrismVersion(installation) }
            }
        }
    }

    private static func waitForRuntime(_ installation: Installation, version: CodexUpdateVersion?,
                                       dialog: MaintenanceWindow, timeout: Duration = .seconds(5)) async -> CodexUpdateVersion? {
        dialog.report(copy("正在确认 Codex 中的 Prism 版本…", "Confirming the Prism version in Codex…"), progress: .working)
        let deadline = ContinuousClock.now + timeout
        var observed: CodexUpdateVersion?
        repeat {
            observed = await runningPrismVersion(installation)
            if let current = observed, version.map({ current >= $0 }) ?? true {
                dialog.report(copy("Codex 已应用 Prism \(current.text)。", "Codex is running Prism \(current.text)."), progress: .complete)
                return current
            }
            try? await Task.sleep(for: .milliseconds(350))
        } while ContinuousClock.now < deadline
        if let version {
            dialog.report(copy("本机版本 \(version.text) 已就绪。等待 Codex 加载，可重新打开维护窗口查看。",
                               "Version \(version.text) is ready locally. Reopen maintenance to check when Codex has loaded it."), progress: .idle)
        } else {
            dialog.report(copy("尚未连接到 Codex 中的 Prism，可以点击「重新连接」重试。",
                               "Prism is still disconnected. Choose Reconnect to try again."), progress: .idle)
        }
        return observed
    }

    private static func runningPrismVersion(_ installation: Installation) async -> CodexUpdateVersion? {
        let connections = await maintenanceRendererConnections(installation)
        var versions: [CodexUpdateVersion] = []
        for connection in connections {
            if let version = await connection.readPrismVersion() { versions.append(version) }
        }
        return versions.min()
    }
}

private extension RendererConnection {
    func readPrismVersion() async -> CodexUpdateVersion? {
        let timeout = Task {
            do {
                try await Task.sleep(for: .seconds(1))
                self.close()
            } catch {}
        }
        defer {
            timeout.cancel()
            close()
        }
        guard let text = try? await evaluate("globalThis.__codexPrismVersion ?? null") as? String else { return nil }
        return CodexUpdateVersion(text)
    }
}

@MainActor
private final class MaintenanceWindow: NSObject, NSWindowDelegate {
    enum Action: Int {
        case close, install, openPrism, openCodex, check, download, reload, confirmRemoval, cancelRemoval, remove, purge
        case reconnect, restartCodex, cancelRestart
    }

    enum Progress { case idle, working, complete }

    private let panel = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 620, height: 409),
                                 styleMask: [.titled, .closable], backing: .buffered, defer: false)
    private let status = NSTextField(wrappingLabelWithString: "")
    private let progress = NSProgressIndicator()
    private let log = NSTextView()
    private let footer = MaintenanceWindow.stack(.horizontal, alignment: .centerY, spacing: 8)
    private let close: String
    private var values: [NSTextField] = []
    private var lines: [String] = []
    private var selection: CheckedContinuation<Action, Never>?

    init(title: String, description: String, labels: [String], close: String) {
        self.close = close
        super.init()
        panel.title = title
        panel.delegate = self
        panel.isReleasedWhenClosed = false

        let layout = Self.stack(.vertical, alignment: .leading, spacing: 14)
        let header = Self.stack(.horizontal, alignment: .centerY, spacing: 12)
        let icon = NSImageView(image: NSApplication.shared.applicationIconImage)
        icon.imageScaling = .scaleProportionallyUpOrDown
        NSLayoutConstraint.activate([icon.widthAnchor.constraint(equalToConstant: 42), icon.heightAnchor.constraint(equalToConstant: 42)])
        header.addArrangedSubview(icon)
        let name = NSTextField(labelWithString: "Prism for Codex")
        name.font = .systemFont(ofSize: 22, weight: .semibold)
        header.addArrangedSubview(name)
        layout.addArrangedSubview(header)

        let info = Self.section(CodexMaintenance.copy("基本信息", "Overview"))
        let card = details(description: description, labels: labels)
        info.addArrangedSubview(card)
        card.widthAnchor.constraint(equalTo: info.widthAnchor).isActive = true

        let operations = Self.section(CodexMaintenance.copy("操作日志", "Activity log"))
        progress.style = .bar
        progress.controlSize = .small
        operations.addArrangedSubview(progress)
        progress.widthAnchor.constraint(equalTo: operations.widthAnchor).isActive = true

        let scroll = NSScrollView()
        scroll.borderType = .bezelBorder
        scroll.scrollerStyle = .overlay
        scroll.hasVerticalScroller = true
        scroll.verticalScroller?.controlSize = .small
        scroll.autohidesScrollers = true
        let logFont = NSFont.monospacedSystemFont(ofSize: 11, weight: .regular)
        let lineHeight = ceil(log.layoutManager?.defaultLineHeight(for: logFont) ?? logFont.pointSize)
        let logInset = NSSize(width: 9, height: 4)
        let logHeight = lineHeight * 6 + logInset.height * 2
        scroll.heightAnchor.constraint(equalToConstant: logHeight + 2).isActive = true
        log.frame = NSRect(x: 0, y: 0, width: 572, height: logHeight)
        log.autoresizingMask = [.width]
        log.isVerticallyResizable = true
        log.textContainer?.widthTracksTextView = true
        log.textContainerInset = logInset
        log.font = logFont
        log.isEditable = false
        log.isRichText = false
        scroll.documentView = log
        operations.addArrangedSubview(scroll)
        scroll.widthAnchor.constraint(equalTo: operations.widthAnchor).isActive = true

        status.font = .systemFont(ofSize: 13)
        status.textColor = .secondaryLabelColor
        status.maximumNumberOfLines = 3
        status.preferredMaxLayoutWidth = 572
        status.isHidden = true

        for section in [info, operations, status, footer] {
            layout.addArrangedSubview(section)
            section.widthAnchor.constraint(equalTo: layout.widthAnchor).isActive = true
        }

        let content = panel.contentView!
        content.addSubview(layout)
        NSLayoutConstraint.activate([
            layout.leadingAnchor.constraint(equalTo: content.leadingAnchor, constant: 24),
            layout.trailingAnchor.constraint(equalTo: content.trailingAnchor, constant: -24),
            layout.topAnchor.constraint(equalTo: content.topAnchor, constant: 20),
            layout.bottomAnchor.constraint(equalTo: content.bottomAnchor, constant: -18),
        ])
    }

    func show() {
        setActions([], primary: false)
        footer.arrangedSubviews.compactMap { $0 as? NSButton }.forEach { $0.isEnabled = false }
        panel.center()
        panel.makeKeyAndOrderFront(nil)
        NSApplication.shared.activate(ignoringOtherApps: true)
    }

    func nextAction() async -> Action {
        await withCheckedContinuation { selection = $0 }
    }

    func setDetails(_ details: [String]) {
        for (field, value) in zip(values, details) { field.stringValue = value }
    }

    func setActions(_ actions: [(String, Action)], primary: Bool) {
        panel.defaultButtonCell = nil
        for view in footer.arrangedSubviews {
            footer.removeArrangedSubview(view)
            view.removeFromSuperview()
        }
        for (index, entry) in actions.enumerated() {
            let button = button(entry.0, action: entry.1)
            footer.addArrangedSubview(button)
            if primary && index == 0 {
                button.keyEquivalent = "\r"
                button.keyEquivalentModifierMask = []
                panel.defaultButtonCell = button.cell as? NSButtonCell
            }
        }
        footer.addArrangedSubview(NSView())
        let closeButton = button(close, action: .close)
        closeButton.keyEquivalent = "\u{1b}"
        closeButton.keyEquivalentModifierMask = []
        footer.addArrangedSubview(closeButton)
    }

    func report(_ message: String, progress state: Progress, hint: String? = nil) {
        status.stringValue = hint ?? ""
        status.isHidden = hint == nil
        progress.alphaValue = state == .idle ? 0 : 1
        progress.stopAnimation(nil)
        progress.isIndeterminate = state == .working
        progress.doubleValue = state == .complete ? 100 : 0
        if state == .working { progress.startAnimation(nil) }
        let time = Date().formatted(date: .omitted, time: .standard)
        lines.append("[\(time)] \(message)")
        if lines.count > 60 { lines.removeFirst() }
        log.string = lines.joined(separator: "\n")
        log.scrollToEndOfDocument(nil)
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        finish(.close)
        return false
    }

    private func button(_ title: String, action: Action) -> NSButton {
        let control = NSButton(title: title, target: self, action: #selector(choose(_:)))
        control.bezelStyle = .rounded
        control.tag = action.rawValue
        control.setContentHuggingPriority(.required, for: .horizontal)
        return control
    }

    @objc private func choose(_ sender: NSButton) {
        if let action = Action(rawValue: sender.tag) { finish(action) }
    }

    private func finish(_ action: Action) {
        guard let pending = selection else { return }
        selection = nil
        footer.arrangedSubviews.compactMap { $0 as? NSButton }.forEach { $0.isEnabled = false }
        if action == .close { panel.orderOut(nil) }
        pending.resume(returning: action)
    }

    private static func stack(_ orientation: NSUserInterfaceLayoutOrientation,
                              alignment: NSLayoutConstraint.Attribute, spacing: CGFloat) -> NSStackView {
        let view = NSStackView()
        view.translatesAutoresizingMaskIntoConstraints = false
        view.orientation = orientation
        view.alignment = alignment
        view.spacing = spacing
        return view
    }

    private static func section(_ name: String) -> NSStackView {
        let section = stack(.vertical, alignment: .leading, spacing: 7)
        let heading = NSTextField(labelWithString: name)
        heading.font = .systemFont(ofSize: 12, weight: .semibold)
        section.addArrangedSubview(heading)
        return section
    }

    private func details(description: String, labels: [String]) -> NSBox {
        let box = NSBox()
        box.boxType = .custom
        box.titlePosition = .noTitle
        box.borderColor = .separatorColor
        box.borderWidth = 1
        box.cornerRadius = 10
        box.fillColor = .controlBackgroundColor
        box.contentViewMargins = .zero
        guard let content = box.contentView else { return box }

        let body = Self.stack(.vertical, alignment: .leading, spacing: 10)
        let message = NSTextField(wrappingLabelWithString: description)
        message.textColor = .secondaryLabelColor
        message.preferredMaxLayoutWidth = 540
        body.addArrangedSubview(message)
        message.widthAnchor.constraint(equalTo: body.widthAnchor).isActive = true
        var rows: [[NSView]] = []
        for index in stride(from: 0, to: labels.count, by: 3) {
            var row: [NSView] = []
            for label in labels[index..<min(index + 3, labels.count)] {
                let cell = Self.stack(.vertical, alignment: .leading, spacing: 3)
                let title = NSTextField(labelWithString: label)
                title.font = .systemFont(ofSize: 11)
                title.textColor = .secondaryLabelColor
                let detail = NSTextField(labelWithString: "—")
                values.append(detail)
                detail.font = .systemFont(ofSize: 13, weight: .medium)
                cell.addArrangedSubview(title)
                cell.addArrangedSubview(detail)
                row.append(cell)
            }
            while row.count < 3 { row.append(NSView()) }
            rows.append(row)
        }
        let grid = NSGridView(views: rows)
        grid.xPlacement = .leading
        grid.yPlacement = .top
        grid.columnSpacing = 16
        grid.rowSpacing = 10
        grid.column(at: 0).width = 169
        grid.column(at: 1).width = 169
        body.addArrangedSubview(grid)
        content.addSubview(body)
        NSLayoutConstraint.activate([
            body.leadingAnchor.constraint(equalTo: content.leadingAnchor, constant: 16),
            body.trailingAnchor.constraint(equalTo: content.trailingAnchor, constant: -16),
            body.topAnchor.constraint(equalTo: content.topAnchor, constant: 14),
            body.bottomAnchor.constraint(equalTo: content.bottomAnchor, constant: -14),
        ])
        return box
    }
}
