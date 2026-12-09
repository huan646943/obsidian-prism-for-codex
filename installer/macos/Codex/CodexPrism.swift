// SPDX-License-Identifier: GPL-3.0-only
// Modified for Prism for Codex by huan646943 on 2026-12-01.
// Codex host installer and watcher added to the Obsidian Prism fork.
import AppKit
import CryptoKit
import Foundation

let service = "org.prism-for-codex.watcher"
let hostID = "com.openai.codex"
private let localhost = "127.0.0.1"
private let home = FileManager.default.homeDirectoryForCurrentUser
let defaultProfile = home.appendingPathComponent("Library/Application Support/Codex")
let defaultCodexHome = home.appendingPathComponent(".codex")
let launchDomain = "gui/\(getuid())"
private let rendererModules = [
    "vial-core.js", "capsule-skin.js", "inline-fallback.js", "pulse-vial-bridge.js",
    "ripple-core.js", "ripple-worker.js", "home-ripple-host.js", "conv-aura.js", "prism-rim-canvas.js",
    "usage-core.js", "i18n-core.js", "i18n-locales.js", "home-studio-panel.js",
    "settings-panel.js", "i18n-ext-beta4.js", "settings-ext-beta4.js", "font-customizer.js", "smooth-caret.js", "motion-engine.js",
    "wallpaper-client.js", "wallpaper-settings-ui.js", "codex-weather-canvas.cjs", "codex-winter.cjs", "codex-wallpaper.cjs", "codex-mascot-roof.cjs", "codex-sidebar-running.cjs",
    "codex-typing-effects.cjs", "codex-host-observer.cjs", "codex-context-card.cjs", "codex-settings-layout.cjs", "codex-runtime.cjs",
]
private let payloadError = NSError(domain: service, code: 1, userInfo: [
    NSLocalizedDescriptionKey: "The Prism renderer resources are missing."
])

private struct Target: Decodable {
    let type: String
    let url: String
    let webSocketDebuggerUrl: URL?
}

private struct RolloutEvent: Decodable {
    struct Payload: Decodable {
        struct Item: Decodable {
            let type: String
            let id: String?
        }
        struct Usage: Decodable {
            struct Tokens: Decodable {
                let total_tokens: Int
                let input_tokens: Int?
                let cached_input_tokens: Int?
            }
            let model_context_window: Int?
            let last_token_usage: Tokens?
            let total_token_usage: Tokens?
        }
        struct Limits: Decodable {
            let primary: Limit?
            let secondary: Limit?
        }
        let type: String?
        let info: Usage?
        let rate_limits: Limits?
        let model: String?
        let item: Item?
    }
    let type: String
    let timestamp: String?
    let payload: Payload
}

private struct Limit: Codable {
    let used_percent: Double
    let window_minutes: Int?
    let resets_at: Int?
}

private struct Usage: Encodable {
    struct Window: Encodable {
        let usedPercent: Double
        let minutes: Int?
        let resetsAt: Int?
    }
    let fill: Double
    let window: Int
    let streaming: Bool
    let used: Int
    let cachePercent: Double?
    let limits: [Window]
    var model: String? = nil
}

private struct HomeUsage: Encodable {
    struct Model: Encodable {
        var total = 0
        var input = 0
        var cacheRead = 0
    }
    struct Day: Encodable {
        var total = 0
        var input = 0
        var cacheRead = 0
        var calls = 0
        var models: [String: Model] = [:]

        mutating func add(total: Int, input: Int, cached: Int, model: String?) {
            self.total += total
            self.input += input
            cacheRead += cached
            guard let model else { return }
            models[model, default: Model()].total += total
            models[model, default: Model()].input += input
            models[model, default: Model()].cacheRead += cached
        }
    }
    let cascadeId: String
    let days: [String: Day]
}

private struct HomeSnapshot: Encodable {
    let records: [HomeUsage]
    let limits: [Usage.Window]
}

private final class SessionUsage {
    private let sessions: URL
    private var files: [UUID: URL] = [:]
    private var lastRead: (file: URL, size: UInt64, usage: Usage?)?
    private var overviewCache: [URL: (size: Int, usage: HomeUsage)] = [:]
    private let scanLimit: UInt64 = 1_048_576
    private var nextDiscovery = Date.distantPast
    private var nextHomeFallback = Date.distantPast
    private var recentHomeIDs: [UUID] = []
    private let rediscoveryDelay: TimeInterval = 3

    init(_ codexHome: URL) {
        sessions = codexHome.appendingPathComponent("sessions")
    }

    private func sessionFile(_ id: UUID) -> URL? {
        if let cached = files[id], FileManager.default.fileExists(atPath: cached.path) { return cached }
        files[id] = nil
        discoverSessionFiles()
        return files[id]
    }
    private func discoverSessionFiles() {
        let now = Date()
        guard now >= nextDiscovery else { return }
        nextDiscovery = now.addingTimeInterval(rediscoveryDelay)
        let names = FileManager.default.enumerator(at: sessions, includingPropertiesForKeys: nil)
        while let file = names?.nextObject() as? URL {
            guard file.lastPathComponent.hasPrefix("rollout-"), file.pathExtension == "jsonl" else { continue }
            let suffix = file.deletingPathExtension().lastPathComponent.suffix(36)
            if let found = UUID(uuidString: String(suffix)) { files[found] = file }
        }
    }

    func read(_ id: UUID) throws -> Usage? {
        guard let file = sessionFile(id) else { return nil }

        let reader = try FileHandle(forReadingFrom: file)
        defer { try? reader.close() }
        let size = try reader.seekToEnd()
        if lastRead?.file == file && lastRead?.size == size { return lastRead?.usage }
        try reader.seek(toOffset: size > scanLimit ? size - scanLimit : 0)
        let data = try reader.readToEnd() ?? Data()
        let usage = parse(data)
        lastRead = (file, size, usage)
        return usage
    }

    func overview(_ ids: [UUID]) async -> [HomeUsage] {
        var records: [HomeUsage] = []
        for id in ids {
            guard let file = sessionFile(id),
                  let metadata = try? file.resourceValues(forKeys: [.fileSizeKey]),
                  let size = metadata.fileSize else { continue }
            if let cached = overviewCache[file], cached.size == size {
                records.append(cached.usage)
            } else if let record = try? await overviewRecord(file, id: id) {
                overviewCache[file] = (size, record)
                records.append(record)
            }
        }
        return records
    }

    func homeSessionIDs(_ sidebar: [UUID]) -> [UUID] {
        let matching = { sidebar.filter { self.files[$0].map { FileManager.default.fileExists(atPath: $0.path) } ?? false } }
        let known = matching()
        if !known.isEmpty { return known }
        let now = Date()
        guard now >= nextHomeFallback else { return recentHomeIDs }
        discoverSessionFiles()
        let discovered = matching()
        if !discovered.isEmpty { return discovered }
        // Some Codex builds use a distinct sidebar identity for otherwise local sessions.
        let dated = files.compactMap { id, file -> (UUID, Date)? in
            guard let values = try? file.resourceValues(forKeys: [.contentModificationDateKey]),
                  let modified = values.contentModificationDate else { return nil }
            return (id, modified)
        }
        recentHomeIDs = dated.sorted { $0.1 > $1.1 }.prefix(16).map { $0.0 }
        nextHomeFallback = now.addingTimeInterval(10)
        return recentHomeIDs
    }
    func invalidateHomeCache() {
        lastRead = nil
        overviewCache.removeAll(keepingCapacity: true)
        nextDiscovery = .distantPast
        nextHomeFallback = .distantPast
    }

    func recentLimits(_ ids: [UUID]) -> [Usage.Window] {
        let dated = ids.compactMap { id -> (UUID, Date)? in
            guard let file = sessionFile(id),
                  let metadata = try? file.resourceValues(forKeys: [.contentModificationDateKey]),
                  let modified = metadata.contentModificationDate else { return nil }
            return (id, modified)
        }
        for (id, _) in dated.sorted(by: { $0.1 > $1.1 }) {
            if let usage = try? read(id), !usage.limits.isEmpty { return usage.limits }
        }
        return []
    }

    private func overviewRecord(_ file: URL, id: UUID) async throws -> HomeUsage {
        let decoder = JSONDecoder()
        let clock = ISO8601DateFormatter()
        clock.formatOptions.insert(.withFractionalSeconds)
        let wholeSecondsClock = ISO8601DateFormatter()
        let calendar = Calendar.current
        var days: [String: HomeUsage.Day] = [:]
        var model: String?
        var userItems = Set<String>()
        var totals = (tokens: 0, input: 0, cached: 0)
        for try await line in file.lines {
            guard let event = try? decoder.decode(RolloutEvent.self, from: Data(line.utf8)) else { continue }
            if event.type == "turn_context", let eventModel = event.payload.model {
                model = eventModel
                continue
            }
            let isUser = event.type == "event_msg" && event.payload.type == "item_completed" &&
                event.payload.item?.type == "UserMessage"
            let isUsage = event.type == "event_msg" && event.payload.type == "token_count"
            guard isUser || isUsage, let timestamp = event.timestamp,
                  let stamp = clock.date(from: timestamp) ?? wholeSecondsClock.date(from: timestamp) else { continue }
            let date = calendar.dateComponents([.year, .month, .day], from: stamp)
            guard let year = date.year, let month = date.month, let day = date.day else { continue }
            let key = String(format: "%04d-%02d-%02d", year, month, day)
            if isUser {
                let itemID = event.payload.item?.id
                if itemID.map({ userItems.insert($0).inserted }) ?? true {
                    days[key, default: HomeUsage.Day()].calls += 1
                }
            }
            if isUsage, let usage = event.payload.info?.total_token_usage {
                let cached = usage.cached_input_tokens ?? 0
                let input = max(0, (usage.input_tokens ?? 0) - cached)
                let totalChange = max(0, usage.total_tokens - totals.tokens)
                let inputChange = max(0, input - totals.input)
                let cacheChange = max(0, cached - totals.cached)
                days[key, default: HomeUsage.Day()].add(total: totalChange, input: inputChange, cached: cacheChange, model: model)
                totals = (max(totals.tokens, usage.total_tokens), max(totals.input, input), max(totals.cached, cached))
            }
        }
        return HomeUsage(cascadeId: id.uuidString.lowercased(), days: days)
    }

    private func parse(_ data: Data) -> Usage? {
        var streaming: Bool?
        var selected: Usage?
        let decoder = JSONDecoder()
        let eventMessage = Data("event_msg".utf8)
        let turnContext = Data("turn_context".utf8)
        // Stop at the relevant tail records without splitting up to 1 MiB into rows first.
        var end = data.endIndex
        while end > data.startIndex {
            let boundary = data[..<end].lastIndex(of: 10)
            let start = boundary.map { data.index(after: $0) } ?? data.startIndex
            let row = data[start..<end]
            end = boundary ?? data.startIndex
            let candidate = selected == nil ? "event_msg" : "turn_context"
            guard row.range(of: selected == nil ? eventMessage : turnContext) != nil,
                  let event = try? decoder.decode(RolloutEvent.self, from: Data(row)),
                  event.type == candidate else { continue }

            if selected != nil {
                selected?.model = event.payload.model
                break
            }

            if streaming == nil {
                if event.payload.type == "task_started" { streaming = true }
                if ["task_complete", "turn_aborted"].contains(event.payload.type) { streaming = false }
            }
            guard event.payload.type == "token_count", let info = event.payload.info,
                  let capacity = info.model_context_window, capacity > 0,
                  let tokens = info.last_token_usage else { continue }
            let fraction = min(1, max(0, Double(tokens.total_tokens) / Double(capacity)))
            var cachePercent: Double?
            if let input = tokens.input_tokens, input > 0, let cached = tokens.cached_input_tokens {
                cachePercent = min(100, max(0, 100 * Double(cached) / Double(input)))
            }
            let limits = event.payload.rate_limits
            let windows = [limits?.primary, limits?.secondary].compactMap { $0 }.map {
                Usage.Window(usedPercent: $0.used_percent, minutes: $0.window_minutes, resetsAt: $0.resets_at)
            }
            selected = Usage(fill: fraction, window: capacity, streaming: streaming ?? false,
                             used: tokens.total_tokens, cachePercent: cachePercent, limits: windows)
        }
        return selected
    }
}

final class RendererConnection {
    private let socket: URLSessionWebSocketTask
    private var nextID = 0

    init(_ target: URL, session: URLSession) {
        socket = session.webSocketTask(with: target)
        socket.resume()
    }

    func close() {
        socket.cancel(with: .goingAway, reason: nil)
    }

    func evaluate(_ expression: String, awaitPromise: Bool = false) async throws -> Any? {
        nextID += 1
        let request: [String: Any] = [
            "id": nextID,
            "method": "Runtime.evaluate",
            "params": ["expression": expression, "returnByValue": true, "awaitPromise": awaitPromise],
        ]
        let data = try JSONSerialization.data(withJSONObject: request)
        try await socket.send(.string(String(decoding: data, as: UTF8.self)))
        while true {
            let message = try await socket.receive()
            let replyData: Data
            switch message {
            case .data(let bytes): replyData = bytes
            case .string(let text): replyData = Data(text.utf8)
            @unknown default: continue
            }
            let reply = try JSONSerialization.jsonObject(with: replyData) as? [String: Any]
            guard reply?["id"] as? Int == nextID else { continue }
            let result = reply?["result"] as? [String: Any]
            guard reply?["error"] == nil, result?["exceptionDetails"] == nil else {
                throw NSError(domain: service, code: 2, userInfo: [
                    NSLocalizedDescriptionKey: "The Codex renderer rejected the Prism adapter."
                ])
            }
            return (result?["result"] as? [String: Any])?["value"]
        }
    }
}

private final class Watcher {
    private let profile: URL
    private let usage: SessionUsage
    private let session: URLSession
    private let encoder = JSONEncoder()
    private var payload: (source: String, startup: String, mascots: String, revision: String)?
    private var mountedTargets = Set<URL>()
    private let updates: CodexUpdateController?

    init(profile: URL, codexHome: URL, updates: CodexUpdateController? = nil) {
        self.profile = profile
        self.updates = updates
        usage = SessionUsage(codexHome)
        encoder.outputFormatting = .sortedKeys
        let config = URLSessionConfiguration.ephemeral
        config.connectionProxyDictionary = [:]
        config.timeoutIntervalForRequest = 3
        config.timeoutIntervalForResource = 20
        session = URLSession(configuration: config)
    }

    func rendererConnections() async -> [RendererConnection] {
        ((try? await targets()) ?? []).map { RendererConnection($0, session: session) }
    }

    func purgeSettings() async throws {
        for target in try await targets() {
            let connection = RendererConnection(target, session: session)
            defer { connection.close() }
            if try await connection.evaluate(LauncherDeployment.purgeRendererSettings, awaitPromise: true) as? Bool == true { return }
        }
        throw LauncherDeployment.purgeUnavailable()
    }

    func canPurgeSettings() async -> Bool { (try? await targets().isEmpty) == false }

    func sync(remove: Bool = false, inspectLayout: Bool = false, newTargetsOnly: Bool = false) async throws -> [[String: Any]] {
        let endpoints: [URL]
        do {
            endpoints = try await targets()
        } catch let error as URLError where remove && error.code == .cannotConnectToHost {
            return []
        }
        var statuses: [[String: Any]] = []
        var firstError: Error?
        mountedTargets.formIntersection(endpoints)
        for target in endpoints where !newTargetsOnly || !mountedTargets.contains(target) {
            do {
                if let status = try await syncTarget(target, remove: remove, inspectLayout: inspectLayout) {
                    statuses.append(status)
                    if status["mounted"] as? Bool == true { mountedTargets.insert(target) }
                    else { mountedTargets.remove(target) }
                }
            } catch {
                mountedTargets.remove(target)
                if firstError == nil { firstError = error }
            }
        }
        if let firstError, remove || statuses.isEmpty { throw firstError }
        return statuses
    }

    private func syncTarget(_ target: URL, remove: Bool, inspectLayout: Bool) async throws -> [String: Any]? {
        let connection = RendererConnection(target, session: session)
        defer { connection.close() }
        if remove {
            _ = try await connection.evaluate("""
                window.__codexPrism?.remove();
                window.__codexPrismPaint?.remove();
                delete window.__codexPrismUpdate;
                delete window.__codexPrismSettings;
                """)
            return nil
        }
        let bundle = try rendererPayload()
        let mountedRevision = try await connection.evaluate("window.__codexPrism ? window.__codexPrismRevision : null") as? String
        if mountedRevision != bundle.revision {
            let isCodex = try await connection.evaluate("""
                Boolean(document.querySelector('[data-codex-composer-root], [data-app-shell-page-sidebar]'))
                """) as? Bool
            guard isCodex == true else { return nil }
            _ = try await connection.evaluate("""
                \(bundle.source)
                ;if (window.__codexPrism) window.__codexPrismRevision = '\(bundle.revision)';
                """)
        }

        if try await connection.evaluate("window.__codexPrism.wantsMascots()") as? Bool == true {
            _ = try await connection.evaluate("""
                if (window.__codexPrism.wantsMascots()) {
                \(bundle.mascots)
                ;window.__codexPrism.mountMascots();
                }
                """)
        }
        if let updates {
            let commands = try await connection.evaluate("window.__codexPrismUpdate?.takeCommands() ?? []") as? [String] ?? []
            let status = await updates.accept(Array(commands.prefix(16)))
            let json = String(decoding: try encoder.encode(status), as: UTF8.self)
            _ = try await connection.evaluate("window.__codexPrismUpdate?.show(\(json))")
        }
        try await syncUsage(connection, inspectLayout: inspectLayout)
        return try await connection.evaluate("window.__codexPrism.status(\(inspectLayout))") as? [String: Any]
    }

    private func rendererPayload() throws -> (source: String, startup: String, mascots: String, revision: String) {
        if let payload { return payload }
        guard let resources = Bundle.main.resourceURL else { throw payloadError }
        var modules = try rendererModules.map { name in
            let file = resources.appendingPathComponent(name)
            return try String(contentsOf: file, encoding: .utf8)
        }
        let cssFile = resources.appendingPathComponent("codex-style.css")
        let css = try String(contentsOf: cssFile, encoding: .utf8)
        let encodedCSS = try encoder.encode(css)
        let style = String(decoding: encodedCSS, as: UTF8.self)
        let adapter = modules.removeLast().components(separatedBy: "\n// Full renderer adapter.")
        guard adapter.count == 2 else { throw payloadError }
        let settings = try String(contentsOf: resources.appendingPathComponent("codex-settings.cjs"), encoding: .utf8)
        let paint = settings + "\n;\nwindow.__codexPrismStyle = " + style + ";\n" + adapter[0]
        let startup = """
            if (window === window.top && location.protocol === 'app:' && location.hostname === '-') {
                \(paint)
            }
            """
        let swap = try String(contentsOf: resources.appendingPathComponent("codex-wallpaper-swap.cjs"), encoding: .utf8)
        let handoff = "window.__codexPrismWallpaperSwap.capture(); window.__codexPrism?.remove();"
        let bundle = ([swap, handoff, paint] + modules + [adapter[1]]).joined(separator: "\n;\n")
        let mascots = try ["mascot-hop-transition.js", "dual-mascot-rig.js"].map { name in
            try String(contentsOf: resources.appendingPathComponent(name), encoding: .utf8)
        }.joined(separator: "\n;\n")
        let revision = SHA256.hash(data: Data((bundle + "\n;" + mascots).utf8)).map { String(format: "%02x", $0) }.joined()
        let result = (source: bundle, startup: startup, mascots: mascots, revision: revision)
        payload = result
        return result
    }

    private func syncUsage(_ connection: RendererConnection, inspectLayout: Bool) async throws {
        let selectionQuery = inspectLayout ? "window.__codexPrism.refresh()" : "window.__codexPrism.currentConversation()"
        let selection = try await connection.evaluate(selectionQuery) as? String
        if let selection, let id = UUID(uuidString: selection) {
            let current = try usage.read(id)
            let json = try encoder.encode(current)
            let value = String(decoding: json, as: UTF8.self)
            _ = try await connection.evaluate("window.__codexPrism.update('\(id.uuidString.lowercased())', \(value))")
            return
        }

        let request = try await connection.evaluate("({ ids: window.__codexPrism.homeSessionIds(), refresh: window.__codexPrism.homeRefreshId() })")
        guard let fields = request as? [String: Any], let selected = fields["ids"] as? [String] else { return }
        let refresh = fields["refresh"] as? Int ?? 0
        if refresh != 0 { usage.invalidateHomeCache() }
        let ids = usage.homeSessionIDs(selected.compactMap(UUID.init(uuidString:)))
        let records = await usage.overview(ids)
        let recentLimits = usage.recentLimits(ids)
        let json = try encoder.encode(HomeSnapshot(records: records, limits: recentLimits))
        let value = String(decoding: json, as: UTF8.self)
        _ = try await connection.evaluate("window.__codexPrism.updateHome(\(value), \(refresh))")
    }

    private func targets() async throws -> [URL] {
        let marker = profile.appendingPathComponent("DevToolsActivePort")
        guard let text = try? String(contentsOf: marker, encoding: .utf8),
              let first = text.split(separator: "\n").first,
              let port = UInt16(first), port != 0,
              let endpoint = URL(string: "http://\(localhost):\(port)/json/list") else { return [] }

        let (data, response) = try await session.data(from: endpoint)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { return [] }
        let targets = try JSONDecoder().decode([Target].self, from: data)
        return targets.compactMap { target in
            guard target.type == "page", URL(string: target.url)?.scheme == "app",
                  let url = target.webSocketDebuggerUrl, url.scheme == "ws",
                  url.host == localhost, url.port == Int(port),
                  url.path.hasPrefix("/devtools/page/") else { return nil }
            return url
        }
    }

    func observeNewPages(_ wakeups: AsyncStream<Void>.Continuation) async {
        let prefix = "/devtools/browser/"
        guard let startup = try? rendererPayload().startup else { return }
        while !Task.isCancelled {
            let marker = profile.appendingPathComponent("DevToolsActivePort")
            if let text = try? String(contentsOf: marker, encoding: .utf8) {
                let lines = text.split(separator: "\n")
                if lines.count >= 2, let port = UInt16(lines[0]), port != 0,
                   lines[1].hasPrefix(prefix), UUID(uuidString: String(lines[1].dropFirst(prefix.count))) != nil,
                   let endpoint = URL(string: "ws://\(localhost):\(port)\(lines[1])") {
                    let socket = session.webSocketTask(with: endpoint)
                    socket.resume()
                    defer { socket.cancel(with: .goingAway, reason: nil) }
                    try? await withTaskCancellationHandler {
                        try await socket.send(.string(#"{"id":1,"method":"Target.setDiscoverTargets","params":{"discover":true}}"#))
                        try await socket.send(.string(#"{"id":2,"method":"Target.setAutoAttach","params":{"autoAttach":true,"waitForDebuggerOnStart":true,"flatten":true,"filter":[{"type":"page"},{"exclude":true}]}}"#))
                        var requestId = 2
                        func sendPageCommand(_ method: String, to id: String, params: [String: Any] = [:]) async throws {
                            requestId += 1
                            let request: [String: Any] = [
                                "id": requestId, "sessionId": id, "method": method, "params": params,
                            ]
                            let bytes = try JSONSerialization.data(withJSONObject: request)
                            try await socket.send(.string(String(decoding: bytes, as: UTF8.self)))
                        }
                        while !Task.isCancelled {
                            let data: Data
                            switch try await socket.receive() {
                            case .data(let bytes): data = bytes
                            case .string(let text): data = Data(text.utf8)
                            @unknown default: continue
                            }
                            guard let event = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { continue }
                            if event["id"] as? Int == 1, event["error"] != nil { break }
                            if event["method"] as? String == "Target.attachedToTarget",
                               let params = event["params"] as? [String: Any],
                               let id = params["sessionId"] as? String,
                               let info = params["targetInfo"] as? [String: Any] {
                                let url = info["url"] as? String ?? ""
                                let waiting = params["waitingForDebugger"] as? Bool == true
                                if info["type"] as? String == "page",
                                   url.isEmpty || url == "about:blank" || url.hasPrefix("app://-/") {
                                    try await sendPageCommand("Page.enable", to: id)
                                    try await sendPageCommand("Page.addScriptToEvaluateOnNewDocument", to: id,
                                                              params: ["source": startup, "runImmediately": waiting])
                                }
                                if waiting {
                                    // Commands on the same session are dispatched in order.
                                    // Resume even when the target cannot use the palette.
                                    try await sendPageCommand("Runtime.runIfWaitingForDebugger", to: id)
                                }
                                continue
                            }
                            guard let method = event["method"] as? String,
                                  ["Target.targetCreated", "Target.targetInfoChanged"].contains(method),
                                  let params = event["params"] as? [String: Any],
                                  let info = params["targetInfo"] as? [String: Any],
                                  info["type"] as? String == "page",
                                  let address = info["url"] as? String, address.hasPrefix("app:") else { continue }
                            wakeups.yield()
                        }
                    } onCancel: {
                        socket.cancel(with: .goingAway, reason: nil)
                    }
                }
            }
            try? await Task.sleep(for: .milliseconds(1000))
        }
    }
}

func launchctl(_ arguments: [String]) throws {
    let process = Process()
    process.executableURL = URL(fileURLWithPath: "/bin/launchctl")
    process.arguments = arguments
    process.standardOutput = FileHandle.nullDevice
    process.standardError = FileHandle.nullDevice
    try process.run()
    process.waitUntilExit()
    guard process.terminationStatus == 0 else {
        throw NSError(domain: service, code: Int(process.terminationStatus), userInfo: [
            NSLocalizedDescriptionKey: "macOS could not update the Prism background service."
        ])
    }
}

func install(_ installation: Installation, executable: URL) throws {
    try installation.prepareWatcherEntry(for: executable)
    let launchAgent = installation.propertyList
    let manager = FileManager.default
    let parent = launchAgent.deletingLastPathComponent()
    try manager.createDirectory(at: parent, withIntermediateDirectories: true)
    if installation.hasStableRegistration(for: executable) {
        if installation.hasRunningRegistration(for: executable) { try installation.restartWatcher() }
        else { try launchctl(["bootstrap", launchDomain, launchAgent.path]) }
        return
    }
    let previous = try? Data(contentsOf: launchAgent)
    let job: [String: Any] = [
        "Label": installation.label,
        "ProgramArguments": installation.watcherArguments(for: executable),
        "RunAtLoad": true,
        "KeepAlive": true,
    ]
    let data = try PropertyListSerialization.data(fromPropertyList: job, format: .xml, options: 0)
    try data.write(to: launchAgent, options: .atomic)
    try? launchctl(["bootout", launchDomain + "/" + installation.label])
    do {
        try launchctl(["bootstrap", launchDomain, launchAgent.path])
    } catch {
        if let previous {
            try previous.write(to: launchAgent, options: .atomic)
            try? launchctl(["bootstrap", launchDomain, launchAgent.path])
        } else {
            try manager.removeItem(at: launchAgent)
        }
        throw error
    }
}

func maintenanceRendererConnections(_ installation: Installation) async -> [RendererConnection] {
    await Watcher(profile: installation.profile, codexHome: installation.codexHome).rendererConnections()
}

func installLauncher(_ installation: Installation, in directory: URL) throws {
    try LauncherDeployment.withInstallationLock(at: installation.lock) {
        try LauncherDeployment.install(from: Bundle.main.bundleURL, in: directory) { executable in
            try install(installation, executable: executable)
        }
    }
}

func uninstall(_ installation: Installation, purgeSettings: Bool) async throws {
    try await LauncherDeployment.withInstallationLock(at: installation.lock) {
        let launchAgent = installation.propertyList
        let manager = FileManager.default
        let job = launchDomain + "/" + installation.label
        let watcher = Watcher(profile: installation.profile, codexHome: installation.codexHome)
        if purgeSettings, !(await watcher.canPurgeSettings()) { throw LauncherDeployment.purgeUnavailable() }
        let wasRunning = (try? launchctl(["print", job])) != nil
        if wasRunning { try launchctl(["bootout", job]) }
        do {
            _ = try await watcher.sync(remove: true)
            if purgeSettings { try await watcher.purgeSettings() }
        } catch {
            if wasRunning { try launchctl(["bootstrap", launchDomain, launchAgent.path]) }
            throw error
        }
        if manager.fileExists(atPath: launchAgent.path) { try manager.removeItem(at: launchAgent) }
        try installation.removeUpdateData()
        try installation.removeWatcherEntry()
        try LauncherDeployment.removeLaunchers(in: installation.launcherDirectories)
    }
}

@MainActor
func launchCodex() async throws -> Bool {
    if let running = NSRunningApplication.runningApplications(withBundleIdentifier: hostID).first {
        running.activate()
        return false
    }
    guard let host = NSWorkspace.shared.urlForApplication(withBundleIdentifier: hostID) else {
        throw NSError(domain: service, code: 3, userInfo: [
            NSLocalizedDescriptionKey: "Install the Codex desktop app first."
        ])
    }
    try await startCodex(host: host, installation: .standard)
    return true
}

@main
private struct CodexPrism {
    @MainActor
    static func main() {
        if CommandLine.arguments.count == 1 {
            let app = NSApplication.shared
            Task { @MainActor in
                await CodexMaintenance.run()
                app.terminate(nil)
            }
            app.run()
        } else {
            Task { @MainActor in
                await runCommand()
                exit(0)
            }
            if CommandLine.arguments.dropFirst().first == "--watch" { runCodexWatcherLoop() }
            dispatchMain()
        }
    }

    @MainActor
    private static func runCommand() async {
        do {
            let arguments = Array(CommandLine.arguments.dropFirst())
            let profile = arguments.count == 3 ? URL(fileURLWithPath: arguments[1]) : defaultProfile
            let codexHome = arguments.count == 3 ? URL(fileURLWithPath: arguments[2]) : defaultCodexHome
            switch arguments.first {
            case "--watch":
                let installation = Installation.owned(profile: profile, codexHome: codexHome)
                let launchRecovery = installation.map { CodexLaunchRecovery(installation: $0) }
                if let installation { await scheduleWatcherMigration(installation) }
                let updates = installation.flatMap { try? updateController(for: $0) }
                let watcher = Watcher(profile: profile, codexHome: codexHome, updates: updates)
                let (wakeups, wake) = AsyncStream<Void>.makeStream(bufferingPolicy: .bufferingNewest(1))
                let launches = Task { await launchRecovery?.observeLaunches() }
                let discovery = Task { await watcher.observeNewPages(wake) }
                let polling = Task {
                    while !Task.isCancelled {
                        wake.yield()
                        try? await Task.sleep(for: .milliseconds(300))
                    }
                }
                defer { launches.cancel(); discovery.cancel(); polling.cancel(); wake.finish() }
                let clock = ContinuousClock()
                var nextRefresh = clock.now
                for await _ in wakeups {
                    let refreshExisting = clock.now >= nextRefresh
                    if refreshExisting { launchRecovery?.check() }
                    do {
                        let statuses = try await watcher.sync(newTargetsOnly: !refreshExisting)
                        if statuses.contains(where: { $0["mounted"] as? Bool == true }) {
                            launchRecovery?.confirmRenderer()
                        }
                    } catch let error as NSError {
                        if error.domain == service { fputs("Prism renderer unavailable.\n", stderr) }
                    }
                    if refreshExisting {
                        updates?.tick(canApply: launchRecovery?.isRecovering != true)
                        nextRefresh = clock.now.advanced(by: .milliseconds(1200))
                    }
                }
            case "--apply-staged":
                let installation = Installation.owned(profile: profile, codexHome: codexHome)
                guard let installation else { throw CodexUpdateManifest.failure("invalid-installation") }
                try applyStagedUpdate(installation)
            case "--migrate-watcher":
                guard let installation = Installation.owned(profile: profile, codexHome: codexHome) else {
                    throw CodexUpdateManifest.failure("invalid-installation")
                }
                try await migrateWatcher(installation)
            case "--inspect", "--remove":
                let watcher = Watcher(profile: profile, codexHome: codexHome)
                let output = try await watcher.sync(remove: arguments.first == "--remove", inspectLayout: true)
                let data = try JSONSerialization.data(withJSONObject: output, options: .sortedKeys)
                print(String(decoding: data, as: UTF8.self))
            case "--install-isolated", "--uninstall-isolated", "--purge-isolated":
                guard let fixture = Installation.isolated(profile: profile, codexHome: codexHome) else {
                    throw NSError(domain: service, code: 4, userInfo: [
                        NSLocalizedDescriptionKey: "The command requires a dedicated temporary Codex test profile."
                    ])
                }
                if arguments.first == "--install-isolated" {
                    try installLauncher(fixture, in: fixture.launcherDirectories[0])
                } else { try await uninstall(fixture, purgeSettings: arguments.first == "--purge-isolated") }
            default:
                throw NSError(domain: service, code: 4, userInfo: [
                    NSLocalizedDescriptionKey: "Unknown Prism command."
                ])
            }
        } catch {
            fputs(error.localizedDescription + "\n", stderr)
            exit(1)
        }
    }

}
