// SPDX-License-Identifier: GPL-3.0-only
// Compile with the Codex installer sources, omitting the installer's @main.
import Foundation

@main
struct CodexRelaunchPolicyTests {
    static func main() {
        let now = ContinuousClock().now
        var policy = CodexRelaunchPolicy()
        precondition(policy.recordAttempt(at: now))
        precondition(!policy.recordAttempt(at: now.advanced(by: .seconds(1))))
        precondition(!policy.recordAttempt(at: now.advanced(by: .seconds(19))))
        precondition(policy.recordAttempt(at: now.advanced(by: .seconds(20))))
        policy.confirmRenderer()
        for second in 21...23 {
            precondition(policy.recordAttempt(at: now.advanced(by: .seconds(second))))
            policy.confirmRenderer()
        }
        precondition(!policy.recordAttempt(at: now.advanced(by: .seconds(24))))
        precondition(policy.recordAttempt(at: now.advanced(by: .seconds(60))))
        let apply = Date(timeIntervalSince1970: 100)
        let watcher = apply.addingTimeInterval(5)
        precondition(CodexRelaunchPolicy.belongsToUpdate(
            launch: apply.addingTimeInterval(-0.7), applyStarted: apply, watcherStarted: watcher))
        precondition(CodexRelaunchPolicy.belongsToUpdate(
            launch: apply.addingTimeInterval(1), applyStarted: apply, watcherStarted: watcher))
        precondition(CodexRelaunchPolicy.belongsToUpdate(
            launch: apply.addingTimeInterval(1), applyStarted: apply, watcherStarted: apply.addingTimeInterval(14)))
        precondition(!CodexRelaunchPolicy.belongsToUpdate(
            launch: apply.addingTimeInterval(-3), applyStarted: apply, watcherStarted: watcher))
        precondition(!CodexRelaunchPolicy.belongsToUpdate(
            launch: watcher.addingTimeInterval(1), applyStarted: apply, watcherStarted: watcher))
        precondition(!CodexRelaunchPolicy.belongsToUpdate(
            launch: apply, applyStarted: apply, watcherStarted: apply.addingTimeInterval(31)))
        let registered = apply.addingTimeInterval(2)
        let cleared = registered.addingTimeInterval(1)
        precondition(CodexRelaunchPolicy.legacyUpdateStart(
            registered: registered, cleared: cleared, watcherStarted: watcher) != nil)
        precondition(CodexRelaunchPolicy.legacyUpdateStart(
            registered: registered, cleared: apply, watcherStarted: watcher) == nil)
        precondition(CodexRelaunchPolicy.legacyUpdateStart(
            registered: registered, cleared: cleared, watcherStarted: cleared.addingTimeInterval(26)) == nil)
        print("PASS: startup cooldown, rapid reopen, burst limit, expiration, and update handoff boundaries")
    }
}
