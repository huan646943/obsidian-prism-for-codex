# obsidian-prism-for-codex on macOS

obsidian-prism-for-codex is an independent GPL-3.0-only port of Obsidian Prism for the macOS Codex desktop app. It uses the upstream Home Studio, glyph field, conversation aura, pixel companions, settings, and Pulse Dashboard. A per-user LaunchAgent connects to the Codex renderer over a per-launch loopback CDP port.

## Build and install

Run `node scripts/build-codex-macos.mjs` on macOS 13 or later with Xcode Command Line Tools and Node.js 22 or later. The default output is `dist/codex-macos/Prism-for-Codex-macOS-universal.dmg`. The disk image includes the universal app, Applications shortcut, and matching GPL source archive. Local builds use ad-hoc signing.

Open **Prism for Codex** directly from the DMG and choose **Install and launch**. The installer copies the verified launcher into Applications and registers the watcher to use that copy. It falls back to the current user's Applications folder when the system location is unavailable. The DMG can then be ejected.

Save any drafts and quit running Codex windows before the first launch. After installation, you can open Codex from its usual Dock or Applications icon. The watcher gives a fresh native launch one chance to quit normally and reopen with Prism. An already running session or a launch with explicit arguments is left alone. If needed, save your drafts, quit Codex, and start it from **Prism for Codex**. Choose **Uninstall** there to remove the launcher, watcher, and update cache. Leave the Codex window launched through Prism open if you also want to clear Prism settings and the imported wallpaper cache. Your Codex chats, settings, and original wallpaper files are preserved.

## Codex host integration

- The watcher accepts only Codex `app:` page targets with CDP endpoints on the localhost port recorded in the selected profile.
- The composer and its conversation identifier are read from Codex DOM attributes. The watcher reads token-count events from that local conversation's rollout. The filename lookup is scoped to the resolved thread ID.
- The four palette definitions carry upstream color values. The original character ripple sits behind Home Studio, while the original aura is used on conversations.
- Home Studio reads up to 16 recent local conversation records from the current Codex profile. It prefers sidebar matches and falls back to the newest local logs when sidebar identities cannot be matched. The quota tab shows the last recorded limits and refreshes from those logs.
- Cache and the circular context indicator sit immediately left of the model selector. Both open the shared statistics card with the original water vial. The adapter uses real local conversation data and shows a dash for unavailable values.
- Pixel companions sit on the composer's upper edge or move above the active conversation's follow-up queue. The watcher reattaches after renderer reload or launch through the installer. The native Codex General setting **Follow-up behavior** controls whether a message is queued or sent to the running turn.
- In **Prism Settings → Wallpaper**, choose an image, MP4, or WebM and select **Apply** to save it in the current profile. **Clear** removes the staged selection and any saved wallpaper. JSON settings export excludes the wallpaper.
- Model menus use the Prism panel, selection and effort-track colors. Inline file reviews use the Prism card and addition/deletion colors. Codex provides model selection, keyboard navigation, effort changes and file review actions.

## Local smoke test

The packaged executable supports a one-shot diagnostic for an isolated profile and Codex home directory:

```sh
"/Applications/Prism for Codex.app/Contents/MacOS/PrismForCodex" --inspect /path/to/profile /path/to/codex-home
```

The same executable with `--watch` continuously updates the active conversation. `--remove` removes only this edition's renderer layer. All three modes accept the two optional directory arguments in the order shown above. During testing, verify usage is blank in a fresh chat and restored when returning to a chat that already has token data. See [NOTICE](../NOTICE) and [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) for attribution.

## Updates

Prism Settings → About shows the current version and can check the public GitHub Releases feed of `huan646943/obsidian-prism-for-codex`. Updates use stable `codex-vX.Y.Z` releases. Automatic updates are on by default and respect your saved preference. When enabled, Prism checks at startup and approximately once a day. A staged update can take effect while Codex stays open. Routine updates restart the existing background job without registering it again or opening an installer window. macOS may notify you when the background service is installed or repaired. Prism preserves the Codex app, conversations, wallpapers, and settings.

Open **Prism for Codex** from Applications to open the maintenance window. It shows the installed version, Codex, and background service status. From there you can open Codex, check for and apply a signed update, repair the background service, or uninstall and restore the native appearance. Opening a newer DMG offers a direct upgrade. Uninstalling removes the launcher, background service, update cache, and active styles. The uninstall dialog also lets you clear Prism preferences and imported wallpapers.

The native updater requires a manifest signed by the project's pinned Ed25519 key and verifies the DMG size and SHA-256 before mounting. Applying an update waits for an active cold-launch recovery to finish. The replacement watcher can retry a fresh Codex launch that started during the update. A failed download or verification leaves the current installation usable. The installer keeps a backup until the new watcher is registered and restores it if registration fails. A release with no signed manifest remains available for manual installation from GitHub.

To add an update manifest to a release, build the DMG first, then run:

```sh
PRISM_CODEX_UPDATE_KEY_PATH=/private/path/to/release-ed25519.pem \
  node scripts/sign-codex-update.mjs dist/codex-macos
```

Upload `Prism-for-Codex-update.json` with the exact DMG that was signed and `SHA256SUMS.txt`. Keep the private key outside the repository. Only the public key is distributed. Preserve a secure backup of the private key so installed clients can continue to verify future releases.
