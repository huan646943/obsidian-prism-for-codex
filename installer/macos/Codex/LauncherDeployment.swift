// SPDX-License-Identifier: GPL-3.0-only
// Added for obsidian-prism-for-codex on 2026-12-01.
import AppKit
import Security
import Darwin

struct Installation {
    let label: String
    let profile: URL
    let codexHome: URL

    var propertyList: URL {
        FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/LaunchAgents/\(label).plist")
    }
    var lock: URL { propertyList.deletingPathExtension().appendingPathExtension("lock") }
    var launcherDirectories: [URL] {
        label == Self.standard.label ? LauncherDeployment.applicationDirectories :
            [profile.deletingLastPathComponent().appendingPathComponent("Applications", isDirectory: true)]
    }

    static let standard = Installation(label: service, profile: defaultProfile, codexHome: defaultCodexHome)

    static func owned(profile: URL, codexHome: URL) -> Installation? {
        if profile.standardizedFileURL.path == defaultProfile.path,
           codexHome.standardizedFileURL.path == defaultCodexHome.path { return .standard }
        return isolated(profile: profile, codexHome: codexHome)
    }

    static func isolated(profile: URL, codexHome: URL) -> Installation? {
        let testRoot = profile.deletingLastPathComponent().resolvingSymlinksInPath()
        let codexRoot = codexHome.deletingLastPathComponent().resolvingSymlinksInPath()
        let temporary = URL(fileURLWithPath: "/tmp", isDirectory: true).resolvingSymlinksInPath()
        let applications = testRoot.appendingPathComponent("Applications", isDirectory: true)
        guard testRoot.path == codexRoot.path, testRoot.deletingLastPathComponent().path == temporary.path,
              testRoot.lastPathComponent.hasPrefix("codex-prism-login-"),
              profile.lastPathComponent == "profile", codexHome.lastPathComponent == "codex",
              profile.resolvingSymlinksInPath().path == testRoot.appendingPathComponent("profile").path,
              codexHome.resolvingSymlinksInPath().path == testRoot.appendingPathComponent("codex").path,
              (try? applications.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink) != true else { return nil }
        return Installation(label: service + ".test." + testRoot.lastPathComponent, profile: profile, codexHome: codexHome)
    }
}

enum LauncherDeployment {
    struct InstallationBusy: LocalizedError {
        var errorDescription: String? { "Another Prism installation is in progress." }
    }

    private static let bundleID = "org.prism-for-codex.installer"
    private static let appName = "Prism for Codex.app"
    private static let fileManager = FileManager.default

    private static func acquireLock(at url: URL) throws -> Int32 {
        try fileManager.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        let descriptor = open(url.path, O_CREAT | O_RDWR | O_CLOEXEC | O_NOFOLLOW, 0o600)
        guard descriptor >= 0 else { throw failure("The Prism installation lock could not be opened.") }
        guard flock(descriptor, LOCK_EX | LOCK_NB) == 0 else {
            let blocked = errno == EWOULDBLOCK
            close(descriptor)
            if blocked { throw InstallationBusy() }
            throw failure("The Prism installation lock could not be acquired.")
        }
        return descriptor
    }

    static func withInstallationLock(at url: URL, perform: () throws -> Void) throws {
        let descriptor = try acquireLock(at: url)
        defer { close(descriptor) }
        try perform()
    }

    static func withInstallationLock(at url: URL, perform: () async throws -> Void) async throws {
        let descriptor = try acquireLock(at: url)
        defer { close(descriptor) }
        try await perform()
    }

    static var applicationDirectories: [URL] {
        [URL(fileURLWithPath: "/Applications", isDirectory: true),
         fileManager.homeDirectoryForCurrentUser.appendingPathComponent("Applications", isDirectory: true)]
    }

    static func applicationsDirectory(for source: URL) -> URL {
        let directories = applicationDirectories
        let installedPath = source.deletingLastPathComponent().resolvingSymlinksInPath().path
        if let current = directories.first(where: { $0.resolvingSymlinksInPath().path == installedPath }) {
            return current
        }
        let writable = directories.filter { fileManager.isWritableFile(atPath: $0.path) }
        return writable.first(where: { fileManager.fileExists(atPath: $0.appendingPathComponent(appName).path) })
            ?? writable.first ?? directories[1]
    }

    static func installedLauncher(in directories: [URL]) -> Bundle? {
        for directory in directories {
            let launcher = directory.appendingPathComponent(appName, isDirectory: true)
            if (try? launcher.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink) == false,
               let bundle = Bundle(url: launcher), bundle.bundleIdentifier == bundleID,
               bundle.executableURL != nil { return bundle }
        }
        return nil
    }

    static func version(of launcher: URL) -> CodexUpdateVersion? {
        let info = launcher.appendingPathComponent("Contents/Info.plist")
        guard let data = try? Data(contentsOf: info),
              let properties = try? PropertyListSerialization.propertyList(from: data, options: [], format: nil),
              let version = (properties as? [String: Any])?["CFBundleShortVersionString"] as? String else { return nil }
        return CodexUpdateVersion(version)
    }

    static func removeLaunchers(in directories: [URL]) throws {
        for directory in directories {
            let launcher = directory.appendingPathComponent(appName, isDirectory: true)
            guard (try? launcher.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink) == false,
                  Bundle(url: launcher)?.bundleIdentifier == bundleID else { continue }
            try fileManager.removeItem(at: launcher)
        }
    }

    static let purgeRendererSettings = """
        (async () => {
          if (location.protocol !== 'app:' || location.host !== '-') return false;
          const removed = await new Promise(resolve => {
            const request = indexedDB.deleteDatabase('prism-for-codex.wallpaper');
            request.onsuccess = () => resolve(true);
            request.onerror = request.onblocked = () => resolve(false);
          });
          if (!removed) return false;
          localStorage.removeItem('prism-for-codex.settings');
          localStorage.removeItem('prism-for-codex.palette');
          localStorage.removeItem('prism-for-codex.home');
          return true;
        })()
        """

    static func purgeUnavailable() -> NSError {
        let chinese = Locale.preferredLanguages.first?.lowercased().hasPrefix("zh") == true
        return failure(chinese
            ? "无法清除 Prism 设置。请打开 Codex 后重试，或选择卸载并保留设置。"
            : "Could not clear Prism settings. Open Codex and retry, or uninstall and keep settings.")
    }

    @MainActor
    static func confirmUninstall(chinese: Bool) -> Bool? {
        let alert = NSAlert()
        alert.messageText = chinese ? "卸载 Prism for Codex？" : "Uninstall Prism for Codex?"
        alert.informativeText = chinese
            ? "将移除 Prism 启动器、后台服务和更新缓存。Codex 的会话和设置会保留。若要一并清除 Prism 的设置和壁纸缓存，请保持通过 Prism 打开的 Codex 窗口运行。"
            : "This removes the Prism launcher, background service, and update cache. Your Codex chats and settings are kept. To also clear Prism settings and imported wallpaper, leave the Codex window launched through Prism open."
        alert.addButton(withTitle: chinese ? "卸载并保留 Prism 设置" : "Uninstall and keep Prism settings")
        alert.addButton(withTitle: chinese ? "卸载并清除 Prism 设置" : "Uninstall and clear Prism settings")
        alert.addButton(withTitle: chinese ? "取消" : "Cancel").keyEquivalent = "\u{1b}"
        switch alert.runModal() {
        case .alertFirstButtonReturn: return false
        case .alertSecondButtonReturn: return true
        default: return nil
        }
    }

    static func install(from source: URL, in directory: URL, register: (URL) throws -> Void) throws {
        let directory = directory.resolvingSymlinksInPath()
        let destination = directory.appendingPathComponent(appName, isDirectory: true)
        let sourceExecutable = try verifiedExecutable(in: source)
        if source.resolvingSymlinksInPath().path == destination.path {
            try register(sourceExecutable)
            return
        }

        try fileManager.createDirectory(at: directory, withIntermediateDirectories: true)
        let staging = directory.appendingPathComponent(".prism-codex-\(UUID().uuidString)", isDirectory: true)
        try fileManager.createDirectory(at: staging, withIntermediateDirectories: false)
        let copy = staging.appendingPathComponent(appName, isDirectory: true)
        let backup = staging.appendingPathComponent("Previous.app", isDirectory: true)
        var keepBackup = false
        defer { if !keepBackup { try? fileManager.removeItem(at: staging) } }

        try fileManager.copyItem(at: source, to: copy)
        let copiedExecutable = try verifiedExecutable(in: copy)
        if fileManager.fileExists(atPath: destination.path) || (try? destination.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink) == true {
            guard (try? destination.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink) == false,
                  Bundle(url: destination)?.bundleIdentifier == bundleID else {
                throw failure("Another app or a symbolic link already uses \(destination.path).")
            }
            try fileManager.moveItem(at: destination, to: backup)
            keepBackup = true
        }

        var placed = false
        do {
            try fileManager.moveItem(at: copy, to: destination)
            placed = true
            let executable = destination.appendingPathComponent("Contents/MacOS/\(copiedExecutable.lastPathComponent)")
            try register(executable)
            keepBackup = false
        } catch {
            do {
                if placed { try fileManager.moveItem(at: destination, to: copy) }
                if keepBackup { try fileManager.moveItem(at: backup, to: destination) }
                keepBackup = false
            } catch {
                throw failure("Installation rollback failed. The recovery files are in \(staging.path).")
            }
            throw error
        }
    }

    private static func verifiedExecutable(in url: URL) throws -> URL {
        guard let bundle = Bundle(url: url), bundle.bundleIdentifier == bundleID,
              let executable = bundle.executableURL else {
            throw failure("Prism launcher bundle is incomplete.")
        }
        var code: SecStaticCode?
        let flags = SecCSFlags(rawValue: kSecCSStrictValidate | kSecCSCheckAllArchitectures)
        guard SecStaticCodeCreateWithPath(url as CFURL, [], &code) == errSecSuccess, let code,
              SecStaticCodeCheckValidity(code, flags, nil) == errSecSuccess else {
            throw failure("Prism launcher signature could not be verified.")
        }
        return executable
    }

    private static func failure(_ message: String) -> NSError {
        NSError(domain: bundleID, code: 1, userInfo: [NSLocalizedDescriptionKey: message])
    }
}
