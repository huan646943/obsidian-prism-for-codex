// SPDX-License-Identifier: GPL-3.0-only
import AppKit
import CryptoKit
import Foundation

extension Installation {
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

    @MainActor
    func hostIsRunning() -> Bool {
        if !NSRunningApplication.runningApplications(withBundleIdentifier: hostID).isEmpty { return true }
        guard label != Self.standard.label else { return false }
        // The isolated host may have a separate bundle identifier.
        let root = profile.deletingLastPathComponent().resolvingSymlinksInPath().path + "/"
        return NSWorkspace.shared.runningApplications.contains {
            $0.bundleURL?.resolvingSymlinksInPath().path.hasPrefix(root) == true
                && $0.bundleIdentifier != Bundle.main.bundleIdentifier
        }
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
    return CodexUpdateController(stage: stage, preferences: preferences, hostIsRunning: { installation.hostIsRunning() }) {
        let options = NSWorkspace.OpenConfiguration()
        options.activates = false
        options.createsNewApplicationInstance = true
        options.arguments = ["--apply-staged", installation.profile.path, installation.codexHome.path]
        _ = try await NSWorkspace.shared.openApplication(at: Bundle.main.bundleURL, configuration: options)
    }
}

@MainActor
func applyStagedUpdate(_ installation: Installation) throws {
    guard !installation.hostIsRunning() else { return }
    let stage = try installation.updateStage()
    let current = Bundle.main.bundleURL
    let directory = installation.label == Installation.standard.label
        ? LauncherDeployment.applicationsDirectory(for: current)
        : installation.profile.deletingLastPathComponent().appendingPathComponent("Applications", isDirectory: true)
    guard current.deletingLastPathComponent().resolvingSymlinksInPath() == directory.resolvingSymlinksInPath() else {
        throw CodexUpdateManifest.failure("launcher-not-installed")
    }
    try LauncherDeployment.withInstallationLock(at: installation.lock) {
        guard FileManager.default.fileExists(atPath: installation.propertyList.path) else { return }
        guard !installation.hostIsRunning() else { return }
        var registrationAttempted = false
        do {
            try stage.apply { bundle in
                guard !installation.hostIsRunning() else { throw CodexUpdateManifest.failure("host-running") }
                try LauncherDeployment.install(from: bundle, in: directory) { executable in
                    registrationAttempted = true
                    try install(installation, executable: executable)
                }
            }
        } catch {
            if (error as NSError).localizedDescription != "host-running" { stage.recordFailure() }
            // Reload the restored watcher only after the launcher rollback returns.
            if registrationAttempted, let executable = Bundle(url: current)?.executableURL {
                try? install(installation, executable: executable)
            }
            throw error
        }
    }
}
