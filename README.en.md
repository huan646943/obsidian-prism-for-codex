<div align="center">

# obsidian-prism-for-codex

**The visuals and usage dashboard of Obsidian Prism, adapted for Codex on macOS.**

macOS Universal · Apple Silicon / Intel · GPL-3.0-only · v0.2.3

[简体中文](./README.md) · [Version tags](https://github.com/huan646943/obsidian-prism-for-codex/tags) · [Build and diagnostics](docs/codex-macos.md) · [Settings compatibility](docs/codex-settings-parity.md)

</div>

## Features

### Home Studio

View recent activity, model usage, and available quotas from the home screen.

| Obsidian | Daylight Crystal |
| :---: | :---: |
| [![Obsidian home screen with the usage overview and activity heatmap](assets/codex/native/home-obsidian.png)](assets/codex/native/home-obsidian.png) | [![Daylight Crystal home screen with the usage overview and activity heatmap](assets/codex/native/home-light.png)](assets/codex/native/home-light.png) |

<details>
<summary>Warm dark home screen</summary>

[![Home usage overview over a warm glow and character ripple](assets/codex/native/home-warm.png)](assets/codex/native/home-warm.png)

</details>

### Light and dark conversations

Choose a light or dark palette for the composer, ambient glow, and pixel companions.

| Dark · During a response | Light · During a response |
| :---: | :---: |
| [![Dark conversation with a lit composer border, stop ring, and pixel companions](assets/codex/native/conversation-dark.png)](assets/codex/native/conversation-dark.png) | [![Light conversation with ambient glow, the stop ring, and pixel companions](assets/codex/native/conversation-light.png)](assets/codex/native/conversation-light.png) |

### Usage and model controls

Cache and the circular context indicator sit to the left of the model selector. Both open the same statistics card. The reasoning slider changes its animation with the selected effort level.

[![Open usage card showing the context vial, current model, weekly quota, and cache](assets/codex/native/usage-popover.png)](assets/codex/native/usage-popover.png)

### Prism Settings

Open the prism icon above the sidebar quota badge to adjust appearance, motion, performance, and companions.

**Interaction → Typing effects** defaults to Glow. Choose Rainbow, Stars, Fireworks, or Off at any time. Saved preferences carry over.

| Dark settings | Light settings |
| :---: | :---: |
| [![Dark Prism Settings with scene presets, themes, and ambient glow controls](assets/codex/native/settings-dark.png)](assets/codex/native/settings-dark.png) | [![Light Prism Settings with scene presets, themes, and ambient glow controls](assets/codex/native/settings-light.png)](assets/codex/native/settings-light.png) |

### Custom wallpaper

Go to **Wallpaper → Custom Static / Video Wallpaper**, choose a local image, MP4, or WebM, and select **Apply**. Adjust opacity, blur, dimming, the conversation overlay, and fit in place. Videos loop silently on the home and conversation screens and pause under system reduced motion. You can also choose to pause them when the window loses focus. Media is stored in the current Codex profile.

Enable **Use colors from the image** to derive a light- or dark-mode accent from an image. **Prism Settings → Appearance → Cover the entire window** applies the current theme to the sidebar and window background. Active image and video wallpapers also extend to the sidebar.

[![Codex conversation with a local wallpaper behind the messages and composer](assets/codex/native/wallpaper-conversation.png)](assets/codex/native/wallpaper-conversation.png)

## Build and install

The universal installer runs on Apple Silicon and Intel with macOS 13 or later and the Codex desktop app. You can install from the DMG without Node.js or Xcode.

1. Open `Prism-for-Codex-macOS-universal.dmg` and double-click **Prism for Codex**.
2. Choose **Install and launch**. The installer copies itself to Applications, enables its background service, and opens Codex. Save your drafts and quit Codex first if it is already open.
3. Eject the DMG after installation. Use the installed launcher for future sessions, or choose **Uninstall** there to turn off Prism.

### Build from source

Building requires Node.js 22 or later and Xcode Command Line Tools. Local builds use ad-hoc signing.

```sh
git clone https://github.com/huan646943/obsidian-prism-for-codex.git
cd obsidian-prism-for-codex
node scripts/build-codex-macos.mjs
open dist/codex-macos/Prism-for-Codex-macOS-universal.dmg
```

The universal DMG uses ad-hoc signing and includes the corresponding source. The per-user LaunchAgent connects over loopback. It uses local Codex usage events and keeps that data on the machine.

Codex releases are versioned independently from upstream, beginning at **0.1.0**. The [Codex manifest](installer/macos/Codex/codex-package.json) drives the build and the version shown in Settings. Tags follow the `codex-v<version>` format.

## Attribution

An independent GPL-3.0-only port of Obsidian Prism by RMvdesi and contributors, based on upstream `v1.0.9-beta.2` (`bf64fdc`). The Codex integration, settings and effects, macOS installer, and tests were modified on 2026-12-01. The project is unaffiliated with OpenAI, Google, and the upstream maintainers. [Upstream source baseline](https://github.com/RMvdesi/obsidian-prism/tree/bf64fdc9ced2e485b60816e334601a565e1e144b) · [Original Antigravity documentation](https://github.com/RMvdesi/obsidian-prism)

Each DMG includes `Prism-for-Codex-source.zip` with its corresponding source, build scripts, and license files.

[License](LICENSE) · [Attribution notice](NOTICE) · [Third-party licenses](THIRD_PARTY_NOTICES.md)
