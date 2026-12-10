<div align="center">

# obsidian-prism-for-codex

**The visuals and usage dashboard of Obsidian Prism, adapted for Codex on macOS.**

macOS Universal · Apple Silicon / Intel · GPL-3.0-only · v0.2.24

[简体中文](./README.md) · [Version tags](https://github.com/huan646943/obsidian-prism-for-codex/tags) · [Build and diagnostics](docs/codex-macos.md) · [Settings compatibility](docs/codex-settings-parity.md)

<img src="assets/codex/showcase/showcase-v10.webp" width="100%" alt="One reel of themes, the home ripple, wallpapers, dual and quad pets, typing cursors, and the usage liquid" />

[Play the HD MP4 (30 fps)](assets/codex/showcase/showcase-v10.mp4)

</div>

One reel: the four home themes, conversations in Daylight Crystal, Warm Alabaster, and Alabaster, the home click ripple, both wallpapers, then dual pets, four pets, and four pets with three crabs, the four typing cursors, then the usage liquid rising from blue to yellow.

## Themes

Two dark palettes and two light surfaces, shown here without a wallpaper. In Codex dark mode, switch **Obsidian** and **Alabaster**. In Codex light mode, switch **Daylight Crystal** and **Warm Alabaster**.

A new home screen uses the Studio layout: sessions, tokens, the usual model, and recent activity. The composer, bottom glow, and pixel companions follow the active theme.

<p align="center">
  <img src="assets/codex/showcase/themes.jpg" width="100%" alt="Codex home screen in four themes" />
</p>

The light conversation screen is **Daylight Crystal** and **Warm Alabaster**. Messages sit on a light card, and the body text and composer follow that surface.

<p align="center">
  <img src="assets/codex/showcase/conv-light-crystal.jpg" width="49%" alt="Conversation in Daylight Crystal" />
  <img src="assets/codex/showcase/conv-light-alabaster.jpg" width="49%" alt="Conversation in Warm Alabaster" />
</p>

While Codex is answering, the composer takes a rainbow edge, the stop button becomes a ring, and the companions sit on the composer.

<p align="center">
  <img src="assets/codex/native/conversation-dark.png" width="48%" alt="Answering in the dark theme" />
  <img src="assets/codex/native/conversation-light.png" width="48%" alt="Thinking in the light theme" />
</p>

A click on the home background spreads glyphs from that point. This home ripple is separate from the conversation ripple.

<p align="center">
  <img src="assets/codex/showcase/home-ripple.jpg" width="100%" alt="Glyph ripple after a click on the home screen" />
</p>

## Live wallpaper

Wallpaper is its own switch. Under **Wallpaper → Custom Static / Video Wallpaper**, choose a local image, MP4, or WebM. Video loops silently on the home screen and in conversations. Opacity, blur, dimming, the conversation scrim, and fit update immediately. Playback pauses when the window loses focus, when the system asks for reduced motion, or while Codex is answering in the power-saving mode.

The two recordings below use different themes. The home screen is **Alabaster**. GitHub shows it as an animation; the recording file is [wallpaper-home.mp4](assets/codex/showcase/wallpaper-home.mp4).

<p align="center">
  <img src="assets/codex/showcase/wallpaper-home.gif" width="100%" alt="Screen recording of the home-screen video wallpaper" />
</p>

In a conversation the wallpaper stays behind the messages and the composer, and it also covers the sidebar. This recording is **Obsidian / Polar Silk** while the video is playing. GitHub shows it as an animation; the recording file is [wallpaper-conversation.mp4](assets/codex/showcase/wallpaper-conversation.mp4).

<p align="center">
  <img src="assets/codex/showcase/wallpaper-conversation.gif" width="100%" alt="Screen recording of the conversation wallpaper" />
</p>

## Typing effects

**Interaction → Typing effects** is separate from the conversation character ripple. Particles leave the caret while you type. These four recordings were taken during real input: Glow, Rainbow, Stars, and Fireworks.

<p align="center">
  <img src="assets/codex/showcase/typing-glow.gif" width="48%" alt="Glow: a few points rise beside the caret" />
  <img src="assets/codex/showcase/typing-rainbow.gif" width="48%" alt="Rainbow: colored particles leave the caret" />
</p>
<p align="center">
  <img src="assets/codex/showcase/typing-stars.gif" width="48%" alt="Stars: star-shaped particles leave the caret" />
  <img src="assets/codex/showcase/typing-fireworks.gif" width="48%" alt="Fireworks: a burst of particles around the caret" />
</p>

## Usage

The context ring beside the composer opens this card. Both shots are Obsidian: the liquid starts blue, and turns yellow when the window is nearly full, with the vial and the bar filled to the top. The 5-hour and weekly quotas and the cache hit rate stay on the same card. Values the host does not provide appear as a dash.

<p align="center">
  <img src="assets/codex/showcase/context-low.png" width="48%" alt="Context card while usage is low, with blue liquid" />
  <img src="assets/codex/showcase/context-high.png" width="48%" alt="Context card when nearly full, with yellow liquid" />
</p>

## Build and install

The universal installer runs on Apple Silicon and Intel with macOS 13 or later and the Codex desktop app. You can install from the DMG without Node.js or Xcode.

1. Open `Prism-for-Codex-macOS-universal.dmg` and double-click **Prism for Codex**.
2. Choose **Install and launch**. The installer copies itself to Applications, enables its background service, and opens Codex. Save your drafts and quit Codex first if it is already open.
3. Eject the DMG after installation. Use the installed launcher for future sessions. Choose **Uninstall** there to remove the Prism launcher, background service, and update cache. You can keep or clear Prism settings and imported wallpaper. Your Codex chats and settings are preserved.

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
