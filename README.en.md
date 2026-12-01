# Prism for Codex

Prism for Codex is an independent macOS port of Obsidian Prism for the Codex desktop app. It brings over the conversation aura and character ripples, Home Studio, pixel companions, appearance settings, and the shared statistics card. Cache and a circular context indicator sit to the left of the model selector.

**English** · [Codex 移植版中文说明](./README.md) · [上游 Antigravity 中文说明](./docs/README.zh-CN.md) · [Build and diagnostics](docs/codex-macos.md) · [Settings compatibility](docs/codex-settings-parity.md)

![Prism's shared statistics card with sample data](assets/codex/statistics-preview.png)

## Build and install

Requires the Codex desktop app, macOS 13 or later, Node.js 22 or later, and Xcode Command Line Tools.

```sh
git clone https://github.com/huan646943/prism-for-codex.git
cd prism-for-codex
node scripts/build-codex-macos.mjs
open dist/codex-macos/Prism-for-Codex-macOS-universal.dmg
```

Drag **Prism for Codex** into **Applications**. Save your drafts and quit Codex. Open **Prism for Codex** and choose **Enable and launch**. Use that launcher to start Codex with Prism, or choose **Uninstall** in the same launcher to disable the integration.

The universal DMG uses ad-hoc signing and includes its corresponding source and build script. Prism uses a per-user LaunchAgent, a loopback renderer connection, and local Codex usage events. Session data stays on the machine.

## Attribution

This independent GPL-3.0-only port is based on **Obsidian Prism v1.0.9-beta.2** by RMvdesi and contributors. The Codex host adapter, settings integration, installer, and tests were added in this fork on 2026-12-01. The project is unaffiliated with OpenAI, Google, and the upstream maintainers. [Upstream project](https://github.com/RMvdesi/obsidian-prism/tree/v1.0.9-beta.2)

[License](LICENSE) · [Attribution notice](NOTICE) · [Third-party licenses](THIRD_PARTY_NOTICES.md)
