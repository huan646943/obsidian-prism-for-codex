<div align="center">

# Prism for Codex

**The visuals and usage dashboard of Obsidian Prism, adapted for Codex on macOS.**

macOS Universal · Apple Silicon / Intel · GPL-3.0-only · v0.1.0

[简体中文](./README.md) · [Version tags](https://github.com/huan646943/prism-for-codex/tags) · [Build and diagnostics](docs/codex-macos.md) · [Settings compatibility](docs/codex-settings-parity.md)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/codex/hero-dark.webp">
  <source media="(prefers-color-scheme: light)" srcset="assets/codex/hero-light.webp">
  <img src="assets/codex/hero-dark.webp" width="100%" alt="A Codex conversation with the Prism context vial, composer aurora, and pixel companions">
</picture>

<sub>Screenshots show the packaged Prism interface rendered in a browser fixture with sample conversations and usage.</sub>

## Screenshots

### Home Studio

View recent activity, model usage, and available quotas from the home screen.

![Studio overview and activity heatmap](assets/codex/home-studio.webp)

### Light and dark conversations

| Dark conversation | Light conversation |
| --- | --- |
| ![Dark conversation with ambient composer glow](assets/codex/conversation-dark.webp) | ![Light conversation with the themed composer and pixel companions](assets/codex/conversation-light.webp) |

### Usage and model controls

Cache and the circular context indicator sit to the left of the model selector. Both open the same statistics card. The reasoning slider changes its animation with the selected effort level.

| Context and quotas | Reasoning effort |
| --- | --- |
| ![Statistics card with the animated context vial and quota bars](assets/codex/statistics-preview.png) | ![Model menu with the High effort particle slider](assets/codex/reasoning.webp) |

### Prism Settings

Open the prism icon above the sidebar quota badge to adjust appearance, motion, performance, and companions.

| Dark settings | Light settings |
| --- | --- |
| [![Dark Prism Settings](assets/codex/settings-dark.webp)](assets/codex/settings-dark.webp) | [![Light Prism Settings](assets/codex/settings-light.webp)](assets/codex/settings-light.webp) |

## Build and install

Requires the Codex desktop app, macOS 13 or later, Node.js 22 or later, and Xcode Command Line Tools.

```sh
git clone https://github.com/huan646943/prism-for-codex.git
cd prism-for-codex
node scripts/build-codex-macos.mjs
open dist/codex-macos/Prism-for-Codex-macOS-universal.dmg
```

Drag **Prism for Codex** into **Applications**. Save any drafts and quit Codex. Open **Prism for Codex** and choose **Enable and launch**. Use the same launcher for future sessions or choose **Uninstall** there to turn off Prism.

The universal DMG uses ad-hoc signing and includes the corresponding source. The per-user LaunchAgent connects over loopback. It uses local Codex usage events and keeps that data on the machine.

Codex releases are versioned independently from upstream, beginning at **0.1.0**. The [Codex manifest](installer/macos/Codex/codex-package.json) drives the build and the version shown in Settings. Tags follow the `codex-v<version>` format.

## Attribution

Based on Obsidian Prism by RMvdesi and contributors. This independent GPL-3.0-only port adds a Codex host adapter, settings integration, macOS installer, and regression tests. The project is unaffiliated with OpenAI, Google, and the upstream maintainers. [Upstream project](https://github.com/RMvdesi/obsidian-prism) · [Original Antigravity documentation in Chinese](./docs/README.zh-CN.md)

[License](LICENSE) · [Attribution notice](NOTICE) · [Third-party licenses](THIRD_PARTY_NOTICES.md)
