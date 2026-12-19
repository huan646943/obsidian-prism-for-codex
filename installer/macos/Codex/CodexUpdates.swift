// SPDX-License-Identifier: GPL-3.0-only
import AppKit
import CryptoKit
import Foundation

struct CodexUpdateVersion: Comparable, Sendable {
    let text: String
    let components: [Int]

    init?(_ text: String) {
        guard text.utf8.count <= 32 else { return nil }
        let parts = text.split(separator: ".", omittingEmptySubsequences: false)
        let numbers = parts.compactMap { Int($0) }
        guard parts.count == 3, numbers.count == 3, numbers.allSatisfy({ $0 >= 0 }),
              numbers.map(String.init).joined(separator: ".") == text else { return nil }
        self.text = text
        components = numbers
    }

    static func < (lhs: Self, rhs: Self) -> Bool {
        lhs.components.lexicographicallyPrecedes(rhs.components)
    }
}

struct CodexUpdateManifest: Decodable, Sendable {
    static let packageName = "Prism-for-Codex-macOS-universal.dmg"
    static let manifestName = "Prism-for-Codex-update.json"
    static let maxPackageBytes = 64 * 1024 * 1024
    let version: String
    let file: String
    let sha256: String
    let size: Int

    private struct Envelope: Decodable {
        let payload: Data
        let signature: Data
    }

    struct Obsolete: Error {}

    static func verify(_ data: Data, key: Curve25519.Signing.PublicKey,
                       newerThan current: CodexUpdateVersion, expected: CodexUpdateVersion? = nil) throws -> Self {
        let envelope = try JSONDecoder().decode(Envelope.self, from: data)
        guard key.isValidSignature(envelope.signature, for: envelope.payload) else { throw failure("invalid-signature") }
        let manifest = try JSONDecoder().decode(Self.self, from: envelope.payload)
        guard let version = CodexUpdateVersion(manifest.version),
              expected == nil || version == expected, manifest.file == packageName,
              (1...maxPackageBytes).contains(manifest.size),
              manifest.sha256.range(of: "^[0-9a-f]{64}$", options: .regularExpression) != nil else {
            throw failure("invalid-manifest")
        }
        guard version > current else { throw Obsolete() }
        return manifest
    }

    func validate(_ package: Data) throws {
        let digest = SHA256.hash(data: package).map { String(format: "%02x", $0) }.joined()
        guard package.count == size, digest == sha256 else { throw Self.failure("invalid-package") }
    }

    static func failure(_ code: String) -> NSError {
        NSError(domain: "org.prism-for-codex.update", code: 1, userInfo: [NSLocalizedDescriptionKey: code])
    }
}

private final class CodexUpdateRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        let hosts = ["release-assets.githubusercontent.com", "objects.githubusercontent.com", "github-releases.githubusercontent.com"]
        guard task.originalRequest?.url?.host == "github.com", let url = request.url, url.scheme == "https",
              url.port == nil, url.user == nil, url.password == nil, hosts.contains(url.host ?? "") else {
            completionHandler(nil)
            return
        }
        completionHandler(request)
    }
}

struct CodexUpdateSource {
    private static let repository = "huan646943/obsidian-prism-for-codex"
    private let session: URLSession

    private struct Release: Decodable {
        let tag_name: String
        let draft: Bool
        let prerelease: Bool
        let body: String?
    }

    struct Candidate {
        let version: CodexUpdateVersion
        let notes: String
    }

    init() {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = 20
        configuration.timeoutIntervalForResource = 120
        session = URLSession(configuration: configuration, delegate: CodexUpdateRedirects(), delegateQueue: nil)
    }

    func latest(after current: CodexUpdateVersion) async throws -> Candidate? {
        let url = URL(string: "https://api.github.com/repos/\(Self.repository)/releases/latest")!
        let release = try JSONDecoder().decode(Release.self, from: await fetch(url, limit: 512 * 1024))
        guard !release.draft, !release.prerelease, release.tag_name.hasPrefix("codex-v"),
              let version = CodexUpdateVersion(String(release.tag_name.dropFirst(7))) else {
            throw CodexUpdateManifest.failure("invalid-release")
        }
        guard version > current else { return nil }
        return Candidate(version: version, notes: String((release.body ?? "").prefix(2400)))
    }

    func asset(_ name: String, for version: CodexUpdateVersion, limit: Int) async throws -> Data {
        let url = URL(string: "https://github.com/\(Self.repository)/releases/download/codex-v\(version.text)/\(name)")!
        return try await fetch(url, limit: limit)
    }

    func download(_ candidate: Candidate, stage: CodexUpdateStage) async throws -> (manifest: Data, package: Data) {
        let signed = try await asset(CodexUpdateManifest.manifestName, for: candidate.version, limit: 16 * 1024)
        let manifest = try CodexUpdateManifest.verify(signed, key: stage.key, newerThan: stage.current, expected: candidate.version)
        return (signed, try await asset(manifest.file, for: candidate.version, limit: manifest.size))
    }

    private func fetch(_ url: URL, limit: Int) async throws -> Data {
        var request = URLRequest(url: url)
        request.setValue("Prism-for-Codex", forHTTPHeaderField: "User-Agent")
        let (bytes, response) = try await session.bytes(for: request)
        guard let http = response as? HTTPURLResponse else { throw CodexUpdateManifest.failure("download-failed") }
        if url.host == "api.github.com", http.statusCode == 429 ||
            (http.statusCode == 403 && http.value(forHTTPHeaderField: "X-RateLimit-Remaining") == "0") {
            throw CodexUpdateManifest.failure("github-rate-limited")
        }
        guard http.statusCode == 200,
              http.expectedContentLength <= limit else { throw CodexUpdateManifest.failure("download-failed") }
        var data = Data()
        for try await byte in bytes {
            guard data.count < limit else { throw CodexUpdateManifest.failure("download-too-large") }
            data.append(byte)
        }
        return data
    }
}

struct CodexUpdateStage {
    let directory: URL
    let current: CodexUpdateVersion
    let key: Curve25519.Signing.PublicKey
    private var package: URL { directory.appendingPathComponent(CodexUpdateManifest.packageName) }
    private var envelope: URL { directory.appendingPathComponent(CodexUpdateManifest.manifestName) }
    private var failure: URL { directory.appendingPathComponent("apply-failed") }
    var failed: Bool { FileManager.default.fileExists(atPath: failure.path) }
    var pending: Bool { FileManager.default.fileExists(atPath: envelope.path) }

    func store(_ update: Data, package bytes: Data) throws {
        let manifest = try CodexUpdateManifest.verify(update, key: key, newerThan: current)
        try manifest.validate(bytes)
        try prepare()
        try? FileManager.default.removeItem(at: envelope)
        try bytes.write(to: package, options: .atomic)
        try update.write(to: envelope, options: .atomic)
        try? FileManager.default.removeItem(at: failure)
    }

    // A manual upgrade can leave a signed update for the same or an older build.
    // Only inspect the manifest here. The installer still verifies the DMG before mounting.
    @discardableResult
    func reconcile() throws -> CodexUpdateManifest? {
        guard pending || failed else { return nil }
        try prepare()
        guard pending else { clear(); return nil }
        let signed = try read(envelope, maximum: 16 * 1024)
        do {
            return try CodexUpdateManifest.verify(signed, key: key, newerThan: current)
        } catch is CodexUpdateManifest.Obsolete {
            clear()
            return nil
        }
    }

    private func clear() {
        // Never recursively remove a directory at a cache file path.
        for file in [envelope, package, failure] { _ = unlink(file.path) }
    }

    func apply(install: (URL) throws -> Void) throws {
        guard let manifest = try reconcile() else { return }
        let bytes = try read(package, maximum: manifest.size)
        try manifest.validate(bytes)
        // Mount the same verified bytes, independent of the pending file.
        let temporary = directory.appendingPathComponent("apply-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: temporary, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
        defer { try? FileManager.default.removeItem(at: temporary) }
        let verified = temporary.appendingPathComponent("update.dmg")
        try bytes.write(to: verified, options: .withoutOverwriting)
        let mount = temporary.appendingPathComponent("mounted", isDirectory: true)
        try FileManager.default.createDirectory(at: mount, withIntermediateDirectories: false)
        try Self.diskImage(["attach", verified.path, "-readonly", "-nobrowse", "-mountpoint", mount.path])
        defer { try? Self.diskImage(["detach", mount.path]) }
        let bundle = mount.appendingPathComponent("Prism for Codex.app", isDirectory: true)
        guard Bundle(url: bundle)?.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String == manifest.version else {
            throw CodexUpdateManifest.failure("bundle-version-mismatch")
        }
        try install(bundle)
        clear()
    }

    func recordFailure() {
        guard (try? prepare()) != nil else { return }
        try? Data().write(to: failure, options: .atomic)
    }

    func retry() throws {
        if failed && unlink(failure.path) != 0 && errno != ENOENT { throw CodexUpdateManifest.failure("invalid-failure-marker") }
    }

    private func prepare() throws {
        let manager = FileManager.default
        try manager.createDirectory(at: directory, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        let type = try directory.resourceValues(forKeys: [.isDirectoryKey, .isSymbolicLinkKey])
        guard type.isDirectory == true, type.isSymbolicLink == false else {
            throw CodexUpdateManifest.failure("invalid-staging-directory")
        }
    }

    private func read(_ url: URL, maximum: Int) throws -> Data {
        let properties = try url.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey, .isSymbolicLinkKey])
        guard properties.isRegularFile == true, properties.isSymbolicLink == false,
              let size = properties.fileSize, size <= maximum else { throw CodexUpdateManifest.failure("invalid-staged-file") }
        return try Data(contentsOf: url)
    }

    private static func diskImage(_ arguments: [String]) throws {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/hdiutil")
        process.arguments = arguments
        process.standardOutput = FileHandle.nullDevice
        process.standardError = FileHandle.nullDevice
        try process.run()
        process.waitUntilExit()
        guard process.terminationStatus == 0 else { throw CodexUpdateManifest.failure("disk-image-failed") }
    }
}

@MainActor
final class CodexUpdateController {
    struct Status: Encodable {
        let current: String
        let latest: String?
        let notes: String?
        let phase: String
        let automatic: Bool
        let willApply: Bool
    }

    private let stage: CodexUpdateStage
    private let preferences: UserDefaults
    private let source = CodexUpdateSource()
    private let startApply: () async throws -> Void
    private let store: (Data, Data) throws -> Void
    private let reconcile: () throws -> Void
    private var needsReconcile = true
    private let clock = ContinuousClock()
    private var nextCheck: ContinuousClock.Instant?
    private var nextApply: ContinuousClock.Instant?
    private var candidate: CodexUpdateSource.Candidate?
    private var work: Task<Void, Never>?
    private var phase = "idle"

    init(stage: CodexUpdateStage, preferences: UserDefaults, store: ((Data, Data) throws -> Void)? = nil,
         reconcile: (() throws -> Void)? = nil, startApply: @escaping () async throws -> Void) {
        self.stage = stage
        self.preferences = preferences
        // Automatic updates are on by default; an explicit user "auto-off" still wins.
        preferences.register(defaults: ["automatic": true])
        self.reconcile = reconcile ?? { try stage.reconcile() }
        self.startApply = startApply
        self.store = store ?? { try stage.store($0, package: $1) }
    }

    private var automatic: Bool { preferences.bool(forKey: "automatic") }
    private var manualApply: Bool { preferences.bool(forKey: "manualApply") }

    private func reconcileIfNeeded() {
        guard needsReconcile, work == nil else { return }
        do {
            if stage.pending || stage.failed { try reconcile() }
        } catch is LauncherDeployment.InstallationBusy {
            return // A newly launched watcher can start before the installer releases its lock.
        } catch {
            stage.recordFailure()
        }
        needsReconcile = false
        if !stage.pending {
            if manualApply { preferences.removeObject(forKey: "manualApply") }
            if phase == "apply-failed" || phase == "staged" { phase = "idle" }
        }
    }

    func accept(_ commands: [String]) -> Status {
        if commands.contains("check") || commands.contains("install") { needsReconcile = true }
        reconcileIfNeeded()
        for command in commands {
            switch command {
            case "auto-on":
                preferences.set(true, forKey: "automatic")
                nextCheck = nil
            case "auto-off":
                preferences.set(false, forKey: "automatic")
            case "check": if !stage.pending || stage.failed { run(download: automatic) }
            case "install":
                if stage.pending {
                    do {
                        try stage.retry()
                        preferences.set(true, forKey: "manualApply")
                        nextApply = nil
                    } catch { phase = "apply-failed" }
                } else if candidate != nil { run(download: true, manual: true) }
            default: break
            }
        }
        return Status(current: stage.current.text, latest: candidate?.version.text, notes: candidate?.notes,
                      phase: stage.failed && work == nil ? "apply-failed" : (stage.pending && work == nil ? "staged" : phase),
                      automatic: automatic, willApply: automatic || manualApply)
    }

    func tick(canApply: Bool = true) {
        reconcileIfNeeded()
        guard work == nil, !needsReconcile else { return }
        if stage.pending && !stage.failed && (automatic || manualApply),
           canApply,
           nextApply.map({ clock.now >= $0 }) ?? true {
            nextApply = clock.now.advanced(by: .seconds(30))
            work = Task {
                defer { work = nil }
                do { try await startApply() }
                catch { stage.recordFailure(); phase = "apply-failed" }
            }
        } else if !stage.pending {
            if manualApply { preferences.removeObject(forKey: "manualApply") }
            if automatic && (nextCheck.map({ clock.now >= $0 }) ?? true) { run(download: true) }
        }
    }

    private func run(download: Bool, manual: Bool = false) {
        guard work == nil else { return }
        phase = "checking"
        if download || automatic { nextCheck = clock.now.advanced(by: .seconds(24 * 60 * 60)) }
        work = Task {
            defer { work = nil }
            do {
                let available: CodexUpdateSource.Candidate?
                if manual { available = candidate }
                else { available = try await source.latest(after: stage.current) }
                candidate = available
                guard let available else { phase = "current"; return }
                guard download && (manual || automatic) else { phase = "available"; return }
                phase = "downloading"
                let update = try await source.download(available, stage: stage)
                guard manual || automatic else { phase = "available"; return }
                try store(update.manifest, update.package)
                preferences.set(manual, forKey: "manualApply")
                phase = "staged"
            } catch {
                phase = error is URLError ? "offline" : "verification-failed"
            }
        }
    }
}
