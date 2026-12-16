// SPDX-License-Identifier: GPL-3.0-only
import Darwin
import Foundation

struct CodexContextOverrides: Codable, Equatable {
    let model_context_window: Int?
    let model_auto_compact_token_limit: Int?
}

actor CodexContextConfiguration {
    private struct Entry {
        var checked = Date.distantPast
        var updated = Date.distantPast
        var signature: [String] = []
        var overrides: CodexContextOverrides?
        var loading = false
    }

    private let codexHome: URL
    private let executable: URL?
    private var entries: [String: Entry] = [:]

    init(codexHome: URL, executable: URL?) {
        self.codexHome = codexHome
        self.executable = executable
    }

    func read(directory: String?) -> CodexContextOverrides? {
        guard let executable else { return nil }
        let key = directory ?? ""
        var entry = entries[key] ?? Entry()
        let now = Date()
        guard !entry.loading, now.timeIntervalSince(entry.checked) >= 3 else { return entry.overrides }
        entry.checked = now
        let signature = configSignature(directory: directory)
        let changed = entry.signature != signature
        let refreshInterval: TimeInterval = entry.overrides == nil ? 10 : 60
        let reload = changed || now.timeIntervalSince(entry.updated) >= refreshInterval
        if changed { entry.overrides = nil }
        if entries.count >= 16 && entries[key] == nil { entries = entries.filter { $0.value.loading } }
        entry.loading = reload
        entries[key] = entry
        if reload {
            let codexHome = codexHome
            Task {
                let result = await Task.detached(priority: .utility) {
                    Self.query(executable: executable, codexHome: codexHome, directory: directory)
                }.value
                self.entries[key] = Entry(checked: Date(), updated: Date(), signature: signature, overrides: result)
            }
        }
        return entry.overrides
    }

    private func configSignature(directory: String?) -> [String] {
        let files = FileManager.default
        let profiles = (try? files.contentsOfDirectory(atPath: codexHome.path)) ?? []
        var candidates = profiles.filter { $0.hasSuffix(".config.toml") }.sorted()
            .map { codexHome.appendingPathComponent($0) }
        candidates.append(codexHome.appendingPathComponent("config.toml"))
        candidates.append(URL(fileURLWithPath: "/etc/codex/config.toml"))
        if let directory, directory.hasPrefix("/") {
            var location = URL(fileURLWithPath: directory).standardizedFileURL
            while location.path != "/" {
                candidates.append(location.appendingPathComponent(".codex/config.toml"))
                location.deleteLastPathComponent()
            }
        }
        return candidates.map { file in
            let attrs = try? files.attributesOfItem(atPath: file.path)
            let modified = (attrs?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0
            let inode = (attrs?[.systemFileNumber] as? NSNumber)?.uint64Value ?? 0
            let size = (attrs?[.size] as? NSNumber)?.uint64Value ?? 0
            return "\(file.path)|\(modified)|\(inode)|\(size)"
        }
    }

    private struct Reply: Decodable {
        struct Result: Decodable { let config: CodexContextOverrides? }
        let id: Int?
        let result: Result?
    }

    nonisolated static func query(executable: URL, codexHome: URL, directory: String?) -> CodexContextOverrides? {
        let input = Pipe()
        let output = Pipe()
        let process = Process()
        process.executableURL = executable
        if FileManager.default.fileExists(atPath: codexHome.path) { process.currentDirectoryURL = codexHome }
        process.arguments = ["app-server", "--listen", "stdio://"]
        process.environment = ProcessInfo.processInfo.environment.merging(["CODEX_HOME": codexHome.path]) { _, own in own }
        process.standardInput = input
        process.standardOutput = output
        process.standardError = FileHandle.nullDevice
        _ = fcntl(input.fileHandleForWriting.fileDescriptor, F_SETNOSIGPIPE, 1)
        do { try process.run() } catch { return nil }
        defer {
            try? input.fileHandleForWriting.close()
            if process.isRunning { process.terminate() }
        }

        let hello: [String: Any] = [
            "id": 0, "method": "initialize",
            "params": ["clientInfo": ["name": "prism-for-codex", "version": "1"]]
        ]
        var params: [String: Any] = ["includeLayers": false]
        if let directory, directory.hasPrefix("/"), FileManager.default.fileExists(atPath: directory) {
            params["cwd"] = directory
        }
        let request: [String: Any] = ["id": 1, "method": "config/read", "params": params]
        let ready: [String: Any] = ["method": "initialized"]
        func send(_ message: [String: Any]) throws {
            var data = try JSONSerialization.data(withJSONObject: message)
            data.append(10)
            try input.fileHandleForWriting.write(contentsOf: data)
        }

        let deadline = Date().addingTimeInterval(4)
        let file = output.fileHandleForReading
        var pending = Data()
        var buffer = [UInt8](repeating: 0, count: 65536)
        let decoder = JSONDecoder()
        do {
            try send(hello)
            while pending.count < 2_000_000 {
                let interval = deadline.timeIntervalSinceNow
                guard interval > 0 else { return nil }
                var descriptor = pollfd(fd: file.fileDescriptor, events: Int16(POLLIN), revents: 0)
                guard Darwin.poll(&descriptor, 1, Int32(interval * 1000)) > 0 else { return nil }
                let count = buffer.withUnsafeMutableBytes { Darwin.read(file.fileDescriptor, $0.baseAddress, $0.count) }
                guard count > 0 else { return nil }
                pending.append(contentsOf: buffer.prefix(count))
                while let newline = pending.firstIndex(of: 10) {
                    let reply = try? decoder.decode(Reply.self, from: pending[..<newline])
                    pending.removeSubrange(...newline)
                    if reply?.id == 0 {
                        try send(ready)
                        try send(request)
                    }
                    if reply?.id == 1 { return reply?.result?.config }
                }
            }
        } catch {
            return nil
        }
        return nil
    }
}
