// SPDX-License-Identifier: GPL-3.0-only
// Modified for Prism for Codex by huan646943 on 2026-12-01.
import Foundation
import SQLite3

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
        let cwd: String?
        let item: Item?
    }
    let type: String
    let timestamp: String?
    let ordinal: Int?
    let payload: Payload
}

private struct Limit: Codable {
    let used_percent: Double
    let window_minutes: Int?
    let resets_at: Int?
}

struct Usage: Encodable {
    struct Window: Encodable {
        let usedPercent: Double
        let minutes: Int?
        let resetsAt: Int?
    }
    let fill: Double
    let window: Int
    var streaming: Bool
    let used: Int
    let cachePercent: Double?
    var limits: [Window]
    var model: String? = nil
    var workingDirectory: String? = nil
    var contextOverrides: CodexContextOverrides? = nil

    private enum CodingKeys: String, CodingKey {
        case fill, window, streaming, used, cachePercent, limits, model, contextOverrides
    }
}

struct HomeUsage: Encodable {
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

struct HomeSnapshot: Encodable {
    let records: [HomeUsage]
    let limits: [Usage.Window]
}

final class SessionUsage {
    private struct SessionHeader: Decodable {
        struct Payload: Decodable {
            let cwd: String?
            let forked_from_id: UUID?
            let forked_from_ordinal_exclusive: Int?
        }

        let type: String
        let payload: Payload
    }

    private enum Snapshot {
        case empty, compacted, usage(Usage)
    }

    private let codexHome: URL
    private let sessions: URL
    private var indexedPaths: [UUID: URL] = [:]
    private var nextIndexLookup: [UUID: Date] = [:]
    private var inheritedUsage: (file: URL, usage: Usage)?
    private var files: [UUID: URL] = [:]
    private var readCache: [URL: (size: UInt64, usage: Usage?, retryAt: Date)] = [:]
    private var workingDirectories: [URL: String] = [:]
    private var overviewCache: [URL: (size: Int, usage: HomeUsage)] = [:]
    private let scanLimit: UInt64 = 1_048_576
    private var nextDiscovery = Date.distantPast
    private var nextHomeFallback = Date.distantPast
    private var recentHomeIDs: [UUID] = []
    private let rediscoveryDelay: TimeInterval = 3

    init(_ codexHome: URL) {
        self.codexHome = codexHome
        sessions = codexHome.appendingPathComponent("sessions")
    }

    private func sessionFile(_ id: UUID) -> URL? {
        if let cached = files[id], FileManager.default.fileExists(atPath: cached.path) { return cached }
        files[id] = nil
        discoverSessionFiles()
        return files[id] ?? indexedSessionFile(id)
    }

    private func readableRollout(_ url: URL) -> URL? {
        let plain = url.pathExtension == "zst" ? url.deletingPathExtension() : url
        guard plain.pathExtension == "jsonl" else { return nil }
        for candidate in [plain, plain.appendingPathExtension("zst")] {
            let resolved = candidate.resolvingSymlinksInPath().standardizedFileURL
            guard FileManager.default.fileExists(atPath: resolved.path) else { continue }
            let allowed = ["sessions", "archived_sessions"].contains { directory in
                let root = codexHome.appendingPathComponent(directory).resolvingSymlinksInPath().standardizedFileURL
                return resolved.path.hasPrefix(root.path + "/")
            }
            if allowed { return resolved }
        }
        return nil
    }

    // Codex can retain an old filename in the index after compressing or renaming a rollout.
    private func indexedSessionFile(_ id: UUID) -> URL? {
        let cached = indexedPaths[id].flatMap(readableRollout)
        let now = Date()
        guard now >= (nextIndexLookup[id] ?? .distantPast) else { return cached }
        nextIndexLookup = nextIndexLookup.filter { $0.value > now }
        nextIndexLookup[id] = now.addingTimeInterval(rediscoveryDelay)
        let names = (try? FileManager.default.contentsOfDirectory(atPath: codexHome.path)) ?? []
        let databases = names.compactMap { name -> (String, Int)? in
            guard name.hasPrefix("state_"), name.hasSuffix(".sqlite"),
                  let version = Int(name.dropFirst(6).dropLast(7)) else { return nil }
            return (name, version)
        }
        guard let name = databases.max(by: { $0.1 < $1.1 })?.0 else { return cached }
        let database = codexHome.appendingPathComponent(name)
        var connection: OpaquePointer?
        defer { sqlite3_close(connection) }
        guard sqlite3_open_v2(database.path, &connection, SQLITE_OPEN_READONLY, nil) == SQLITE_OK else { return cached }

        var statement: OpaquePointer?
        defer { sqlite3_finalize(statement) }
        // The interpolated value is a validated UUID.
        let query = "SELECT rollout_path FROM threads WHERE id = '\(id.uuidString.lowercased())'"
        guard sqlite3_prepare_v2(connection, query, -1, &statement, nil) == SQLITE_OK,
              sqlite3_step(statement) == SQLITE_ROW, let path = sqlite3_column_text(statement, 0) else { return cached }

        let url = URL(fileURLWithPath: String(cString: path))
        guard let readable = readableRollout(url) else { return cached }
        indexedPaths[id] = url
        return readable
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

    func read(_ id: UUID) async throws -> Usage? {
        // The original rollout can remain on disk after Codex starts a continuation.
        guard let file = indexedSessionFile(id) ?? sessionFile(id) else { return nil }

        // FileManager returns a fresh size even when the cached rollout URL is reused.
        let attributes = try FileManager.default.attributesOfItem(atPath: file.path)
        guard let size = (attributes[.size] as? NSNumber)?.uint64Value else { return nil }
        if let cached = readCache[file], cached.size == size,
           cached.usage != nil || Date() < cached.retryAt { return cached.usage }

        let own: Snapshot
        if file.pathExtension == "zst" {
            own = (try? await scanHistory(file)) ?? .empty
        } else {
            let reader = try FileHandle(forReadingFrom: file)
            defer { try? reader.close() }
            let offset = size > scanLimit ? size - scanLimit : 0
            try reader.seek(toOffset: offset)
            let data = try reader.read(upToCount: Int(scanLimit)) ?? Data()
            let tail = parse(data)
            if case .empty = tail, offset > 0 {
                own = (try? await scanHistory(file)) ?? .empty
            } else {
                own = tail
            }
        }
        var usage: Usage?
        var retry = Date().addingTimeInterval(rediscoveryDelay)
        switch own {
        case .usage(let value): usage = value
        case .empty: usage = try? await inheritedSnapshot(file)
        case .compacted: retry = .distantFuture
        }
        if usage != nil && usage?.workingDirectory == nil {
            if workingDirectories[file] == nil {
                if workingDirectories.count >= 16 { workingDirectories.removeAll(keepingCapacity: true) }
                workingDirectories[file] = (try? await forkHeader(file))?.cwd ?? ""
            }
            usage?.workingDirectory = workingDirectories[file].flatMap { $0.isEmpty ? nil : $0 }
        }
        if readCache.count >= 16 && readCache[file] == nil { readCache.removeAll(keepingCapacity: true) }
        readCache[file] = (size, usage, retry)
        return usage
    }

    private func forkHeader(_ file: URL) async throws -> SessionHeader.Payload? {
        var header: SessionHeader?
        try await CodexRolloutReader.scan(file) { row in
            header = try? JSONDecoder().decode(SessionHeader.self, from: row)
            return false
        }
        guard header?.type == "session_meta" else { return nil }
        return header?.payload
    }

    private func inheritedSnapshot(_ file: URL) async throws -> Usage? {
        if inheritedUsage?.file == file { return inheritedUsage?.usage }
        let snapshot = try await forkSnapshot(file, before: Int.max, visited: [])
        if let snapshot { inheritedUsage = (file, snapshot) }
        return snapshot
    }

    private func forkSnapshot(_ file: URL, before: Int, visited: Set<URL>) async throws -> Usage? {
        guard !visited.contains(file), let header = try await forkHeader(file),
              let forkOrdinal = header.forked_from_ordinal_exclusive, forkOrdinal > 0,
              let id = header.forked_from_id, let parent = sessionFile(id), parent != file else { return nil }
        let cutoff = min(before, forkOrdinal)
        switch try await scanHistory(parent, before: cutoff) {
        case .usage(var snapshot):
            snapshot.limits = []
            snapshot.workingDirectory = header.cwd
            return snapshot
        case .compacted: return nil
        case .empty: return try await forkSnapshot(parent, before: cutoff, visited: visited.union([file]))
        }
    }

    private func scanHistory(_ file: URL, before cutoff: Int? = nil) async throws -> Snapshot {
        let decoder = JSONDecoder()
        let eventMessage = Data("event_msg".utf8)
        let turnContext = Data("turn_context".utf8)
        let compaction = Data("\"compacted\"".utf8)
        var model: String?
        var directory: String?
        var snapshot: Usage?
        var compacted = false
        var streaming = false
        try await CodexRolloutReader.scan(file) { row in
            guard row.range(of: eventMessage) != nil || row.range(of: turnContext) != nil ||
                  row.range(of: compaction) != nil,
                  let event = try? decoder.decode(RolloutEvent.self, from: row) else { return true }
            if let cutoff {
                guard let ordinal = event.ordinal else { return true }
                if ordinal >= cutoff { return false }
            }
            if event.type == "turn_context" {
                model = event.payload.model
                directory = event.payload.cwd
            }
            if event.type == "compacted" {
                snapshot = nil
                compacted = true
            }
            if event.type == "event_msg" {
                if event.payload.type == "task_started" { streaming = true }
                if ["task_complete", "turn_aborted"].contains(event.payload.type) { streaming = false }
                if var current = tokenUsage(event.payload, streaming: false) {
                    current.model = model
                    current.workingDirectory = directory
                    snapshot = current
                }
            }
            return true
        }
        guard var snapshot else { return compacted ? .compacted : .empty }
        if cutoff == nil { snapshot.streaming = streaming }
        return .usage(snapshot)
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
        readCache.removeAll(keepingCapacity: true)
        overviewCache.removeAll(keepingCapacity: true)
        nextDiscovery = .distantPast
        nextHomeFallback = .distantPast
    }

    func recentLimits(_ ids: [UUID]) async -> [Usage.Window] {
        let dated = ids.compactMap { id -> (UUID, Date)? in
            guard let file = sessionFile(id),
                  let metadata = try? file.resourceValues(forKeys: [.contentModificationDateKey]),
                  let modified = metadata.contentModificationDate else { return nil }
            return (id, modified)
        }
        for (id, _) in dated.sorted(by: { $0.1 > $1.1 }) {
            if let usage = try? await read(id), !usage.limits.isEmpty { return usage.limits }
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

    private func parse(_ data: Data) -> Snapshot {
        var streaming: Bool?
        var selected: Usage?
        let decoder = JSONDecoder()
        let eventMessage = Data("event_msg".utf8)
        let turnContext = Data("turn_context".utf8)
        let compaction = Data("\"compacted\"".utf8)
        // Stop at the relevant tail records without splitting up to 1 MiB into rows first.
        var end = data.endIndex
        while end > data.startIndex {
            let boundary = data[..<end].lastIndex(of: 10)
            let start = boundary.map { data.index(after: $0) } ?? data.startIndex
            let row = data[start..<end]
            end = boundary ?? data.startIndex
            let candidate = selected == nil ? "event_msg" : "turn_context"
            guard row.range(of: selected == nil ? eventMessage : turnContext) != nil ||
                  (selected == nil && row.range(of: compaction) != nil),
                  let event = try? decoder.decode(RolloutEvent.self, from: Data(row)) else { continue }
            if selected == nil && event.type == "compacted" { return .compacted }
            guard event.type == candidate else { continue }

            if selected != nil {
                selected?.model = event.payload.model
                selected?.workingDirectory = event.payload.cwd
                break
            }

            if streaming == nil {
                if event.payload.type == "task_started" { streaming = true }
                if ["task_complete", "turn_aborted"].contains(event.payload.type) { streaming = false }
            }
            selected = tokenUsage(event.payload, streaming: streaming ?? false)
        }
        return selected.map(Snapshot.usage) ?? .empty
    }

    private func tokenUsage(_ payload: RolloutEvent.Payload, streaming: Bool) -> Usage? {
        guard payload.type == "token_count", let info = payload.info,
              let capacity = info.model_context_window, capacity > 0,
              let tokens = info.last_token_usage else { return nil }
        let fraction = min(1, max(0, Double(tokens.total_tokens) / Double(capacity)))
        var cachePercent: Double?
        if let input = tokens.input_tokens, input > 0, let cached = tokens.cached_input_tokens {
            cachePercent = min(100, max(0, 100 * Double(cached) / Double(input)))
        }
        let limits = payload.rate_limits
        let windows = [limits?.primary, limits?.secondary].compactMap { $0 }.map {
            Usage.Window(usedPercent: $0.used_percent, minutes: $0.window_minutes, resetsAt: $0.resets_at)
        }
        return Usage(fill: fraction, window: capacity, streaming: streaming,
                         used: tokens.total_tokens, cachePercent: cachePercent, limits: windows)
    }
}
