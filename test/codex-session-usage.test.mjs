import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import test from 'node:test';

test('Codex follows rollout continuations and resolves usage at the fork point', {
  skip: process.platform !== 'darwin',
}, t => {
  const home = mkdtempSync(path.join(tmpdir(), 'prism-session-usage-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const sessions = path.join(home, 'sessions');
  const archived = path.join(home, 'archived_sessions');
  mkdirSync(sessions);
  mkdirSync(archived);
  const [parent, fork, nested, oldName, empty, old, long] = Array.from({ length: 7 }, () => randomUUID());
  const resumed = randomUUID();
  const originalFile = path.join(sessions, 'rollout-' + resumed + '.jsonl');
  const continuationFile = path.join(sessions, 'rollout-' + resumed + '_' + randomUUID() + '.jsonl');
  const parentFile = path.join(archived, 'rollout-' + parent + '.jsonl');
  const forkFile = path.join(sessions, 'rollout-' + oldName + '.jsonl');
  const staleOldPath = path.join(sessions, 'rollout-' + old + '.jsonl');
  const longFile = path.join(sessions, 'rollout-' + long + '.jsonl');
  const header = (id, from, cutoff) => ({
    type: 'session_meta', ordinal: 0,
    payload: { id, forked_from_id: from, forked_from_ordinal_exclusive: cutoff },
  });
  const model = { type: 'turn_context', ordinal: 1, payload: { model: 'parent-model' } };
  const usage = (ordinal, total) => ({
    type: 'event_msg', ordinal, payload: {
      type: 'token_count', info: {
        model_context_window: 1000,
        last_token_usage: { total_tokens: total, input_tokens: 100, cached_input_tokens: 50 },
      },
      rate_limits: { primary: { used_percent: 50 } },
    },
  });
  const jsonl = (...rows) => rows.map(row => JSON.stringify(row) + '\n').join('');
  writeFileSync(parentFile, jsonl(header(parent), model, usage(2, 200), usage(4, 400), usage(6, 600)));
  writeFileSync(forkFile, jsonl(header(fork, parent, 4)));
  const padding = { type: 'response_item', payload: { output: 'a'.repeat(1_100_000) } };
  const oldHistory = jsonl(header(old), model, usage(2, 480), padding, { type: 'event_msg', payload: { type: 'task_complete' } });
  const canCompress = typeof zlib.zstdCompressSync === 'function';
  if (canCompress) writeFileSync(staleOldPath + '.zst', zlib.zstdCompressSync(oldHistory));
  writeFileSync(longFile, oldHistory);
  writeFileSync(path.join(sessions, 'rollout-' + nested + '.jsonl'), jsonl(header(nested, fork, 5)));
  writeFileSync(path.join(sessions, 'rollout-' + empty + '.jsonl'), jsonl(header(empty, parent, 2)));
  writeFileSync(originalFile, jsonl(header(resumed), model, usage(2, 390)));
  writeFileSync(continuationFile, jsonl(header(resumed), model, usage(3, 950)));
  execFileSync('/usr/bin/sqlite3', [path.join(home, 'state_5.sqlite'), `
    CREATE TABLE threads (id TEXT PRIMARY KEY, rollout_path TEXT);
    INSERT INTO threads VALUES ('${parent}', '${parentFile}'), ('${fork}', '${forkFile}'), ('${old}', '${staleOldPath}'), ('${resumed}', '${originalFile}');
  `]);

  const source = path.join(home, 'Probe.swift');
  const binary = path.join(home, 'probe');
  writeFileSync(source, `
import Foundation

@main
struct Probe {
    static func main() async throws {
        let home = URL(fileURLWithPath: CommandLine.arguments[1])
        let reader = SessionUsage(home)
        let parent = try await reader.read(UUID(uuidString: "${parent}")!)
        let child = try await reader.read(UUID(uuidString: "${fork}")!)
        let nested = try await reader.read(UUID(uuidString: "${nested}")!)
        let empty = try await reader.read(UUID(uuidString: "${empty}")!)
        let long = try await reader.read(UUID(uuidString: "${long}")!)
        precondition(long?.used == 480 && long?.model == "parent-model" && long?.streaming == false)
        if ${canCompress} {
            let archived = try await reader.read(UUID(uuidString: "${old}")!)
            precondition(archived?.used == 480 && archived?.cachePercent == 50 && archived?.streaming == false)
            let activeURL = home.appendingPathComponent("sessions/rollout-${old}.jsonl")
            try Data(CommandLine.arguments[3].utf8).write(to: activeURL)
            let reopened = try await reader.read(UUID(uuidString: "${old}")!)
            precondition(reopened?.used == 300)
        }
        precondition(parent?.used == 600 && parent?.limits.count == 1)
        precondition(child?.used == 200 && child?.model == "parent-model")
        precondition(child?.cachePercent == 50 && child?.streaming == false && child?.limits.isEmpty == true)
        precondition(nested?.used == 200 && empty == nil)

        let file = try FileHandle(forWritingTo: URL(fileURLWithPath: CommandLine.arguments[2]))
        try file.seekToEnd()
        try file.write(contentsOf: Data(CommandLine.arguments[3].utf8))
        try file.close()
        let local = try await reader.read(UUID(uuidString: "${fork}")!)
        precondition(local?.used == 300 && local?.limits.count == 1)

        let marker = try FileHandle(forWritingTo: URL(fileURLWithPath: CommandLine.arguments[2]))
        try marker.seekToEnd()
        try marker.write(contentsOf: Data(#"{"type":"compacted","ordinal":8,"payload":{}}"#.utf8))
        try marker.write(contentsOf: Data([10]))
        try marker.close()
        let pending = try await reader.read(UUID(uuidString: "${fork}")!)
        precondition(pending == nil, "compaction must not fall back to an old token count")

        let after = try FileHandle(forWritingTo: URL(fileURLWithPath: CommandLine.arguments[2]))
        try after.seekToEnd()
        try after.write(contentsOf: Data(CommandLine.arguments[4].utf8))
        try after.close()
        let compacted = try await reader.read(UUID(uuidString: "${fork}")!)
        precondition(compacted?.used == 50 && compacted?.window == 475)

        let resumedID = UUID(uuidString: "${resumed}")!
        let original = try await reader.read(resumedID)
        precondition(original?.used == 390)
        let updateIndex = Process()
        updateIndex.executableURL = URL(fileURLWithPath: "/usr/bin/sqlite3")
        updateIndex.arguments = [home.appendingPathComponent("state_5.sqlite").path,
                                 "UPDATE threads SET rollout_path = '${continuationFile}' WHERE id = '${resumed}'"]
        try updateIndex.run()
        updateIndex.waitUntilExit()
        precondition(updateIndex.terminationStatus == 0)

        let fresh = try await SessionUsage(home).read(resumedID)
        precondition(fresh?.used == 950, "the index must take precedence over the original filename")
        try await Task.sleep(for: .milliseconds(3100))
        let continued = try await reader.read(resumedID)
        precondition(continued?.used == 950, "an active reader must refresh the path from the index")

        let continuation = try FileHandle(forWritingTo: URL(fileURLWithPath: "${continuationFile}"))
        try continuation.seekToEnd()
        try continuation.write(contentsOf: Data(#"{"type":"compacted","ordinal":8,"payload":{}}"#.utf8))
        try continuation.write(contentsOf: Data([10]))
        let resumedPending = try await reader.read(resumedID)
        precondition(resumedPending == nil)
        try continuation.write(contentsOf: Data(CommandLine.arguments[4].utf8))
        try continuation.close()
        let resumedCompacted = try await reader.read(resumedID)
        precondition(resumedCompacted?.used == 50 && resumedCompacted?.window == 475)

        if let executable = ProcessInfo.processInfo.environment["PRISM_TEST_CODEX_BINARY"] {
            let configHome = home.appendingPathComponent("configuration")
            try FileManager.default.createDirectory(at: configHome, withIntermediateDirectories: false)
            let config = configHome.appendingPathComponent("config.toml")
            let cli = URL(fileURLWithPath: executable)
            let resolver = CodexContextConfiguration(codexHome: configHome, executable: cli)
            try "model_context_window = 500000\\nmodel_auto_compact_token_limit = 450000\\n".write(to: config, atomically: true, encoding: .utf8)
            let explicit = await resolved(resolver)
            precondition(explicit?.model_context_window == 500000 && explicit?.model_auto_compact_token_limit == 450000)
            try "model_context_window = 600000\\nmodel_auto_compact_token_limit = 520000\\n".write(to: config, atomically: true, encoding: .utf8)
            try await Task.sleep(for: .milliseconds(3100))
            let changed = await resolved(resolver)
            precondition(changed?.model_context_window == 600000 && changed?.model_auto_compact_token_limit == 520000)
            try "model_context_window = 600000\\n".write(to: config, atomically: true, encoding: .utf8)
            try await Task.sleep(for: .milliseconds(3100))
            let removedLimit = await resolved(resolver)
            precondition(removedLimit?.model_context_window == 600000 && removedLimit?.model_auto_compact_token_limit == nil)
            try FileManager.default.removeItem(at: config)
            try await Task.sleep(for: .milliseconds(3100))
            let reset = await resolved(resolver)
            precondition(reset != nil && reset?.model_context_window == nil && reset?.model_auto_compact_token_limit == nil)
        }
        print("fork usage passed")
    }

    static func resolved(_ resolver: CodexContextConfiguration) async -> CodexContextOverrides? {
        for _ in 0..<50 {
            if let result = await resolver.read(directory: nil) { return result }
            try? await Task.sleep(for: .milliseconds(80))
        }
        return nil
    }
}
`);
  const decoder = fileURLToPath(new URL('../vendor/zstd/', import.meta.url));
  const object = path.join(home, 'zstd.o');
  const sources = ['CodexSessionUsage', 'CodexRolloutReader', 'CodexContextConfiguration']
    .map(name => fileURLToPath(new URL('../installer/macos/Codex/' + name + '.swift', import.meta.url)));
  execFileSync('/usr/bin/xcrun', ['clang', '-O2', '-c', path.join(decoder, 'zstddeclib.c'), '-o', object]);
  execFileSync('/usr/bin/xcrun', ['swiftc', '-I', decoder, ...sources, source, object, '-o', binary]);
  const compacted = usage(9, 50);
  compacted.payload.info.model_context_window = 475;
  assert.equal(execFileSync(binary, [home, forkFile, jsonl(usage(7, 300)), jsonl(compacted)], { encoding: 'utf8' }).trim(), 'fork usage passed');
});
