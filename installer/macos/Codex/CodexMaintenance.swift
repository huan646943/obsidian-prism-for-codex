// SPDX-License-Identifier: GPL-3.0-only
import AppKit

@MainActor
enum CodexMaintenance {
    private static let title = "Prism for Codex"
    private static let chinese = Locale.preferredLanguages.first?.lowercased().hasPrefix("zh") == true

    private static func copy(_ zh: String, _ en: String) -> String { chinese ? zh : en }

    static func run() async throws {
        NSApplication.shared.setActivationPolicy(.regular)
        NSApplication.shared.activate(ignoringOtherApps: true)
        let installation = Installation.standard
        let source = Bundle.main
        let installDirectory = LauncherDeployment.applicationsDirectory(for: source.bundleURL)
        let installed = LauncherDeployment.installedLauncher(in: [installDirectory] + installation.launcherDirectories)
        let installerVersion = LauncherDeployment.version(of: source.bundleURL)
        let installedVersion = installed.flatMap { LauncherDeployment.version(of: $0.bundleURL) }
        let running = !NSRunningApplication.runningApplications(withBundleIdentifier: hostID).isEmpty
        let host = NSWorkspace.shared.urlForApplication(withBundleIdentifier: hostID)
        let hasHost = running || host != nil
        let registered = installed?.executableURL.map { installation.hasRunningRegistration(for: $0) } ?? false
        let fromInstalledApp = installed?.bundleURL.resolvingSymlinksInPath() == source.bundleURL.resolvingSymlinksInPath()
        let offlineUpgrade = if let installerVersion, let installedVersion { installerVersion > installedVersion } else { false }

        let description = if installed == nil {
            copy("安装后可直接启动 Codex。", "Open Codex after installing Prism.")
        } else {
            copy("升级保留设置和壁纸。卸载恢复原版界面。",
                 "Upgrades keep your settings and wallpapers. Uninstalling restores the native appearance.")
        }
        let codexState = running ? copy("运行中", "Running") : (hasHost ? copy("已安装", "Installed") : copy("未检测到", "Not found"))
        let hostVersion = host.flatMap { Bundle(url: $0)?.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String }
        let codexStatus = hostVersion.map { "\($0) · \(codexState)" } ?? codexState
        let serviceStatus = registered ? copy("已启用", "Enabled") : copy("未运行", "Inactive")
        let statuses = [
            (copy("本机 Prism", "Installed Prism"), installedVersion?.text ?? copy("未安装", "Not installed")),
            (copy("当前安装包", "Opened version"), installerVersion?.text ?? "—"),
            ("Codex", codexStatus),
            (copy("后台服务", "Background service"), serviceStatus),
        ]

        let primary = if installed == nil { copy("安装并启动", "Install and open") }
            else if offlineUpgrade { copy("直接升级", "Upgrade now") }
            else if !fromInstalledApp { copy("打开 Prism", "Open Prism") }
            else if !registered { copy("修复后台服务", "Repair background service") }
            else { running ? copy("打开 Codex", "Show Codex") : copy("启动 Codex", "Open Codex") }
        var actions: [MaintenanceWindow.Action] = []
        if installed != nil {
            if fromInstalledApp && registered {
                actions.append(.init(title: copy("检查更新", "Check for updates"), response: .alertThirdButtonReturn))
            }
            actions.append(.init(title: copy("卸载", "Uninstall"), response: .alertSecondButtonReturn))
        }
        let dialog = MaintenanceWindow(title: copy("Prism 安装与维护", "Prism Setup & Maintenance"),
                                       description: description, statuses: statuses, actions: actions,
                                       close: copy("关闭", "Close"), primary: primary)
        var choice = dialog.run()
        while choice == .alertThirdButtonReturn && fromInstalledApp && registered {
            do {
                guard let status = try await checkUpdate(installation) else { return }
                dialog.setUpdateStatus(status)
            } catch {
                let failure = error as NSError
                if failure.domain == "org.prism-for-codex.update", failure.localizedDescription == "github-rate-limited" {
                    dialog.setUpdateStatus(copy("GitHub 请求已达上限，请稍后重试。", "GitHub rate limit reached. Try again later."))
                } else {
                    dialog.setUpdateStatus(copy("更新失败（\(failure.localizedDescription)）。", "Update failed (\(failure.localizedDescription))."))
                }
            }
            choice = dialog.run()
        }
        switch choice {
        case .alertFirstButtonReturn:
            if installed == nil || offlineUpgrade || (fromInstalledApp && !registered) {
                try installLauncher(installation, in: installDirectory)
                if !running && hasHost { _ = try await launchCodex() }
                else if !hasHost { show(copy("Prism 已安装。请先安装 Codex，再回来启动。",
                                            "Prism is installed. Install Codex before opening it.")) }
                else { show(copy("Prism 已安装。当前 Codex 窗口可以继续使用。若当前窗口尚未连接 Prism，下次启动 Codex 时会加载。",
                                 "Prism is installed. Keep working in this Codex window. If the window is not connected to Prism, it will load the next time Codex opens.")) }
            } else if let installed, !fromInstalledApp {
                let options = NSWorkspace.OpenConfiguration()
                options.createsNewApplicationInstance = true
                _ = try await NSWorkspace.shared.openApplication(at: installed.bundleURL, configuration: options)
            } else { _ = try await launchCodex() }
        case .alertSecondButtonReturn where installed != nil:
            guard let purge = LauncherDeployment.confirmUninstall(chinese: chinese) else { return }
            try await uninstall(installation, purgeSettings: purge)
            show(copy("已卸载 Prism，Codex 已恢复原版。", "Prism was uninstalled and the native Codex appearance was restored."))
        default: break
        }
    }

    private static func checkUpdate(_ installation: Installation) async throws -> String? {
        let stage = try installation.updateStage()
        let source = CodexUpdateSource()
        let progress = statusView([(title, copy("正在检查更新…", "Checking for updates…"))])
        let panel = NSPanel(contentRect: NSRect(x: 0, y: 0, width: 336, height: 68),
                            styleMask: [.titled], backing: .buffered, defer: false)
        panel.title = title
        panel.contentView = progress
        panel.center()
        panel.makeKeyAndOrderFront(nil)
        defer { panel.orderOut(nil) }
        let candidate = try await source.latest(after: stage.current)
        panel.orderOut(nil)
        guard let candidate else {
            return copy("已是最新版本 \(stage.current.text)。", "Up to date (\(stage.current.text)).")
        }
        let confirmation = NSAlert()
        confirmation.messageText = copy("可升级至 \(candidate.version.text)", "Upgrade to \(candidate.version.text)")
        confirmation.informativeText = copy("下载并验证更新后，将在当前 Codex 窗口保持打开时应用。",
                                            "The verified update can be applied while your Codex window stays open.")
        confirmation.addButton(withTitle: copy("立即升级", "Upgrade now"))
        confirmation.addButton(withTitle: copy("稍后", "Later")).keyEquivalent = "\u{1b}"
        guard confirmation.runModal() == .alertFirstButtonReturn else {
            return copy("有新版本 \(candidate.version.text)。", "Version \(candidate.version.text) is available.")
        }
        panel.contentView = statusView([(title, copy("正在下载并验证…", "Downloading and verifying…"))])
        panel.makeKeyAndOrderFront(nil)
        let downloaded = try await source.download(candidate, stage: stage)
        try applyStagedUpdate(installation, downloaded: downloaded)
        panel.orderOut(nil)
        show(copy("已升级至 \(candidate.version.text)。", "Updated to \(candidate.version.text)."))
        return nil
    }

    private static func statusView(_ statuses: [(String, String)]) -> NSView {
        let stack = NSStackView()
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 7
        stack.edgeInsets = NSEdgeInsets(top: 10, left: 14, bottom: 10, right: 14)
        for (label, value) in statuses {
            let row = NSTextField(labelWithString: "\(label)   \(value)")
            row.font = .systemFont(ofSize: 13)
            row.textColor = .labelColor
            stack.addArrangedSubview(row)
        }
        stack.frame = NSRect(x: 0, y: 0, width: 310, height: 16 + statuses.count * 23)
        return stack
    }

    static func show(_ message: String) {
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = message
        alert.runModal()
    }
}

@MainActor
private final class MaintenanceWindow: NSObject, NSWindowDelegate {
    struct Action {
        let title: String
        let response: NSApplication.ModalResponse
    }

    private let panel = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 560, height: 296),
                                 styleMask: [.titled, .closable], backing: .buffered, defer: false)
    private let updateStatus = NSTextField(wrappingLabelWithString: "")

    init(title: String, description: String, statuses: [(String, String)], actions: [Action], close: String, primary: String) {
        super.init()
        panel.title = title
        panel.delegate = self
        panel.isReleasedWhenClosed = false

        let layout = Self.stack(.vertical, alignment: .width, spacing: 18)
        let header = Self.stack(.horizontal, alignment: .centerY, spacing: 12)
        let icon = NSImageView(image: NSApplication.shared.applicationIconImage)
        icon.imageScaling = .scaleProportionallyUpOrDown
        NSLayoutConstraint.activate([icon.widthAnchor.constraint(equalToConstant: 42), icon.heightAnchor.constraint(equalToConstant: 42)])
        header.addArrangedSubview(icon)
        let name = NSTextField(labelWithString: "Prism for Codex")
        name.font = .systemFont(ofSize: 22, weight: .semibold)
        header.addArrangedSubview(name)
        header.addArrangedSubview(NSView())
        layout.addArrangedSubview(header)
        let card = Self.details(description: description, statuses: statuses)
        layout.addArrangedSubview(card)
        card.widthAnchor.constraint(equalTo: layout.widthAnchor).isActive = true
        updateStatus.textColor = .secondaryLabelColor
        updateStatus.maximumNumberOfLines = 2
        updateStatus.isHidden = true
        layout.addArrangedSubview(updateStatus)
        layout.addArrangedSubview(NSView())

        let footer = Self.stack(.horizontal, alignment: .centerY, spacing: 8)
        let primaryButton = button(.init(title: primary, response: .alertFirstButtonReturn))
        primaryButton.keyEquivalent = "\r"
        primaryButton.keyEquivalentModifierMask = []
        footer.addArrangedSubview(primaryButton)
        for action in actions { footer.addArrangedSubview(button(action)) }
        footer.addArrangedSubview(NSView())
        let closeButton = button(.init(title: close, response: .cancel))
        closeButton.keyEquivalent = "\u{1b}"
        closeButton.keyEquivalentModifierMask = []
        footer.addArrangedSubview(closeButton)
        panel.defaultButtonCell = primaryButton.cell as? NSButtonCell
        panel.initialFirstResponder = primaryButton
        layout.addArrangedSubview(footer)

        guard let content = panel.contentView else { return }
        content.addSubview(layout)
        NSLayoutConstraint.activate([
            layout.leadingAnchor.constraint(equalTo: content.leadingAnchor, constant: 24),
            layout.trailingAnchor.constraint(equalTo: content.trailingAnchor, constant: -24),
            layout.topAnchor.constraint(equalTo: content.topAnchor, constant: 22),
            layout.bottomAnchor.constraint(equalTo: content.bottomAnchor, constant: -18),
        ])
    }

    func run() -> NSApplication.ModalResponse {
        panel.center()
        panel.makeKeyAndOrderFront(nil)
        NSApplication.shared.activate(ignoringOtherApps: true)
        defer { panel.orderOut(nil) }
        return NSApplication.shared.runModal(for: panel)
    }

    func setUpdateStatus(_ message: String) {
        updateStatus.stringValue = message
        updateStatus.isHidden = false
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        NSApplication.shared.stopModal(withCode: .cancel)
        return false
    }

    private func button(_ action: Action) -> NSButton {
        let control = NSButton(title: action.title, target: self, action: #selector(choose(_:)))
        control.bezelStyle = .rounded
        control.tag = action.response.rawValue
        control.setContentHuggingPriority(.required, for: .horizontal)
        return control
    }

    @objc private func choose(_ sender: NSButton) {
        NSApplication.shared.stopModal(withCode: NSApplication.ModalResponse(rawValue: sender.tag))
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

    private static func details(description: String, statuses: [(String, String)]) -> NSBox {
        let box = NSBox()
        box.boxType = .custom
        box.titlePosition = .noTitle
        box.borderColor = .separatorColor
        box.borderWidth = 1
        box.cornerRadius = 10
        box.fillColor = .controlBackgroundColor
        box.contentViewMargins = .zero
        guard let content = box.contentView else { return box }

        let body = stack(.vertical, alignment: .width, spacing: 13)
        let message = NSTextField(wrappingLabelWithString: description)
        message.textColor = .secondaryLabelColor
        message.preferredMaxLayoutWidth = 472
        body.addArrangedSubview(message)
        message.widthAnchor.constraint(equalTo: body.widthAnchor).isActive = true
        var rows: [[NSView]] = []
        for index in stride(from: 0, to: statuses.count, by: 2) {
            var row: [NSView] = []
            for (label, value) in statuses[index..<min(index + 2, statuses.count)] {
                let cell = stack(.vertical, alignment: .leading, spacing: 3)
                let title = NSTextField(labelWithString: label)
                title.font = .systemFont(ofSize: 11)
                title.textColor = .secondaryLabelColor
                let detail = NSTextField(labelWithString: value)
                detail.font = .systemFont(ofSize: 13, weight: .medium)
                cell.addArrangedSubview(title)
                cell.addArrangedSubview(detail)
                row.append(cell)
            }
            rows.append(row)
        }
        let grid = NSGridView(views: rows)
        grid.xPlacement = .leading
        grid.yPlacement = .top
        grid.columnSpacing = 16
        grid.rowSpacing = 10
        grid.column(at: 0).width = 224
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
