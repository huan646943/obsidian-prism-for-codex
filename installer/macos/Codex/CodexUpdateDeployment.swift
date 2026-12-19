// SPDX-License-Identifier: GPL-3.0-only
import AppKit
import CryptoKit
import Foundation

extension Installation {
    var updateHandoff: URL { updatesDirectory.appendingPathComponent("watcher-handoff") }

    var watcherEntry: URL {
        updatesDirectory.deletingLastPathComponent().appendingPathComponent("PrismForCodexWatcher")
    }

    func watcherArguments(for executable: URL) -> [String] {
        let paths = [watcherEntry, executable, profile, codexHome].map { $0.resolvingSymlinksInPath().path }
        return [paths[0], paths[1], "--watch", paths[2], paths[3]]
    }

    private var registeredArguments: [String]? {
        guard let data = try? Data(contentsOf: propertyList),
              let job = try? PropertyListSerialization.propertyList(from: data, options: [], format: nil),
              let properties = job as? [String: Any], properties["KeepAlive"] as? Bool == true else { return nil }
        return properties["ProgramArguments"] as? [String]
    }

    func hasStableRegistration(for executable: URL) -> Bool {
        registeredArguments == watcherArguments(for: executable) &&
            (try? watcherEntry.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink) == false &&
            FileManager.default.isExecutableFile(atPath: watcherEntry.path)
    }

    func hasLegacyRegistration(for executable: URL) -> Bool {
        guard let arguments = registeredArguments, arguments.count == 4, arguments[1] == "--watch" else { return false }
        let paths = [executable, profile, codexHome].map { $0.resolvingSymlinksInPath().path }
        return [arguments[0], arguments[2], arguments[3]].map {
            URL(fileURLWithPath: $0).resolvingSymlinksInPath().path
        } == paths
    }

    func hasRunningRegistration(for executable: URL) -> Bool {
        guard hasStableRegistration(for: executable) || hasLegacyRegistration(for: executable) else { return false }
        return (try? launchctl(["print", launchDomain + "/" + label])) != nil
    }

    func prepareWatcherEntry(for executable: URL) throws {
        let manager = FileManager.default
        let parent = watcherEntry.deletingLastPathComponent()
        try manager.createDirectory(at: parent, withIntermediateDirectories: true)
        let keys: Set<URLResourceKey> = [.isDirectoryKey, .isRegularFileKey, .isSymbolicLinkKey]
        let parentInfo = try parent.resourceValues(forKeys: keys)
        guard parentInfo.isDirectory == true, parentInfo.isSymbolicLink == false else {
            throw CodexUpdateManifest.failure("invalid-watcher-directory")
        }
        if let info = try? watcherEntry.resourceValues(forKeys: keys) {
            guard info.isRegularFile == true, info.isSymbolicLink == false,
                  manager.isExecutableFile(atPath: watcherEntry.path) else {
                throw CodexUpdateManifest.failure("invalid-watcher-entry")
            }
            return
        }
        let bundle = executable.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        guard let source = Bundle(url: bundle)?.url(forResource: watcherEntry.lastPathComponent, withExtension: nil) else {
            throw CodexUpdateManifest.failure("missing-watcher-entry")
        }
        let staged = parent.appendingPathComponent(".watcher-\(UUID().uuidString)")
        defer { try? manager.removeItem(at: staged) }
        try manager.copyItem(at: source, to: staged)
        try manager.moveItem(at: staged, to: watcherEntry)
    }

    func removeWatcherEntry() throws {
        let manager = FileManager.default
        guard let info = try? watcherEntry.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey]),
              info.isRegularFile == true, info.isSymbolicLink == false,
              try watcherEntry.deletingLastPathComponent().resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink == false else { return }
        try manager.removeItem(at: watcherEntry)
    }

    func restartWatcher() throws {
        // Keep the registered job and its system-managed background permission intact.
        try launchctl(["kill", "SIGTERM", launchDomain + "/" + label])
    }
    var updatesDirectory: URL {
        label == Self.standard.label
            ? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/Prism for Codex/Updates", isDirectory: true)
            : profile.deletingLastPathComponent().appendingPathComponent("Prism Updates", isDirectory: true)
    }

    func removeUpdateData() throws {
        let manager = FileManager.default
        let directory = updatesDirectory
        if manager.fileExists(atPath: directory.path) {
            if label == Self.standard.label,
               try directory.deletingLastPathComponent().resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink == true {
                throw CodexUpdateManifest.failure("invalid-update-directory")
            }
            try manager.removeItem(at: directory)
        }
        let domain = label + ".updates"
        UserDefaults(suiteName: domain)?.removePersistentDomain(forName: domain)
    }

    func updateStage() throws -> CodexUpdateStage {
        guard let current = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String,
              let version = CodexUpdateVersion(current),
              let resource = Bundle.main.url(forResource: "update-public-key", withExtension: "hex") else {
            throw CodexUpdateManifest.failure("missing-update-key")
        }
        let hex = try String(contentsOf: resource, encoding: .utf8).trimmingCharacters(in: .whitespacesAndNewlines)
        let characters = Array(hex.utf8)
        guard characters.count == 64 else { throw CodexUpdateManifest.failure("invalid-update-key") }
        let keyBytes = stride(from: 0, to: characters.count, by: 2).compactMap { index in
            UInt8(String(decoding: characters[index..<(index + 2)], as: UTF8.self), radix: 16)
        }
        let key = try Curve25519.Signing.PublicKey(rawRepresentation: Data(keyBytes))
        return CodexUpdateStage(directory: updatesDirectory, current: version, key: key)
    }
}

@MainActor
func updateController(for installation: Installation) throws -> CodexUpdateController {
    let stage = try installation.updateStage()
    guard let preferences = UserDefaults(suiteName: installation.label + ".updates") else {
        throw CodexUpdateManifest.failure("invalid-update-preferences")
    }
    return CodexUpdateController(stage: stage, preferences: preferences, store: { manifest, bytes in
        try LauncherDeployment.withInstallationLock(at: installation.lock) { try stage.store(manifest, package: bytes) }
    }, reconcile: {
        try LauncherDeployment.withInstallationLock(at: installation.lock) { try stage.reconcile() }
    }) {
        let options = NSWorkspace.OpenConfiguration()
        options.activates = false
        options.createsNewApplicationInstance = true
        options.arguments = ["--apply-staged", installation.profile.path, installation.codexHome.path]
        _ = try await NSWorkspace.shared.openApplication(at: Bundle.main.bundleURL, configuration: options)
    }
}

@MainActor
func scheduleWatcherMigration(_ installation: Installation) async {
    guard let executable = Bundle.main.executableURL, installation.hasLegacyRegistration(for: executable),
          !FileManager.default.fileExists(atPath: installation.watcherEntry.path) else { return }
    let options = NSWorkspace.OpenConfiguration()
    options.activates = false
    options.createsNewApplicationInstance = true
    options.arguments = ["--migrate-watcher", installation.profile.path, installation.codexHome.path]
    _ = try? await NSWorkspace.shared.openApplication(at: Bundle.main.bundleURL, configuration: options)
}

func migrateWatcher(_ installation: Installation) async throws {
    guard let executable = Bundle.main.executableURL else { return }
    // A legacy updater may still hold the lock while the replacement watcher starts.
    for _ in 0..<40 {
        do {
            try LauncherDeployment.withInstallationLock(at: installation.lock) {
                guard installation.hasLegacyRegistration(for: executable) else { return }
                try install(installation, executable: executable)
            }
            return
        } catch is LauncherDeployment.InstallationBusy {
            try await Task.sleep(for: .milliseconds(250))
        }
    }
    throw LauncherDeployment.InstallationBusy()
}

func applyStagedUpdate(_ installation: Installation, downloaded: (manifest: Data, package: Data)? = nil) throws {
    let startedAt = Date()
    let stage = try installation.updateStage()
    let current = Bundle.main.bundleURL
    let directory = installation.label == Installation.standard.label
        ? LauncherDeployment.applicationsDirectory(for: current)
        : installation.profile.deletingLastPathComponent().appendingPathComponent("Applications", isDirectory: true)
    guard current.deletingLastPathComponent().resolvingSymlinksInPath() == directory.resolvingSymlinksInPath() else {
        throw CodexUpdateManifest.failure("launcher-not-installed")
    }
    try LauncherDeployment.withInstallationLock(at: installation.lock) {
        guard stage.pending || downloaded != nil else { return }
        guard let executable = Bundle.main.executableURL, installation.hasRunningRegistration(for: executable) else {
            throw CodexUpdateManifest.failure("background-service-unavailable")
        }
        guard LauncherDeployment.version(of: current) == stage.current else {
            throw CodexUpdateManifest.failure("launcher-changed")
        }
        if let downloaded { try stage.store(downloaded.manifest, package: downloaded.package) }
        do {
            try stage.apply { bundle in
                try LauncherDeployment.install(from: bundle, in: directory) { executable in
                    guard installation.hasRunningRegistration(for: executable) else {
                        throw CodexUpdateManifest.failure("background-service-unavailable")
                    }
                    try Data(String(startedAt.timeIntervalSince1970).utf8).write(to: installation.updateHandoff, options: .atomic)
                    if installation.hasStableRegistration(for: executable) { try installation.restartWatcher() }
                    else { try install(installation, executable: executable) }
                }
            }
        } catch {
            try? FileManager.default.removeItem(at: installation.updateHandoff)
            stage.recordFailure()
            throw error
        }
    }
}
