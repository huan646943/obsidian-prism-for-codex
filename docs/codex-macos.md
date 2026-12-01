# obsidian-prism-for-codex on macOS

obsidian-prism-for-codex is an independent GPL-3.0-only port of Obsidian Prism for the macOS Codex desktop app. It uses the upstream Home Studio, glyph field, conversation aura, pixel companions, settings, and Pulse Dashboard. A per-user LaunchAgent connects to the Codex renderer over a per-launch loopback CDP port.

## Build and install

Run `node scripts/build-codex-macos.mjs` on macOS 13 or later with Xcode Command Line Tools and Node.js 22 or later. The default output is `dist/codex-macos/Prism-for-Codex-macOS-universal.dmg`. The disk image includes the universal app, Applications shortcut, and matching GPL source archive. Local builds use ad-hoc signing.

Open the DMG and drag **Prism for Codex** into **Applications**. Save any drafts, quit running Codex windows, then open **Prism for Codex** and choose **Enable and launch**. Start future Prism-enabled sessions from the same launcher. Choose **Uninstall** there to unregister the watcher and remove its visual layer.

## Codex host integration

- The watcher accepts only Codex `app:` page targets with CDP endpoints on the localhost port recorded in the selected profile.
- The composer and its conversation identifier are read from Codex DOM attributes. The watcher reads token-count events from that local conversation's rollout. The filename lookup is scoped to the resolved thread ID.
- The four palette definitions carry upstream color values. The original character ripple sits behind Home Studio, while the original aura is used on conversations.
- Home Studio reads up to 16 recent local conversation records listed in the sidebar. It uses the original overview and activity grid, and labels this data scope.
- Cache and the circular context indicator sit immediately left of the model selector. Both open the shared statistics card with the original water vial. The adapter uses real local conversation data and shows a dash for unavailable values.
- Pixel companions sit on the composer's upper edge. The watcher reattaches after renderer reload or launch through the installer. It replaces an older Prism renderer when a different package is enabled.
- Model menus use the Prism panel, selection and effort-track colors. Inline file reviews use the Prism card and addition/deletion colors. Codex provides model selection, keyboard navigation, effort changes and file review actions.

## Local smoke test

The packaged executable supports a one-shot diagnostic for an isolated profile and Codex home directory:

```sh
"/Applications/Prism for Codex.app/Contents/MacOS/PrismForCodex" --inspect /path/to/profile /path/to/codex-home
```

The same executable with `--watch` continuously updates the active conversation. `--remove` removes only this edition's renderer layer. All three modes accept the two optional directory arguments in the order shown above. During testing, verify usage is blank in a fresh chat and restored when returning to a chat that already has token data. See [NOTICE](../NOTICE) and [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) for attribution.
