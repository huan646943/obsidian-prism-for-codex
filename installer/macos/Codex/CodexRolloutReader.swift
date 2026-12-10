// SPDX-License-Identifier: GPL-3.0-only
import Foundation
import PrismZstd

/// Streams plain and compressed rollouts while retaining at most one telemetry record.
enum CodexRolloutReader {
    private static let blockSize = 64 * 1024
    private static let maxRecordSize = 1024 * 1024

    static func scan(_ file: URL, visit: (Data) -> Bool) async throws {
        let reader = try FileHandle(forReadingFrom: file)
        defer { try? reader.close() }
        let compressed = file.pathExtension == "zst"
        let decoder = compressed ? try ZstdReader(reader) : nil
        var row = Data()
        var oversized = false
        var blocks = 0
        while let block = try decoder.map({ try $0.next() }) ?? reader.read(upToCount: blockSize),
              !block.isEmpty {
            var offset = block.startIndex
            while offset < block.endIndex {
                let newline = block[offset...].firstIndex(of: 10)
                let end = newline ?? block.endIndex
                if !oversized {
                    oversized = row.count + end - offset > maxRecordSize
                    if !oversized { row.append(contentsOf: block[offset..<end]) }
                }
                guard let newline else { break }
                if !oversized && !visit(row) { return }
                row.removeAll(keepingCapacity: true)
                oversized = false
                offset = newline + 1
            }
            blocks += 1
            if blocks.isMultiple(of: 16) { await Task.yield() }
        }
        if !oversized && !row.isEmpty { _ = visit(row) }
    }

    private final class ZstdReader {
        private let file: FileHandle
        private let stream: OpaquePointer
        private var input = Data()
        private var position = 0
        private var remaining = 0

        init(_ file: FileHandle) throws {
            guard let stream = ZSTD_createDStream() else { throw CocoaError(.fileReadUnknown) }
            self.file = file
            self.stream = stream
        }

        deinit { ZSTD_freeDStream(stream) }

        func next() throws -> Data? {
            while true {
                if position == input.count {
                    input = try file.read(upToCount: blockSize) ?? Data()
                    position = 0
                    if input.isEmpty && remaining == 0 { return nil }
                }
                var output = Data(count: blockSize)
                let written = input.withUnsafeBytes { source in
                    output.withUnsafeMutableBytes { destination in
                        var incoming = ZSTD_inBuffer(src: source.baseAddress, size: source.count, pos: position)
                        var outgoing = ZSTD_outBuffer(dst: destination.baseAddress, size: destination.count, pos: 0)
                        remaining = ZSTD_decompressStream(stream, &outgoing, &incoming)
                        position = incoming.pos
                        return outgoing.pos
                    }
                }
                guard ZSTD_isError(remaining) == 0 else { throw CocoaError(.fileReadCorruptFile) }
                if written > 0 {
                    output.count = written
                    return output
                }
                if input.isEmpty {
                    if remaining != 0 { throw CocoaError(.fileReadCorruptFile) }
                    return nil
                }
            }
        }
    }
}
