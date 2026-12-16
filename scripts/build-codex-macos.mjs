// SPDX-License-Identifier: GPL-3.0-only
// Modified for Prism for Codex by huan646943 on 2026-12-01.
// Build the Codex edition with the same drag-to-Applications distribution as Obsidian Prism.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.resolve(process.argv[2] ?? path.join(root, 'dist/codex-macos'));
const name = 'Prism for Codex';
const executable = 'PrismForCodex';
const swiftSources = [
  'installer/macos/Codex/CodexPrism.swift', 'installer/macos/Codex/CodexSessionUsage.swift',
  'installer/macos/Codex/CodexRolloutReader.swift', 'installer/macos/Codex/CodexContextConfiguration.swift',
  'installer/macos/Codex/LauncherDeployment.swift',
  'installer/macos/Codex/CodexUpdates.swift', 'installer/macos/Codex/CodexUpdateDeployment.swift',
  'installer/macos/Codex/CodexLaunchRecovery.swift', 'installer/macos/Codex/CodexMaintenance.swift',
];
const assets = [
  'vial-core.js', 'vendor/pulse-dashboard/capsule-skin.js', 'vendor/pulse-dashboard/inline-fallback.js',
  'pulse-vial-bridge.js', 'ripple-core.js', 'src/runtime/ripple-worker.js', 'home-ripple-host.js', 'conv-aura.js', 'prism-rim-canvas.js',
  'usage-core.js', 'i18n-core.js', 'i18n-locales.js', 'home-studio-panel.js', 'style.css',
  'settings-panel.js', 'src/runtime/i18n-ext-beta4.js', 'src/runtime/settings-ext-beta4.js',
  'src/runtime/font-customizer.js', 'smooth-caret.js', 'motion-engine.js',
  'src/compat/codex-settings.cjs', 'installer/macos/Codex/codex-package.json', 'installer/macos/Codex/update-public-key.hex',
  'vendor/wallpaper/wallpaper-client.js', 'vendor/wallpaper/wallpaper-settings-ui.js', 'src/compat/codex-wallpaper.cjs', 'src/compat/codex-wallpaper-swap.cjs', 'src/compat/codex-weather-canvas.cjs', 'src/compat/codex-winter.cjs',
  'dual-mascot-rig.js', 'src/runtime/mascot-hop-transition.js', 'src/compat/codex-mascot-roof.cjs', 'src/compat/codex-typing-effects.cjs',
  'src/compat/codex-runtime.cjs', 'src/compat/codex-style.css', 'src/compat/codex-sidebar-running.cjs', 'src/compat/codex-host-observer.cjs', 'src/compat/codex-context-card.cjs', 'src/compat/codex-settings-layout.cjs',
  'LICENSE', 'NOTICE', 'THIRD_PARTY_NOTICES.md',
];
const iconSource = 'assets/logo.svg';
const watcherSource = 'installer/macos/Codex/WatcherEntry.c';
const decoderDirectory = 'vendor/zstd';
const decoderSources = ['zstddeclib.c', 'zstd.h', 'zstd_errors.h', 'module.modulemap', 'LICENSE'].map(file => decoderDirectory + '/' + file);
const sourceFiles = [...assets, ...swiftSources, ...decoderSources, watcherSource, iconSource, 'scripts/build-codex-macos.mjs', 'scripts/sign-codex-update.mjs', 'docs/codex-macos.md', 'package.json'];
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'installer/macos/Codex/codex-package.json'), 'utf8'));
const run = (command, args) => execFileSync(command, args, { stdio: 'inherit' });

if (process.platform !== 'darwin') throw new Error('The Codex installer must be built on macOS.');
if (!/^[0-9]+\.[0-9]+\.[0-9]+([-+.0-9A-Za-z]*)$/.test(version)) throw new Error('Invalid package version.');

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-build-'));
const image = path.join(temporary, 'image');
const app = path.join(image, name + '.app');
const contents = path.join(app, 'Contents');
const macOS = path.join(contents, 'MacOS');
const resources = path.join(contents, 'Resources');
const source = path.join(temporary, 'Prism-for-Codex-source');
const dmg = path.join(output, 'Prism-for-Codex-macOS-universal.dmg');

function buildAppIcon(svg) {
  const iconset = path.join(temporary, 'AppIcon.iconset');
  fs.mkdirSync(iconset);
  const rasterSource = path.join(temporary, 'AppIcon.svg');
  fs.writeFileSync(rasterSource, svg.replace(/width="\d+" height="\d+"/, 'width="1024" height="1024"'));
  for (const size of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const pixels = String(size * scale);
      const suffix = scale === 2 ? '@2x' : '';
      const icon = path.join(iconset, `icon_${size}x${size}${suffix}.png`);
      execFileSync('sips', ['-s', 'format', 'png', '-z', pixels, pixels, rasterSource, '--out', icon]);
    }
  }
  run('iconutil', ['-c', 'icns', iconset, '-o', path.join(resources, 'AppIcon.icns')]);
}

try {
  fs.mkdirSync(output, { recursive: true });
  fs.mkdirSync(macOS, { recursive: true });
  fs.mkdirSync(resources, { recursive: true });
  for (const asset of assets) fs.copyFileSync(path.join(root, asset), path.join(resources, path.basename(asset)));
  const settingsFile = path.join(resources, 'codex-settings.cjs');
  const settingsCode = fs.readFileSync(settingsFile, 'utf8');
  const iconSvg = fs.readFileSync(path.join(root, iconSource), 'utf8');
  const iconUrl = 'data:image/svg+xml;base64,' + Buffer.from(iconSvg).toString('base64');
  fs.writeFileSync(settingsFile, [
    `globalThis.__codexPrismVersion = ${JSON.stringify(version)};`,
    `globalThis.__codexPrismIconUrl = ${JSON.stringify(iconUrl)};`,
    settingsCode,
  ].join('\n'));
  const upstreamCSS = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
  const studioStart = upstreamCSS.indexOf('.ag-cs-home-panel-seat{');
  const studioEnd = upstreamCSS.indexOf('[data-ag-cs-prism-box="1"]{--ag-px:', studioStart);
  if (studioStart < 0 || studioEnd <= studioStart) throw new Error('Could not locate the upstream Home Studio styles.');
  const studioCSS = upstreamCSS.slice(studioStart, studioEnd);
  fs.appendFileSync(path.join(resources, 'codex-style.css'), '\n[data-prism-codex-surface="home"] {\n' + studioCSS + '\n}\n');
  const settingsStart = upstreamCSS.indexOf('html[data-ag-cs-style] #ag-cs-settings-sec{');
  const settingsEnd = upstreamCSS.indexOf('\n.ag-cs-smooth-caret{', settingsStart);
  if (settingsStart < 0 || settingsEnd <= settingsStart) throw new Error('Could not locate the upstream settings styles.');
  fs.appendFileSync(path.join(resources, 'codex-style.css'), '\n' + upstreamCSS.slice(settingsStart, settingsEnd)
    .replace('html[data-ag-cs-style] ', '#prism-codex-settings ') + '\n');
  for (const file of sourceFiles) {
    const destination = path.join(source, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(root, file), destination);
  }

  const sdk = execFileSync('xcrun', ['--show-sdk-path', '--sdk', 'macosx'], { encoding: 'utf8' }).trim();
  const architectures = ['arm64', 'x86_64'];
  fs.copyFileSync(path.join(root, decoderDirectory, 'LICENSE'), path.join(resources, 'Zstandard-LICENSE'));
  for (const arch of architectures) {
    const decoder = path.join(temporary, 'zstd-' + arch + '.o');
    run('xcrun', [
      'clang', '-isysroot', sdk, '-target', arch + '-apple-macos13.0', '-O2', '-c',
      path.join(root, decoderDirectory, 'zstddeclib.c'), '-o', decoder,
    ]);
    run('xcrun', [
      'swiftc', '-sdk', sdk, '-target', arch + '-apple-macos13.0', '-O',
      '-I', path.join(root, decoderDirectory), '-parse-as-library',
      ...swiftSources.map(file => path.join(root, file)), decoder, '-o', path.join(temporary, executable + '-' + arch),
    ]);
  }
  const binary = path.join(macOS, executable);
  run('xcrun', ['lipo', '-create', ...architectures.map(arch => path.join(temporary, executable + '-' + arch)), '-output', binary]);
  const watcher = path.join(resources, 'PrismForCodexWatcher');
  run('xcrun', ['clang', '-isysroot', sdk, '-mmacosx-version-min=13.0', '-Os',
    ...architectures.flatMap(arch => ['-arch', arch]), path.join(root, watcherSource), '-o', watcher]);
  run('codesign', ['--force', '--sign', '-', watcher]);

  const shortVersion = version.split('-')[0];
  fs.writeFileSync(path.join(contents, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>${name}</string>
<key>CFBundleIdentifier</key><string>org.prism-for-codex.installer</string>
<key>CFBundleExecutable</key><string>${executable}</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleIconFile</key><string>AppIcon.icns</string>
<key>CFBundleShortVersionString</key><string>${shortVersion}</string>
<key>CFBundleVersion</key><string>${shortVersion}</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>LSUIElement</key><true/>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
`);
  buildAppIcon(iconSvg);
  fs.symlinkSync('/Applications', path.join(image, 'Applications'));
  run('codesign', ['--force', '--sign', '-', app]);
  run('codesign', ['--verify', '--strict', app]);
  run('ditto', ['-c', '-k', '--norsrc', '--noextattr', '--noacl', '--keepParent',
    source, path.join(image, 'Prism-for-Codex-source.zip')]);
  run('hdiutil', ['create', '-volname', name, '-srcfolder', image, '-ov', '-format', 'UDZO', dmg]);
  console.log(dmg);
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
