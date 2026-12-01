// SPDX-License-Identifier: GPL-3.0-only
// Added for obsidian-prism-for-codex on 2026-12-01.
import Foundation
import Security
import Darwin

enum LauncherDeployment {
    private static let bundleID = "org.prism-for-codex.installer"
    private static let appName = "Prism for Codex.app"
    private static let fileManager = FileManager.default

    static func withInstallationLock(at url: URL, perform: () throws -> Void) throws {
        try fileManager.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        let descriptor = open(url.path, O_CREAT | O_RDWR | O_CLOEXEC | O_NOFOLLOW, 0o600)
        guard descriptor >= 0 else { throw failure("The Prism installation lock could not be opened.") }
        defer { close(descriptor) }
        guard flock(descriptor, LOCK_EX | LOCK_NB) == 0 else { throw failure("Another Prism installation is in progress.") }
        try perform()
    }

    static func applicationsDirectory(for source: URL) -> URL {
        let system = URL(fileURLWithPath: "/Applications", isDirectory: true)
        let user = fileManager.homeDirectoryForCurrentUser.appendingPathComponent("Applications", isDirectory: true)
        let installedPath = source.deletingLastPathComponent().resolvingSymlinksInPath().path
        if let current = [system, user].first(where: { $0.resolvingSymlinksInPath().path == installedPath }) {
            return current
        }
        let writable = [system, user].filter { fileManager.isWritableFile(atPath: $0.path) }
        return writable.first(where: { fileManager.fileExists(atPath: $0.appendingPathComponent(appName).path) })
            ?? writable.first ?? user
    }

    static func install(from source: URL, in directory: URL, register: (URL) throws -> Void) throws {
        let directory = directory.resolvingSymlinksInPath()
        let destination = directory.appendingPathComponent(appName, isDirectory: true)
        let sourceExecutable = try verifiedExecutable(in: source)
        if source.resolvingSymlinksInPath().path == destination.path {
            try register(sourceExecutable)
            return
        }

        try fileManager.createDirectory(at: directory, withIntermediateDirectories: true)
        let staging = directory.appendingPathComponent(".prism-codex-\(UUID().uuidString)", isDirectory: true)
        try fileManager.createDirectory(at: staging, withIntermediateDirectories: false)
        let copy = staging.appendingPathComponent(appName, isDirectory: true)
        let backup = staging.appendingPathComponent("Previous.app", isDirectory: true)
        var keepBackup = false
        defer { if !keepBackup { try? fileManager.removeItem(at: staging) } }

        try fileManager.copyItem(at: source, to: copy)
        let copiedExecutable = try verifiedExecutable(in: copy)
        if fileManager.fileExists(atPath: destination.path) || (try? destination.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink) == true {
            guard (try? destination.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink) == false,
                  Bundle(url: destination)?.bundleIdentifier == bundleID else {
                throw failure("Another app or a symbolic link already uses \(destination.path).")
            }
            try fileManager.moveItem(at: destination, to: backup)
            keepBackup = true
        }

        var placed = false
        do {
            try fileManager.moveItem(at: copy, to: destination)
            placed = true
            let executable = destination.appendingPathComponent("Contents/MacOS/\(copiedExecutable.lastPathComponent)")
            try register(executable)
            keepBackup = false
        } catch {
            do {
                if placed { try fileManager.moveItem(at: destination, to: copy) }
                if keepBackup { try fileManager.moveItem(at: backup, to: destination) }
                keepBackup = false
            } catch {
                throw failure("Installation rollback failed. The recovery files are in \(staging.path).")
            }
            throw error
        }
    }

    private static func verifiedExecutable(in url: URL) throws -> URL {
        guard let bundle = Bundle(url: url), bundle.bundleIdentifier == bundleID,
              let executable = bundle.executableURL else {
            throw failure("Prism launcher bundle is incomplete.")
        }
        var code: SecStaticCode?
        let flags = SecCSFlags(rawValue: kSecCSStrictValidate | kSecCSCheckAllArchitectures)
        guard SecStaticCodeCreateWithPath(url as CFURL, [], &code) == errSecSuccess, let code,
              SecStaticCodeCheckValidity(code, flags, nil) == errSecSuccess else {
            throw failure("Prism launcher signature could not be verified.")
        }
        return executable
    }

    private static func failure(_ message: String) -> NSError {
        NSError(domain: bundleID, code: 1, userInfo: [NSLocalizedDescriptionKey: message])
    }
}
