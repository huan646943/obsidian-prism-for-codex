// SPDX-License-Identifier: GPL-3.0-only
// Compile with CodexUpdates.swift and LauncherDeployment.swift.
import CryptoKit
import Foundation

private enum FixtureError: Error {
    case registrationRejected
    case expectation(String)
}

private func require(_ condition: Bool, _ message: String) throws {
    guard condition else { throw FixtureError.expectation(message) }
}

private func rejects(_ message: String, _ operation: () throws -> Void) throws {
    do { try operation() }
    catch { return }
    throw FixtureError.expectation(message)
}

private func signed(version: String, package: Data, key: Curve25519.Signing.PrivateKey) throws -> Data {
    let hash = SHA256.hash(data: package).map { String(format: "%02x", $0) }.joined()
    let payload = try JSONSerialization.data(withJSONObject: [
        "version": version, "file": CodexUpdateManifest.packageName, "sha256": hash, "size": package.count,
    ])
    return try JSONSerialization.data(withJSONObject: [
        "payload": payload.base64EncodedString(), "signature": key.signature(for: payload).base64EncodedString(),
    ])
}

@main
private struct CodexUpdateTest {
    @MainActor
    static func main() async throws {
        guard CommandLine.arguments.count == 3 else { throw FixtureError.expectation("Pass the old app and newer test DMG.") }
        let oldApp = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
        let package = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[2]))
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("prism-update-regression-\(UUID())")
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: false)
        defer { try? FileManager.default.removeItem(at: directory) }

        let key = Curve25519.Signing.PrivateKey()
        let otherKey = Curve25519.Signing.PrivateKey()
        let oldVersion = "0.2.2"
        let newVersion = "0.2.3"
        let current = CodexUpdateVersion(oldVersion)!
        let newer = CodexUpdateVersion(newVersion)!
        let manifest = try signed(version: newVersion, package: package, key: key)
        let rogue = try signed(version: newVersion, package: package, key: otherKey)
        let downgrade = try signed(version: "0.1.9", package: package, key: key)
        let stage = CodexUpdateStage(directory: directory.appendingPathComponent("stage"), current: current, key: key.publicKey)
        try require(CodexUpdateVersion("0.2.10")! > newer && CodexUpdateVersion("0.2.3-beta") == nil,
                    "Stable versions must compare numerically.")
        try rejects("An unknown signing key was accepted.") { try stage.store(rogue, package: package) }
        try rejects("A downgrade was accepted.") { try stage.store(downgrade, package: package) }
        let invalidPackage = Data(repeating: 0, count: package.count)
        try rejects("A modified DMG was accepted.") { try stage.store(manifest, package: invalidPackage) }
        try rejects("A mismatched release tag was accepted.") {
            _ = try CodexUpdateManifest.verify(manifest, key: key.publicKey, newerThan: current, expected: CodexUpdateVersion("0.2.4"))
        }
        try require(!stage.pending, "Invalid downloads must remain unstaged.")

        let domain = "org.prism-for-codex.fixture.\(UUID())"
        let prefs = UserDefaults(suiteName: domain)!
        defer { prefs.removePersistentDomain(forName: domain) }
        let envelope = stage.directory.appendingPathComponent(CodexUpdateManifest.manifestName)
        let image = stage.directory.appendingPathComponent(CodexUpdateManifest.packageName)
        let equal = try signed(version: oldVersion, package: package, key: key)
        let startup = CodexUpdateController(stage: stage, preferences: prefs) {
            throw FixtureError.expectation("A stale update must never start an installation.")
        }
        func seed(_ data: Data) throws {
            try stage.store(manifest, package: package)
            try data.write(to: envelope, options: .atomic)
            stage.recordFailure()
        }
        try seed(downgrade)
        prefs.set(true, forKey: "manualApply")
        let initial = startup.accept([])
        try require(initial.phase == "idle" && !stage.pending && !stage.failed && !prefs.bool(forKey: "manualApply") &&
                    !FileManager.default.fileExists(atPath: image.path), "An older cached release survived startup.")
        try seed(equal)
        let retry = startup.accept(["install"])
        try require(retry.phase == "idle" && !stage.pending && !stage.failed, "Retry must not install the current version.")
        stage.recordFailure()
        try stage.reconcile()
        try require(!stage.failed, "An orphaned failure marker survived.")
        try seed(rogue)
        try rejects("A foreign signature was trusted during cleanup.") { try stage.reconcile() }
        try stage.store(manifest, package: package)
        try invalidPackage.write(to: image)
        try rejects("A corrupted staged DMG reached installation.") {
            try stage.apply { _ in fatalError("unverified install") }
        }
        try seed(equal)
        var busy = true
        let restarting = CodexUpdateController(stage: stage, preferences: prefs, reconcile: {
            if busy { throw LauncherDeployment.InstallationBusy() }
            try stage.reconcile()
        }) {}
        _ = restarting.accept(["auto-off"])
        try require(stage.pending, "Cleanup must wait for an active installation.")
        busy = false
        restarting.tick()
        try require(!stage.pending && !stage.failed, "Cleanup did not resume when the lock became available.")
        prefs.removeObject(forKey: "automatic")
        let applications = directory.appendingPathComponent("Applications")
        var executable: URL?
        try LauncherDeployment.install(from: oldApp, in: applications) { executable = $0 }
        guard let executable else { throw FixtureError.expectation("Initial install did not register the launcher.") }
        let installed = applications.appendingPathComponent("Prism for Codex.app")
        func installedVersion() throws -> String? {
            let info = try Data(contentsOf: installed.appendingPathComponent("Contents/Info.plist"))
            let values = try PropertyListSerialization.propertyList(from: info, format: nil) as? [String: Any]
            return values?["CFBundleShortVersionString"] as? String
        }

        try stage.store(manifest, package: package)
        try rejects("A failed registration must fail the update.") {
            try stage.apply { bundle in
                try LauncherDeployment.install(from: bundle, in: applications) { _ in throw FixtureError.registrationRejected }
            }
        }
        let rolledBack = try installedVersion()
        try require(rolledBack == oldVersion && FileManager.default.isExecutableFile(atPath: executable.path) && stage.pending,
                    "Registration failure must restore the working bundle and keep the update.")
        stage.recordFailure()

        var applied = 0
        let controller = CodexUpdateController(stage: stage, preferences: prefs) {
            try stage.apply { bundle in
                try LauncherDeployment.install(from: bundle, in: applications) { _ in }
            }
            applied += 1
        }
        try require(controller.accept([]).automatic, "Automatic updating must be on in a fresh profile.")
        try require(!controller.accept(["auto-off"]).automatic, "Turning automatic updates off must persist.")
        controller.tick()
        try require(applied == 0 && stage.failed, "A failed update must require retry.")
        _ = controller.accept(["install"])
        controller.tick(canApply: false)
        await Task.yield()
        try require(applied == 0 && stage.pending && !stage.failed, "Cold-launch recovery must defer a verified pending update.")
        controller.tick()
        await Task.yield()
        for _ in 0..<50 where applied == 0 && !stage.failed { try await Task.sleep(for: .milliseconds(20)) }
        let updated = try installedVersion()
        try require(applied == 1 && updated == newVersion && !stage.pending, "The verified bundle must install while Codex stays open.")
        controller.tick()
        try await Task.sleep(for: .milliseconds(50))
        try require(applied == 1, "The update must install exactly once.")
        let lock = directory.appendingPathComponent("installation.lock")
        let overlapRejected = try await overlapUsesSameLock(lock)
        try require(overlapRejected, "A different installation operation must not enter while recovery owns its lock.")
        try seed(downgrade)
        let checked = controller.accept(["check"])
        try require(checked.phase == "checking" && !stage.failed && !stage.pending,
                    "An obsolete update blocked an explicit check.")
        print("PASS: stale and equal cache, lock race, retry, explicit check, trusted manifest, bad key, hash mismatch, wrong tag, downgrade, recovery deferral, Codex-open install, exactly once, rollback")
    }

    @MainActor
    private static func overlapUsesSameLock(_ lock: URL) async throws -> Bool {
        var overlapRejected = false
        try await LauncherDeployment.withInstallationLock(at: lock) {
            await Task.yield()
            do {
                try LauncherDeployment.withInstallationLock(at: lock) {}
            } catch is LauncherDeployment.InstallationBusy {
                overlapRejected = true
            }
        }
        return overlapRejected
    }
}
