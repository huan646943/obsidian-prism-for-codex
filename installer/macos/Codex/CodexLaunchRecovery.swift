// SPDX-License-Identifier: GPL-3.0-only
// Cold-launch recovery adapted from Obsidian Prism's macOS launch guard.
import AppKit
import Darwin

struct CodexRelaunchPolicy {
    private var unconfirmed: ContinuousClock.Instant?
    private var recent: [ContinuousClock.Instant] = []

    mutating func recordAttempt(at now: ContinuousClock.Instant) -> Bool {
        recent.removeAll { $0.duration(to: now) >= .seconds(60) }
        guard recent.count < 5,
              unconfirmed.map({ $0.duration(to: now) >= .seconds(20) }) ?? true else { return false }
        recent.append(now)
        unconfirmed = now
        return true
    }

    mutating func confirmRenderer() {
        unconfirmed = nil
    }

    static func belongsToUpdate(launch: Date, applyStarted: Date, watcherStarted: Date) -> Bool {
        guard (0...30).contains(watcherStarted.timeIntervalSince(applyStarted)) else { return false }
        // The updater can open just before the old watcher's next launch scan.
        return (-2...30).contains(launch.timeIntervalSince(applyStarted)) && launch <= watcherStarted
    }

    static func legacyUpdateStart(registered: Date, cleared: Date, watcherStarted: Date) -> Date? {
        guard (0...15).contains(cleared.timeIntervalSince(registered)),
              (0...25).contains(watcherStarted.timeIntervalSince(cleared)) else { return nil }
        return registered.addingTimeInterval(-4)
    }
}

@MainActor
final class CodexLaunchRecovery {
    nonisolated static let updateStartedKey = "PRISM_CODEX_UPDATE_STARTED"
    private let installation: Installation
    private let clock = ContinuousClock()
    private let watcherStartedAt = Date()
    private let updateStartedAt: Date?
    private var seen = Set<pid_t>()
    private var policy = CodexRelaunchPolicy()
    private(set) var isRecovering = false

    init(installation: Installation) {
        self.installation = installation
        let receipt = try? String(contentsOf: installation.updateHandoff, encoding: .utf8)
        updateStartedAt = [receipt, ProcessInfo.processInfo.environment[Self.updateStartedKey]]
            .compactMap { $0.flatMap(TimeInterval.init) }.max().map(Date.init(timeIntervalSince1970:))
            ?? Self.legacyHandoff(for: installation, watcherStarted: watcherStartedAt)
        seen = Set(Self.apps.compactMap { app in
            if isCold(app) { return nil }
            return app.processIdentifier
        })
    }

    private static var apps: [NSRunningApplication] {
        NSRunningApplication.runningApplications(withBundleIdentifier: hostID)
    }

    func confirmRenderer() {
        policy.confirmRenderer()
    }

    func observeLaunches() async {
        for await _ in NSWorkspace.shared.notificationCenter.notifications(named: NSWorkspace.didLaunchApplicationNotification) {
            check()
        }
    }

    func check() {
        let apps = Self.apps
        seen.formIntersection(apps.map(\.processIdentifier))
        guard !isRecovering, apps.contains(where: { !seen.contains($0.processIdentifier) }),
              let host = NSWorkspace.shared.urlForApplication(withBundleIdentifier: hostID) else { return }
        let candidates = Self.profileApps(in: apps, host: host, installation: installation)
        guard candidates.count == 1, let (app, arguments) = candidates.first,
              !seen.contains(app.processIdentifier), !app.isTerminated, app.launchDate != nil else { return }
        guard isCold(app) else {
            seen.insert(app.processIdentifier)
            return
        }
        guard let arguments else { return } // The process may not be ready during the first scan.
        guard isBare(arguments) else {
            seen.insert(app.processIdentifier)
            return
        }

        isRecovering = true
        Task {
            defer { isRecovering = false }
            do {
                try await LauncherDeployment.withInstallationLock(at: installation.lock) {
                    try await recover(app, host: host)
                }
            } catch is LauncherDeployment.InstallationBusy {
                // Leave the launch eligible while the updater holds the lock.
            } catch {
                fputs("Could not reopen Codex with Prism enabled.\n", stderr)
            }
        }
    }

    private func isCold(_ app: NSRunningApplication) -> Bool {
        guard let launch = app.launchDate else { return false }
        let now = Date()
        if (0...5).contains(now.timeIntervalSince(launch)) { return true }
        // launchd may defer the replacement watcher if the old job was just registered.
        // Give only the launch handed off by this update a chance during the new watcher's first scan.
        return (0...5).contains(now.timeIntervalSince(watcherStartedAt)) && isUpdateLaunch(launch)
    }

    private func isUpdateLaunch(_ launch: Date) -> Bool {
        guard let updateStartedAt else { return false }
        return CodexRelaunchPolicy.belongsToUpdate(launch: launch, applyStarted: updateStartedAt, watcherStarted: watcherStartedAt)
    }

    private static func legacyHandoff(for installation: Installation, watcherStarted: Date) -> Date? {
        // Older updaters clear their staging directory after registering the new watcher,
        // but cannot supply a handoff timestamp in the launch agent.
        let keys: Set<URLResourceKey> = [.contentModificationDateKey, .creationDateKey, .isSymbolicLinkKey, .isDirectoryKey]
        let staging = installation.updatesDirectory
        guard let agent = try? installation.propertyList.resourceValues(forKeys: keys), agent.isSymbolicLink == false,
              let registered = agent.contentModificationDate,
              let info = try? staging.resourceValues(forKeys: keys), info.isDirectory == true, info.isSymbolicLink == false,
              let entries = try? FileManager.default.contentsOfDirectory(at: staging, includingPropertiesForKeys: Array(keys)) else { return nil }
        if entries.isEmpty, let cleared = info.contentModificationDate {
            return CodexRelaunchPolicy.legacyUpdateStart(registered: registered, cleared: cleared, watcherStarted: watcherStarted)
        }
        return entries.compactMap { entry -> Date? in
            let name = entry.lastPathComponent
            guard name.hasPrefix("apply-"), UUID(uuidString: String(name.dropFirst(6))) != nil,
                  let values = try? entry.resourceValues(forKeys: keys), values.isDirectory == true, values.isSymbolicLink == false,
                  let created = values.creationDate,
                  (0...15).contains(registered.timeIntervalSince(created)),
                  (0...25).contains(watcherStarted.timeIntervalSince(registered)) else { return nil }
            return created
        }.max()
    }

    private func recover(_ app: NSRunningApplication, host: URL) async throws {
        var attempt = policy
        guard isCold(app), !app.isTerminated, attempt.recordAttempt(at: clock.now), app.terminate() else { return }
        policy = attempt
        seen.insert(app.processIdentifier)
        guard await Self.waitForExit(app),
              Self.profileApps(in: Self.apps, host: host, installation: installation).isEmpty else { return }
        try await startCodex(host: host, installation: installation)
    }

    private static func waitForExit(_ app: NSRunningApplication) async -> Bool {
        let deadline = ContinuousClock.now + .seconds(8)
        while !app.isTerminated, ContinuousClock.now < deadline {
            do { try await Task.sleep(for: .milliseconds(100)) }
            catch { return false }
        }
        return app.isTerminated
    }

    static func hostForReconnect(_ installation: Installation) throws -> NSRunningApplication? {
        guard let host = NSWorkspace.shared.urlForApplication(withBundleIdentifier: hostID) else {
            throw reconnectError("Codex could not be found.")
        }
        let candidates = profileApps(in: apps, host: host, installation: installation)
        guard candidates.count <= 1, candidates.allSatisfy({ $0.1 != nil }) else {
            throw reconnectError("Could not identify one Codex window to restart. Close Codex and open it from Prism.")
        }
        return candidates.first?.0
    }

    static func reopen(_ app: NSRunningApplication, installation: Installation) async throws {
        try await LauncherDeployment.withInstallationLock(at: installation.lock) {
            if let current = try hostForReconnect(installation), current.processIdentifier != app.processIdentifier {
                throw reconnectError("The Codex process changed. Check its connection and try again.")
            }
            guard let host = NSWorkspace.shared.urlForApplication(withBundleIdentifier: hostID) else {
                throw reconnectError("Codex could not be found.")
            }
            if !app.isTerminated {
                guard app.terminate(), await waitForExit(app) else {
                    throw reconnectError("Codex did not quit. Finish any active tasks and try again.")
                }
            }
            guard try hostForReconnect(installation) == nil else {
                throw reconnectError("Codex started again. Check its connection and try again.")
            }
            try await startCodex(host: host, installation: installation)
        }
    }

    private static func reconnectError(_ message: String) -> NSError {
        NSError(domain: service, code: 5, userInfo: [NSLocalizedDescriptionKey: message])
    }

    private static func profileApps(in apps: [NSRunningApplication], host: URL, installation: Installation)
        -> [(NSRunningApplication, [String]?)] {
        let host = host.resolvingSymlinksInPath()
        return apps.compactMap { app in
            guard app.bundleURL?.resolvingSymlinksInPath() == host else { return nil }
            let arguments = arguments(for: app.processIdentifier)
            if let arguments, !belongsToProfile(arguments, installation: installation) { return nil }
            return (app, arguments)
        }
    }

    private static func belongsToProfile(_ arguments: [String], installation: Installation) -> Bool {
        let prefix = "--user-data-dir="
        if let profile = arguments.first(where: { $0.hasPrefix(prefix) }) {
            let directory = URL(fileURLWithPath: String(profile.dropFirst(prefix.count)), isDirectory: true)
            return directory.resolvingSymlinksInPath() == installation.profile.resolvingSymlinksInPath()
        }
        return installation.label == Installation.standard.label
    }

    private func isBare(_ arguments: [String]) -> Bool {
        if installation.label == Installation.standard.label { return arguments.isEmpty }
        return arguments.count == 1 && arguments[0].hasPrefix("--user-data-dir=")
            && Self.belongsToProfile(arguments, installation: installation)
    }

    // Read only the explicit argument vector. The environment follows it in the kernel buffer.
    private static func arguments(for pid: pid_t) -> [String]? {
        var mib = [CTL_KERN, KERN_PROCARGS2, pid]
        var size = 0
        guard sysctl(&mib, UInt32(mib.count), nil, &size, nil, 0) == 0,
              size > MemoryLayout<Int32>.size, size <= 1024 * 1024 else { return nil }
        var bytes = [UInt8](repeating: 0, count: size)
        guard sysctl(&mib, UInt32(mib.count), &bytes, &size, nil, 0) == 0 else { return nil }
        let count = bytes.withUnsafeBytes { $0.loadUnaligned(as: Int32.self) }
        guard (1...1024).contains(count),
              let endOfExecutable = bytes[MemoryLayout<Int32>.size..<size].firstIndex(of: 0) else { return nil }
        var start = endOfExecutable + 1
        while start < size, bytes[start] == 0 { start += 1 }
        var arguments = [String]()
        for _ in 0..<count {
            guard start < size, let end = bytes[start..<size].firstIndex(of: 0),
                  let argument = String(bytes: bytes[start..<end], encoding: .utf8) else { return nil }
            arguments.append(argument)
            start = end + 1
        }
        return Array(arguments.dropFirst())
    }
}

@MainActor
func runCodexWatcherLoop() {
    // AppKit needs the main run loop for launch notifications and exit state updates.
    RunLoop.main.add(NSMachPort(), forMode: .common)
    RunLoop.main.run()
}

@MainActor
func startCodex(host: URL, installation: Installation) async throws {
    let configuration = NSWorkspace.OpenConfiguration()
    configuration.createsNewApplicationInstance = true
    configuration.arguments = [
        "--user-data-dir=" + installation.profile.path,
        "--remote-debugging-port=0",
        "--remote-debugging-address=127.0.0.1",
    ]
    if installation.label != Installation.standard.label {
        configuration.environment = ["CODEX_HOME": installation.codexHome.path]
    }
    _ = try await NSWorkspace.shared.openApplication(at: host, configuration: configuration)
}
