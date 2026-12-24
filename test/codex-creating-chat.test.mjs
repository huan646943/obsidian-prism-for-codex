// SPDX-License-Identifier: GPL-3.0-only
// Modified for Prism for Codex by huan646943 on 2026-12-01.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

const chromium = process.env.PRISM_TEST_CHROMIUM;
const resources = process.env.PRISM_TEST_RESOURCES;
const settingsComparisonPath = process.env.PRISM_TEST_SETTINGS_COMPARISON;
const wallpaperMediaDir = process.env.PRISM_TEST_WALLPAPER_MEDIA_DIR;
const upstreamRevision = '4c3ffdf4733531652d0203156c12fc6053754a73'; // v1.0.9-beta.2
const upstreamAsset = name => execFileSync('git', ['show', upstreamRevision + ':' + name], {
  cwd: new URL('..', import.meta.url), encoding: 'utf8',
});
const asset = name => readFileSync(resources ? join(resources, basename(name)) : new URL('../' + name, import.meta.url), 'utf8');
const html = `<!doctype html><html data-theme="dark"><head><style>
html,body{margin:0;height:100%;--color-surface:#191919}
.divide-y > :not(:last-child){border-bottom:1px solid white!important}
[data-app-shell-main-surface],[data-includes-composer],.thread-scroll-container{position:relative;height:100%}
[data-app-shell-main-surface]{background:var(--color-surface)}
.footer-A8ZvKV{position:absolute;bottom:0;width:100%;pointer-events:none}
.footer-A8ZvKV::before,.footer-A8ZvKV::after{content:"";position:absolute;left:0;right:0;pointer-events:none}
.footer-A8ZvKV::before{top:42px;bottom:0;background:linear-gradient(transparent,var(--color-surface))}
.footer-A8ZvKV::after{bottom:0;height:16px;background:var(--color-surface)}
[data-thread-scroll-footer]{position:relative;padding:0 0 16px;z-index:1}
[data-codex-composer-root]{width:62%;margin:0 auto;pointer-events:auto}
[data-composer-surface-overflow]{--composer-border-radius:22px;--fixture-composer-fill:#38393c}
html[data-theme=light] [data-composer-surface-overflow]{--fixture-composer-fill:#d0d7e1}
[data-composer-body]{height:90px;box-sizing:border-box}
[data-composer-utility-bar-variant=default],
[data-composer-utility-bar-variant=home] [data-composer-body]{
  border-radius:var(--composer-border-radius);background-color:var(--fixture-composer-fill);
  box-shadow:inset 0 0 1px #fff3
}
[data-composer-utility-bar-variant=default][data-composer-drag-active]{background-color:#276be5}

[data-fixture-home-action]{flex:none;margin-inline-end:4px}
[role=textbox]{height:34px}
.ProseMirror .placeholder::before{content:attr(data-placeholder);position:absolute}
.ProseMirror .placeholder:has([data-cumberbatch])::before{content:none}
[data-composer-trailing-controls]>div{display:flex;align-items:center}
[data-fixture-model-group]{display:flex;align-items:center;justify-content:flex-end;flex:1;min-width:0}
.icon-xs{width:12px;height:12px}
aside[data-app-shell-page-sidebar]{position:absolute;left:0;top:0;width:180px;z-index:10}
[data-fixture-usage-slot]{display:flex;flex-direction:column;align-items:center;width:36px;gap:8px;margin:6px 8px;}
:root{--color-usage-meter-fill:#68696a}
:root[data-theme=dark]{--color-usage-meter-fill:#a3a7b0}
[data-fixture-quota]{appearance:none;display:grid;place-items:center;width:36px;height:36px;padding:0;border:0;border-radius:9px;background:transparent;color:var(--color-usage-meter-fill);cursor:pointer}
[data-fixture-quota] svg{width:24px;height:24px;}
[data-fixture-quota] span{position:absolute;font-size:10px;}
[data-app-action-sidebar-thread-row]{display:flex;justify-content:space-between;padding:5px 8px;line-height:20px;box-sizing:border-box}
.Greeting-fixture{position:absolute;top:135px;left:240px;width: min(550px, 62vw)}
.Greeting-fixture [data-feature=game-source]{display:flex;justify-content:flex-end;text-align:end}
.Greeting-fixture svg{width:20px;height:20px;fill:currentColor}
[data-app-action-sidebar-thread-row] [role=status]{position:static}
#effort-menu{position:absolute;top:8px;left:8px;width:200px;height:24px;z-index:50}
input[type=range]{appearance:none;background:transparent}
.Range-CJS9gM{position:relative;display:block;width:90%;height:18px;overflow:hidden}
#warning{position:absolute;inset:auto 0 100%;padding:8px;background:#443624;z-index:8}
#warning a{color:#eff6ff}
main [role=status]{position:absolute;top:40%;left:45%}
</style></head><body><aside data-app-shell-page-sidebar>
<nav data-app-navigation-rail>
<button data-sidebar-destination="builtin:home" data-selected>Home</button>
<button data-sidebar-destination="builtin:automations">Automations</button>
<button data-sidebar-destination="builtin:customize">Customize</button>
<button data-sidebar-destination="builtin:sites">Sites</button>
<button data-sidebar-destination="builtin:pull-requests">Pull requests</button>
<button data-sidebar-destination="builtin:projects">Projects</button>
<div data-fixture-usage-slot></div>
</nav>
<div data-app-action-sidebar-thread-row data-app-action-sidebar-thread-id="example-one" data-app-action-sidebar-thread-selected="true">Conversation one</div>
<div data-app-action-sidebar-thread-row data-app-action-sidebar-thread-id="example-two" data-app-action-sidebar-thread-selected="false">Conversation two</div>
</aside><main data-app-shell-main-surface></main>
<script>
const main = document.querySelector('main');
let phase = 'none';
const frames = [];
function fixtureQuota(show, track = true) {
  const slot = document.querySelector('[data-fixture-usage-slot]');
  slot.querySelector('[data-fixture-quota]')?.remove();
  if (!show) return;
  const button = document.createElement('button');
  button.setAttribute('data-fixture-quota', '');
  button.setAttribute('aria-label', track ? 'Fixture account limits' : 'Usage');
  button.setAttribute('aria-haspopup', 'menu');
  button.setAttribute('aria-expanded', 'false');
  if (track) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.style.setProperty('--color-usage-meter-track', 'currentColor');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('stroke', 'var(--color-usage-meter-track)');
    path.setAttribute('fill', 'none');
    path.setAttribute('d', 'M12 1A11 11 0 1 1 12 23A11 11 0 1 1 12 1');
    svg.append(path);
    button.append(svg);
  }
  const value = document.createElement('span');
  value.textContent = '95';
  button.append(value);
  slot.append(button);
}
window.fixtureQuota = fixtureQuota;
fixtureQuota(true);
document.addEventListener('click', event => {
  const quota = event.target.closest('[data-fixture-quota]');
  if (quota) quota.setAttribute('aria-expanded', String(quota.getAttribute('aria-expanded') === 'false'));
});
function scene(next) {
  phase = next;
  const thread = next !== 'home';
  const bare = next === 'waiting-without-composer';
  const ready = next === 'conversation';
  const surface = document.createElement('div');
  surface.setAttribute('data-includes-composer', String(!bare));
  const pane = document.createElement('div');
  pane.className = 'thread-scroll-container';
  surface.append(pane);
  if (!thread) {
    const hero = document.createElement('div');
    hero.className = 'Greeting-fixture';
    const intro = document.createElement('div');
    const badge = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const shape = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    shape.setAttribute('width', '20');
    shape.setAttribute('height', '20');
    badge.append(shape);
    const greeting = document.createElement('div');
    greeting.setAttribute('data-feature', 'game-source');
    greeting.textContent = 'Local home fixture';
    intro.append(badge, greeting);
    hero.append(intro);
    surface.append(hero);
  }
  if (thread && !ready) {
    const status = document.createElement('span');
    status.setAttribute('data-response-starting', '');
    status.setAttribute('role', 'status');
    status.textContent = 'Starting chat';
    pane.append(status);
  }
  if (!bare) {
    const footer = document.createElement('div');
    footer.className = 'footer-A8ZvKV' + (ready ? ' shiftWithTranscript-HwFV6s' : '');
    const position = document.createElement('div');
    position.setAttribute('data-thread-scroll-footer', 'true');
    if (thread) position.setAttribute('data-thread-composer-backdrop', 'true');
    const anchor = document.createElement('div');
    anchor.setAttribute('data-codex-composer-root', '');
    if (thread) anchor.setAttribute('data-thread-find-composer', 'true');
    if (ready) {
      const identity = document.createElement('div');
      identity.setAttribute('data-above-composer-portal', '');
      identity.setAttribute('data-above-composer-conversation-id', '11111111-2222-4333-8444-555555555555');
      anchor.append(identity);
    }
    const box = document.createElement('div');
    box.setAttribute('data-composer-body', '');
    const editor = document.createElement('div');
    editor.setAttribute('contenteditable', 'true');
    editor.setAttribute('role', 'textbox');
    editor.classList.add('ProseMirror');
    const empty = document.createElement('p');
    empty.setAttribute('data-empty-paragraph', '');
    empty.setAttribute('data-placeholder', 'Native composer');
    empty.classList.add('placeholder');
    editor.append(empty);
    const attachments = document.createElement('div');
    attachments.setAttribute('data-composer-attachments', '');
    box.append(attachments);
    const inputLayout = document.createElement('div');
    inputLayout.setAttribute('data-composer-input-layout', '');
    inputLayout.append(editor);
    const input = document.createElement('div');
    input.setAttribute('data-composer-input', '');
    input.append(inputLayout);
    box.append(input);
    const trailing = document.createElement('div');
    trailing.setAttribute('data-composer-trailing-controls', '');
    const row = document.createElement('div');
    const model = document.createElement('button');
    model.setAttribute('data-selected-reasoning-effort', 'medium');
    model.textContent = 'Model';
    const modelGroup = document.createElement('div');
    modelGroup.setAttribute('data-fixture-model-group', '');
    const modelWrapper = document.createElement('div');
    modelWrapper.append(model);
    modelGroup.append(modelWrapper);
    const native = document.createElement('span');
    native.setAttribute('role', 'img');
    native.setAttribute('aria-label', 'Context usage: 5%');
    native.className = 'icon-xs text-codex-description';
    const permissions = document.createElement('button');
    permissions.setAttribute('data-composer-navigation-target', 'permissions');
    permissions.textContent = 'Permissions';
    permissions.addEventListener('click', () => permissionWarning(true));
    if (!thread) {
      for (const name of ['attachment', 'send']) {
        const button = document.createElement('button');
        button.dataset.fixtureHomeAction = name;
        button.textContent = name === 'attachment' ? '+' : 'Send';
        button.addEventListener('click', () => {
          (window.homeActions ||= []).push(name);
          if (name === 'send') {
            scene('waiting-without-composer');
            setTimeout(() => scene('waiting'), 180);
            setTimeout(() => scene('conversation'), 420);
          }
        });
        row.append(button);
      }
    }
    row.prepend(modelGroup, native, permissions);
    trailing.append(row);
    box.append(trailing);
    const composerShell = document.createElement('div');
    composerShell.setAttribute('data-composer-surface-overflow', 'auto');
    composerShell.setAttribute('data-composer-utility-bar-variant', thread ? 'default' : 'home');
    composerShell.append(box);
    anchor.append(composerShell);
    position.append(anchor);
    footer.append(position);
    pane.append(footer);
  }
  main.replaceChildren(surface);
}
function sample() {
  const surface = main.firstElementChild;
  const cover = surface?.querySelector('.footer-A8ZvKV');
  const box = surface?.querySelector('[data-composer-body]');
  const root = document.documentElement;
  const surfaceFill = surface ? getComputedStyle(surface).backgroundColor : null;
  const frame = surface?.closest('[data-prism-wallpaper-frame]');
  frames.push({
    phase, theme: root.getAttribute('data-prism-codex'),
    surface: frame && surfaceFill === 'rgba(0, 0, 0, 0)' ? getComputedStyle(frame).backgroundColor : surfaceFill,
    gradient: box ? getComputedStyle(box).backgroundImage.startsWith('linear-gradient') : null,
    radius: box ? getComputedStyle(box).borderTopLeftRadius : null,
    fill: cover ? getComputedStyle(cover, '::after').backgroundColor : null,
    fade: cover ? getComputedStyle(cover, '::before').backgroundImage : null,
    view: window.__codexPrism?.status().view,
  });
  requestAnimationFrame(sample);
}
scene('home');
requestAnimationFrame(sample);
function commit(id = '11111111-2222-4333-8444-555555555555') {
  const composer = main.querySelector('[data-codex-composer-root]');
  const marker = composer.querySelector('[data-above-composer-conversation-id]') || document.createElement('div');
  marker.setAttribute('data-above-composer-conversation-id', id);
  if (!marker.isConnected) composer.prepend(marker);
}
function effortMenu() {
  document.getElementById('effort-menu')?.remove();
  const menu = document.createElement('div');
  menu.id = 'effort-menu';
  menu.setAttribute('role', 'menu');
  const view = document.createElement('div');
  view.setAttribute('data-model-picker-view', '');
  const slider = document.createElement('div');
  slider.setAttribute('data-model-picker-power-slider', '');
  const sliderRoot = document.createElement('div');
  sliderRoot.setAttribute('data-reduced-motion', 'false');
  const range = document.createElement('div');
  range.className = 'Range-CJS9gM';
  sliderRoot.append(range);
  slider.append(sliderRoot);
  view.append(slider);
  menu.append(view);
  document.body.append(menu);
}
function sidebarRunning(id, running) {
  const row = document.querySelector('[data-app-action-sidebar-thread-id="example-' + id + '"]');
  row.querySelector('[role=status]')?.remove();
  if (!running) return;
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-label', 'Working');
  const icon = document.createElement('div');
  icon.setAttribute('data-loading-indicator', '');
  icon.append(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
  status.append(icon);
  row.append(status);
}
function permissionWarning(show) {
  document.getElementById('warning')?.remove();
  if (!show) return;
  const warning = document.createElement('section');
  warning.id = 'warning';
  warning.setAttribute('role', 'status');
  const text = document.createElement('p');
  text.textContent = 'Full access is on';
  const link = document.createElement('a');
  link.href = 'https://learn.chatgpt.com/docs/sandboxing?surface=app';
  link.textContent = 'Learn more';
  link.addEventListener('click', event => { event.preventDefault(); window.mockWarningLinkReached = true; });
  const action = document.createElement('button');
  action.textContent = 'Dismiss example';
  action.addEventListener('click', () => permissionWarning(false));
  warning.append(text, link, action);
  main.querySelector('[data-composer-body]').append(warning);
}
window.fixture = {scene, frames, commit, effortMenu, sidebarRunning, permissionWarning};
</script>`;

test('Codex preserves chat creation, shared statistics, and effort motion through layout changes', {
  skip: !chromium && 'Set PRISM_TEST_CHROMIUM to the Chromium executable',
  timeout: 60000,
}, async t => {
  let css = asset('src/compat/codex-style.css');
  if (!resources) {
    const upstream = asset('style.css');
    const start = upstream.indexOf('\n.ag-cs-smooth-caret{');
    const settingsStart = upstream.indexOf('html[data-ag-cs-style] #ag-cs-settings-sec{');
    css += upstream.slice(settingsStart, start).replace('html[data-ag-cs-style] ', '#prism-codex-settings ');
  }
  const runtime = asset('src/compat/codex-runtime.cjs');
  const iconUrl = 'data:image/svg+xml;base64,' + readFileSync(new URL('../assets/logo.svg', import.meta.url)).toString('base64');
  const settings = (resources ? '' : `globalThis.__codexPrismIconUrl = ${JSON.stringify(iconUrl)};\n`) +
    asset('src/compat/codex-settings.cjs');
  const [preload] = runtime.split('\n// Full renderer adapter.');
  const modules = [
    'vial-core.js', 'vendor/pulse-dashboard/capsule-skin.js', 'vendor/pulse-dashboard/inline-fallback.js',
    'pulse-vial-bridge.js', 'ripple-core.js', 'src/runtime/ripple-worker.js', 'home-ripple-host.js',
    'conv-aura.js', 'prism-rim-canvas.js', 'usage-core.js', 'i18n-core.js', 'i18n-locales.js', 'home-studio-panel.js',
    'settings-panel.js', 'src/runtime/i18n-ext-beta4.js', 'src/runtime/settings-ext-beta4.js',
    'src/runtime/font-customizer.js', 'smooth-caret.js', 'motion-engine.js', 'src/compat/codex-mascot-roof.cjs',
    'src/compat/codex-typing-effects.cjs', 'src/compat/codex-sidebar-running.cjs', 'src/compat/codex-host-observer.cjs', 'src/compat/codex-context-card.cjs',
    'vendor/wallpaper/wallpaper-client.js', 'vendor/wallpaper/wallpaper-settings-ui.js', 'src/compat/codex-weather-canvas.cjs', 'src/compat/codex-winter.cjs', 'src/compat/codex-wallpaper.cjs',
    'src/compat/codex-settings-layout.cjs',
  ];
  const style = 'window.__codexPrismStyle = ' + JSON.stringify(css);
  const recordMascotActions = `
    (() => {
    window.petEvents = [];
    const mountPets = window.__agDualMascotRig.mountDualMascotStage;
    window.__agDualMascotRig.mountDualMascotStage = (...args) => {
      const stage = mountPets(...args);
      const notify = stage.notify;
      stage.notify = (event, ...details) => {
        if (event === 'vial-opened') petEvents.push(event);
        return notify(event, ...details);
      };
      window.fixturePetStage = stage;
      return stage;
    };
    })();
  `;
  const bundle = [settings, style, ...modules.map(asset), asset('src/runtime/mascot-hop-transition.js'),
    asset('dual-mascot-rig.js'), recordMascotActions, runtime].join('\n;\n');
  const upstreamSettings = settingsComparisonPath && [
    'i18n-core.js', 'i18n-locales.js', 'src/runtime/i18n-ext-beta4.js', 'settings-panel.js', 'src/runtime/settings-ext-beta4.js',
  ].map(upstreamAsset).join('\n;\n');
  const upstreamStyle = settingsComparisonPath && upstreamAsset('style.css');
  const server = createServer((request, response) => {
    if (upstreamSettings && request.url === '/reference.js') {
      response.setHeader('Content-Type', 'text/javascript; charset=UTF-8');
      return response.end(upstreamSettings);
    }
    if (upstreamStyle && request.url === '/reference-settings') {
      response.setHeader('Content-Type', 'text/html; charset=UTF-8');
      response.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:");
      return response.end(`<!doctype html><html data-ag-cs-style="1" data-ag-cs-theme="dark" class="dark" lang="en">
        <style>${upstreamStyle}
          body{font:14px system-ui;margin:0;padding:20px;color:#dfe5f4;background:#12141b}
          [role="dialog"]{max-width:720px;margin:auto}
          h2{margin:0 0 12px}
        </style>
        <div role="dialog"><div class="p-6"><h2 data-prism-anchor="appearance">Appearance</h2><div class="space-y-2"></div></div></div>
        <script src="/reference.js"></script>
        <script>
          const panel = window.__agPrismSettingsPanel;
          const i18n = window.__agCsI18nCore;
          const config = panel.getDefaultSettingsPatch();
          panel.mountOrSyncSettingsSection({
            version:'1.0.9-beta.2', getLang: () => i18n.normalizeLanguage(config.language === 'auto' ? navigator.language : config.language, 'en'),
            i18nCore: i18n, isZh: lang => lang.startsWith('zh'),
            uiText: lang => window.__agCsLocales.getUiStrings(lang), getConfig: () => config,
            resolveSettingRowActiveValue: (name, lang) => name === 'language' ? lang : config[name], formatSettingsSummary: () => '',
            getThoughtTranslateMode: () => 'off', saveSetting: (name, value) => { config[name] = value; },
            saveSettingsBatch: patch => Object.assign(config, patch), handledGroupClicks: new WeakSet(),
            runGuardedMut: operation => operation(), lazyFold: false,
          });
          const heading = document.querySelector('.ag-cs-settings-fold-head');
          if (heading?.getAttribute('aria-expanded') === 'false') heading.click();
        </script></html>`);
    }
    const script = request.url === '/bundle.js';
    response.setHeader('Content-Type', script ? 'text/javascript; charset=UTF-8' : 'text/html; charset=UTF-8');
    const url = new URL(request.url, 'http://localhost');
    if (!script) response.setHeader('Content-Security-Policy',
      "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob: data:; frame-src 'self'; worker-src blob:; connect-src 'self' blob:");
    if (url.pathname !== '/native-frame') return response.end(script ? bundle : html);
    const theme = url.searchParams.get('light') === '1' ? 'light' : 'dark';
    const maximized = url.searchParams.get('max') === '1';
    const prism = url.searchParams.get('prism') === '1';
    response.end(`<!doctype html><html data-theme="${theme}" data-codex-os="darwin" data-codex-window-chrome="native">
      <style>
        html,body{margin:0;height:100%}
        [data-app-shell-frame]{position:absolute;inset:0;overflow:hidden;border-radius:${maximized ? 0 : 14}px;
          background:var(--app-shell-page-window-fill);--app-shell-page-window-fill:${theme === 'light' ? '#f0f1f4cc' : '#1e1f22cc'}}
        main{position:absolute;inset:45px 14px 14px 54px}
      </style>
      <div data-app-shell-frame data-app-shell-page-sidebar><main data-app-shell-main-surface></main></div>
      <script>
        if (!${prism}) document.getElementById('prism-codex-style')?.remove();
        requestAnimationFrame(() => {
          const frame = getComputedStyle(document.querySelector('[data-app-shell-frame]'));
          window.nativeFrameFirstPaint = {
            root: getComputedStyle(document.documentElement).backgroundColor,
            fill: frame.backgroundColor, radius: frame.borderRadius,
          };
        });
      </script></html>`);
  });
  t.after(() => server.close());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const profile = mkdtempSync(join(tmpdir(), 'prism-creating-chat-'));
  const startBrowser = () => spawn(chromium, [
    '--headless=new', '--disable-background-networking', '--no-first-run',
    '--window-size=1160,760', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: 'ignore' });
  let browser = startBrowser();
  t.after(async () => {
    if (browser.exitCode === null && browser.signalCode === null) {
      browser.kill();
      await new Promise(resolve => browser.once('close', resolve));
    }
    rmSync(profile, { recursive: true, force: true });
  });
  const marker = join(profile, 'DevToolsActivePort');
  let nextId = 0;
  const pending = new Map();
  async function connectPage() {
    let port;
    const startupDeadline = performance.now() + 12_000;
    while (!port && performance.now() < startupDeadline) {
      const value = existsSync(marker) ? readFileSync(marker, 'utf8') : '';
      port = value.match(/^([1-9][0-9]*)\n\/devtools\/browser\//)?.[1];
      if (!port) await delay(25);
    }
    assert.ok(port, 'Chromium published its DevTools port');
    const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    const socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      pending.get(message.id)?.(message);
      pending.delete(message.id);
    };
    return socket;
  }
  let socket = await connectPage();
  t.after(() => socket.close());
  async function send(method, params) {
    const id = ++nextId;
    const result = await new Promise(resolve => {
      pending.set(id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
    assert.equal(result.error, undefined, method);
    assert.equal(result.result?.exceptionDetails, undefined, method);
    return result.result;
  }
  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return result.result.value;
  }
  const mountBundle = (windowExpression = 'window') => evaluate(`new Promise((resolve, reject) => {
    const doc = (${windowExpression}).document;
    const script = doc.createElement('script');
    script.onload = resolve; script.onerror = reject; script.src = '/bundle.js';
    doc.head.append(script);
  })`);
  async function pixels(x, y, width, height) {
    const shot = await send('Page.captureScreenshot', {
      format: 'png', clip: { x, y, width, height, scale: 1 },
    });
    return evaluate(`new Promise((resolve, reject) => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => {
        const context = document.createElement('canvas').getContext('2d');
        context.drawImage(image, 0, 0);
        resolve([...context.getImageData(0, 0, ${width}, ${height}).data]);
      };
      image.src = 'data:image/png;base64,${shot.data}';
    })`);
  }
  const footerPixel = async () => pixels(32, await evaluate('innerHeight - 8'), 1, 1);
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: [settings, style, preload].join('\n;\n') });
  await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port + '/' });
  await evaluate('document.readyState === "complete" || new Promise(resolve => addEventListener("load", () => resolve(true), {once:true}))');
  await delay(70);
  await evaluate("window.rendererErrors = []; window.addEventListener('error', event => rendererErrors.push(event.message))");
  await mountBundle();
  assert.equal(await evaluate('Boolean(window.__codexPrism)'), true, JSON.stringify(await evaluate('rendererErrors')));
  await t.test('promoting a pending turn leaves the native transcript height and bottom position intact', async () => {
    const result = await evaluate(`(async () => {
      const scroll = document.createElement('div');
      scroll.style.cssText = 'height:120px;overflow:auto;font:14px/20px system-ui';
      const transcript = document.createElement('div');
      const turn = document.createElement('div');
      turn.textContent = Array(20).fill('Test reply').join('\u00a0\u00a0 ');
      turn.style.width = '180px';
      transcript.append(turn);
      scroll.append(transcript);
      document.body.append(scroll);
      try {
        scroll.scrollTop = scroll.scrollHeight;
        const before = {height:scroll.scrollHeight, top:scroll.scrollTop, text:getComputedStyle(turn).lineHeight};
        turn.dataset.turnResponse = '';
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const after = {height:scroll.scrollHeight, top:scroll.scrollTop, text:getComputedStyle(turn).lineHeight};
        return {before, after};
      } finally { scroll.remove(); }
    })()`);
    assert.deepEqual(result.after, result.before);
  });
  await t.test('messages and composer placeholders stay readable across palettes', async () => {
    const samples = await evaluate(`(() => {
      const iframe = document.createElement('iframe');
      iframe.hidden = true;
      document.body.append(iframe);
      const doc = iframe.contentDocument;
      const style = doc.createElement('style');
      style.textContent = ${JSON.stringify(css)} + \`
        html { --color-text-user-message: #fff; --color-text: #fff; }
        [data-markdown-text-style] { color: var(--color-text); }
        [data-markdown-text-tone="user-message"] { color: var(--color-text-user-message); }
        .native-placeholder::before { color: #ffffff80; opacity: .5; }
      \`;
      doc.head.append(style);
      const bubble = doc.createElement('div');
      bubble.setAttribute('data-user-message-bubble', '');
      const markdown = doc.createElement('div');
      markdown.setAttribute('data-markdown-text-tone', 'user-message');
      bubble.append(markdown);
      const response = doc.createElement('section');
      response.setAttribute('data-turn-response', '');
      const assistant = doc.createElement('div');
      assistant.setAttribute('data-markdown-text-style', 'prose');
      response.append(assistant);
      const composer = doc.createElement('div');
      composer.setAttribute('data-composer-body', '');
      const editor = doc.createElement('div');
      editor.setAttribute('contenteditable', 'true');
      editor.setAttribute('role', 'textbox');
      const placeholder = doc.createElement('p');
      placeholder.className = 'native-placeholder';
      placeholder.setAttribute('data-empty-paragraph', '');
      placeholder.setAttribute('data-placeholder', 'Describe a task');
      editor.append(placeholder);
      composer.append(editor);
      doc.body.append(bubble, response, composer);
      doc.documentElement.dataset.prismCodexComposerStyle = 'true';
      const computed = (el, pseudo) => iframe.contentWindow.getComputedStyle(el, pseudo);
      const ctx = doc.createElement('canvas').getContext('2d');
      const brightness = (color, backdrop = 'white') => {
        ctx.clearRect(0, 0, 1, 1);
        for (const fill of [backdrop, color]) {
          ctx.fillStyle = fill;
          ctx.fillRect(0, 0, 1, 1);
        }
        const linear = n => n / 255 <= .04045 ? n / 255 / 12.92 : ((n / 255 + .055) / 1.055) ** 2.4;
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        return .2126 * linear(r) + .7152 * linear(g) + .0722 * linear(b);
      };
      const ratio = (fg, bg) => (Math.max(bg, fg) + .05) / (Math.min(bg, fg) + .05);
      const results = [];
      for (const theme of ['crystal', 'alabaster', 'obsidian', 'warm']) {
        doc.documentElement.dataset.prismCodex = theme;
        doc.documentElement.dataset.agCsTheme = ['crystal', 'alabaster'].includes(theme) ? 'light' : 'dark';
        const base = computed(bubble).getPropertyValue('--prism-content').trim();
        const card = computed(bubble).getPropertyValue('--prism-card').trim();
        const hint = computed(placeholder, '::before');
        results.push({ scene: theme + ' assistant', contrast: ratio(brightness(computed(assistant).color), brightness(base)) });
        results.push({ scene: theme + ' composer', contrast: ratio(brightness(computed(editor).color), brightness(card)) });
        results.push({ scene: theme + ' placeholder', contrast: ratio(brightness(hint.color, card), brightness(card)), opacity: hint.opacity });
        const fg = brightness(computed(markdown).color);
        doc.documentElement.dataset.agPrismWallpaper = 'off';
        const normalBubble = computed(bubble).backgroundColor;
        results.push({ scene: theme + ' user message without wallpaper', contrast: ratio(fg, brightness(normalBubble, base)) });
        doc.documentElement.dataset.agPrismWallpaper = 'on';
        const wallpaperBubble = computed(bubble).backgroundColor;
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = wallpaperBubble;
        ctx.fillRect(0, 0, 1, 1);
        const wallpaperAlpha = ctx.getImageData(0, 0, 1, 1).data[3] / 255;
        for (const backdrop of ['black', 'white']) {
          results.push({
            scene: theme + ' user message over ' + backdrop,
            contrast: ratio(fg, brightness(wallpaperBubble, backdrop)),
            wallpaperAlpha,
          });
        }
        doc.documentElement.dataset.agPrismWallpaper = 'off';
      }
      iframe.remove();
      return results;
    })()`);
    for (const { scene, contrast, opacity, wallpaperAlpha } of samples) {
      assert.ok(contrast >= 4.5, `${scene}: contrast ${contrast.toFixed(2)}`);
      if (opacity !== undefined) assert.equal(opacity, '1', `${scene} has no additional alpha reduction`);
      if (wallpaperAlpha !== undefined) {
        assert.ok(Math.abs(wallpaperAlpha - .8) <= 1 / 255, `${scene}: bubble alpha ${wallpaperAlpha}`);
      }
    }
  });
  await t.test('session replies reuse a current host and reject late data during a click', async () => {
    const timings = await evaluate(`(async () => {
      const first = '11111111-2222-4333-8444-555555555555';
      const next = '22222222-2222-4333-8444-555555555555';
      const prism = window.__codexPrism;
      fixture.scene('conversation');
      prism.refresh();
      const count = Element.prototype.getBoundingClientRect;
      let editorReads = 0;
      Element.prototype.getBoundingClientRect = function () {
        if (this.matches('[data-composer-body] [contenteditable="true"]')) editorReads++;
        return count.call(this);
      };
      const row = document.querySelector('[data-app-action-sidebar-thread-row]');
      const switchChat = () => {
        const marker = document.querySelector('[data-above-composer-conversation-id]');
        marker.setAttribute('data-above-composer-conversation-id', next);
        row.setAttribute('data-app-action-sidebar-thread-id', 'local:device-scope-1:' + next);
        row.setAttribute('data-app-action-sidebar-thread-selected', 'true');
      };
      row.addEventListener('click', switchChat, { once: true });
      const originalId = row.getAttribute('data-app-action-sidebar-thread-id');
      const selected = row.getAttribute('data-app-action-sidebar-thread-selected');
      try {
        const accepted = Array.from({ length: 8 }, () => prism.update(first, null)).every(Boolean);
        const polled = Array.from({ length: 60 }, () => prism.currentConversation()).every(id => id === first);
        const idleReads = editorReads;
        row.click();
        const stale = prism.update(first, null);
        const readsAfterSwitch = editorReads;
        const current = prism.update(next, { fill: .12, window: 1000, used: 120, limits: [] });
        const last = '33333333-2222-4333-8444-555555555555';
        document.querySelector('[data-above-composer-conversation-id]').setAttribute('data-above-composer-conversation-id', last);
        row.setAttribute('data-app-action-sidebar-thread-id', 'local:' + last);
        const secondStale = !prism.update(next, null);
        const lastAccepted = prism.update(last, { fill: .37, window: 1000, used: 370, limits: [] });
        const beforeFrame = prism.status().percent;
        const repeatReads = editorReads - readsAfterSwitch;
        await new Promise(resolve => requestAnimationFrame(resolve));
        return { accepted, polled, idleReads, stale, current, secondStale, lastAccepted, beforeFrame,
          afterFrame: prism.status().percent, switchReads: readsAfterSwitch - idleReads, repeatReads };
      } finally {
        Element.prototype.getBoundingClientRect = count;
        row.setAttribute('data-app-action-sidebar-thread-id', originalId);
        row.setAttribute('data-app-action-sidebar-thread-selected', selected);
        fixture.scene('conversation');
        prism.refresh();
      }
    })()`);
    assert.deepEqual(timings, { accepted: true, polled: true, idleReads: 0, stale: false, current: true,
      secondStale: true, lastAccepted: true, beforeFrame: null, afterFrame: 37, switchReads: 0, repeatReads: 0 });
  });
  await t.test('cached pages switch between a local conversation and Dot without mounting the home dashboard', async () => {
    const result = await evaluate(`(async () => {
      const prism = window.__codexPrism;
      fixture.scene('conversation');
      const local = document.querySelector('[data-includes-composer]');
      local.dataset.appShellActivePage = 'true';
      const id = prism.refresh();
      const dot = document.createElement('div');
      dot.dataset.includesComposer = 'true';
      dot.dataset.appShellActivePage = 'false';
      const composer = document.createElement('div');
      composer.setAttribute('data-codex-composer-root', '');
      composer.setAttribute('data-dot-composer', 'demo');
      const box = document.createElement('div');
      box.setAttribute('data-composer-body', '');
      const editor = document.createElement('div');
      editor.setAttribute('role', 'textbox');
      editor.contentEditable = 'true';
      editor.textContent = 'draft';
      box.append(editor);
      composer.append(box);
      dot.append(composer);
      local.after(dot);
      const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      try {
        await frame();
        local.dataset.appShellActivePage = 'false';
        dot.dataset.appShellActivePage = 'true';
        await frame();
        const status = prism.status();
        const rejected = !prism.update(id, { fill: .5, window: 100, used: 50, limits: [] });
        const retained = local.dataset.prismCodexSurface;
        dot.dataset.appShellActivePage = 'false';
        local.dataset.appShellActivePage = 'true';
        await frame();
        return [status.view, status.homeStudio, status.originalBar, rejected, retained, prism.currentConversation() === id];
      } finally {
        fixture.scene('conversation');
        prism.refresh();
      }
    })()`);
    assert.deepEqual(result, ['conversation', false, false, true, 'conversation', true]);
  });
  await t.test('restored large draft stays legible at the composer scroll edge', async () => {
    await evaluate(`(() => {
      const native = document.createElement('style');
      native.id = 'fixture-draft-fade';
      native.textContent = ':where(.vertical-scroll-fade-mask) { mask-image: linear-gradient(#000 calc(100% - 20px), transparent); }';
      document.head.append(native);
    })()`);
    try {
      for (const theme of ['dark', 'light']) {
        await evaluate(`document.documentElement.dataset.theme = '${theme}'; fixture.scene('conversation'); window.__codexPrism.refresh()`);
        await evaluate("fixture.scene('home'); window.__codexPrism.refresh()");
        const area = await evaluate(`(() => {
          fixture.scene('conversation');
          const layout = document.querySelector('[data-composer-input-layout]');
          const editor = layout.querySelector('[contenteditable="true"]');
          layout.classList.add('vertical-scroll-fade-mask');
          Object.assign(layout.style, { height:'52px', overflowY:'auto' });
          Object.assign(editor.style, { height:'110px', fontSize:'32px', lineHeight:'36px', position:'relative' });
          const draft = document.createElement('div');
          draft.textContent = 'Draft with large text';
          const ink = document.createElement('span');
          Object.assign(ink.style, { position:'absolute', left:'25px', width:'10px', top:'106px', height:'4px', background:'#f0f' });
          editor.replaceChildren(draft, ink);
          window.__codexPrism.refresh();
          layout.scrollTop = layout.scrollHeight;
          const r = layout.getBoundingClientRect();
          return [Math.floor(r.left + 29), Math.floor(r.bottom - 2), layout.scrollTop];
        })()`);
        assert.ok(area[2] > 0, 'the draft scrolls inside the existing composer height');
        assert.deepEqual(await pixels(area[0], area[1], 1, 1), [255, 0, 255, 255],
          `large draft paint stays opaque at the scroll edge in ${theme}`);
        await evaluate(`document.querySelector('[data-prism-codex-composer]').removeAttribute('data-prism-codex-composer')`);
        const nativePixel = await pixels(area[0], area[1], 1, 1);
        assert.notDeepEqual(nativePixel, [255, 0, 255, 255], 'the native scroll fade still applies outside the Prism composer');
      }
    } finally {
      await evaluate(`document.getElementById('fixture-draft-fade').remove(); document.documentElement.dataset.theme = 'dark'; fixture.scene('conversation'); window.__codexPrism.refresh()`);
    }
  });
  const wallpaperDefaults = `window.__agPrismWallpaper.bridge.getConfig().then(({config}) => [
    config.opacity, config.blurPx, config.dimOverlay, config.convOverlay, config.fullWindow, config.pauseOnBlur
  ])`;
  assert.deepEqual(await evaluate(wallpaperDefaults), [.48, 3, .15, .35, true, true],
    'a fresh profile uses the Codex wallpaper defaults');
  await evaluate('fixture.scene("waiting-without-composer")');
  await delay(110);
  await evaluate('fixture.scene("waiting")');
  await delay(1350);
  const widthAtCreation = await evaluate('innerWidth');
  const footerYAtCreation = await evaluate('innerHeight - 8');
  const waitingPixels = [];
  for (const x of [32, Math.floor(widthAtCreation / 2), widthAtCreation - 32]) {
    waitingPixels.push(await pixels(x, footerYAtCreation, 1, 1));
  }
  await evaluate('document.documentElement.setAttribute("data-theme", "light")');
  await delay(175);
  await evaluate('fixture.scene("conversation")');
  await delay(175);
  await evaluate('document.documentElement.setAttribute("data-theme", "dark"); fixture.scene("home")');
  await delay(100);
  for (let i = 0; i < 2; i++) {
    await evaluate('fixture.scene("waiting")');
    await delay(135);
    await evaluate('fixture.scene("conversation")');
    await delay(100);
  }
  const samples = await evaluate('fixture.frames');
  const waiting = samples.filter(frame => frame.phase === 'waiting');
  const settled = samples.filter(frame => frame.phase === 'conversation');
  const shellOnly = samples.filter(frame => frame.phase === 'waiting-without-composer');
  assert.ok(waiting.length > 8 && settled.length > 1 && shellOnly.length > 0,
    `all route phases were painted (${waiting.length}/${settled.length}/${shellOnly.length})`);
  assert.ok(samples[0].gradient, 'new window presents the Prism composer before the adapter mounts');
  assert.equal(samples[0].radius, '22px', 'the home editor paints the native balance radius before the adapter mounts');
  assert.ok(waiting.some(frame => frame.theme === 'crystal'), 'theme changes while chat creation is pending');
  t.diagnostic('Waiting footer pixels RGBA ' + waitingPixels.map(pixel => pixel.join('/')).join(' | '));
  assert.ok(waitingPixels.every(pixel => pixel[3] === 255 && pixel.slice(0,3).join() !== '25,25,25'),
    'the left, center and right compositor samples show the theme beneath the waiting footer');
  assert.deepEqual(new Set(waiting.map(frame => frame.fill)), new Set(['rgba(0, 0, 0, 0)']), 'unshifted pending footer never paints the native solid band');
  assert.ok(waiting.every(frame => frame.fade === 'none' && frame.gradient), 'pending footer and composer keep the Prism treatment');
  assert.ok(shellOnly.every(frame => frame.surface === 'rgb(14, 14, 17)'), 'the waiting route keeps its base before it receives a composer');
  assert.ok(waiting.some(frame => frame.view === 'conversation'),
    'pending conversation is mounted with the conversation visuals ' + JSON.stringify(await evaluate('rendererErrors')));
  assert.ok(settled.every(frame => frame.fill === 'rgba(0, 0, 0, 0)' && frame.gradient), 'committed conversations retain their footer and composer styling');

  const readSidebar = `[...document.querySelectorAll('[data-app-action-sidebar-thread-row]')].map(row => {
    const spinner = row.querySelector('[data-loading-indicator]');
    return spinner ? [getComputedStyle(spinner, '::before').animationName,
      getComputedStyle(spinner.querySelector('svg')).animationName] : null;
  })`;
  assert.deepEqual(await evaluate(readSidebar), [null, null], 'selected and idle rows have no answering animation');
  await evaluate('fixture.sidebarRunning("two", true)');
  const answering = ['ag-cs-orbit-spin', 'prism-sidebar-state-breathe'];
  assert.deepEqual(await evaluate(readSidebar), [null, answering], 'the background conversation gets its own orbit and breathing dot');
  const orbit = `getComputedStyle(document.querySelector('[data-loading-indicator]'), '::before').transform`;
  const angle = await evaluate(orbit);
  await delay(100);
  assert.notEqual(await evaluate(orbit), angle, 'the running row paints successive orbit positions');
  await evaluate(`document.querySelector('[data-app-action-sidebar-thread-id="example-one"]').dataset.appActionSidebarThreadSelected = 'false';
    document.querySelector('[data-app-action-sidebar-thread-id="example-two"]').dataset.appActionSidebarThreadSelected = 'true';
    const oldSidebar = document.querySelector('aside');
    oldSidebar.replaceWith(oldSidebar.cloneNode(true));`);
  assert.deepEqual(await evaluate(readSidebar), [null, answering], 'selection and sidebar remount keep the actual running row');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  assert.deepEqual(await evaluate(readSidebar), [null, ['none', 'none']], 'reduced motion preserves an unmoving running marker');
  await send('Emulation.setEmulatedMedia', { features: [] });
  await evaluate('fixture.sidebarRunning("one", true); fixture.sidebarRunning("two", false)');
  assert.deepEqual(await evaluate(readSidebar), [answering, null], 'finishing one conversation does not stop a different one');
  await evaluate('fixture.sidebarRunning("one", false)');
  assert.deepEqual(await evaluate(readSidebar), [null, null], 'cancelling removes the running marker');

  const sidebarPalettes = await evaluate(`(async function () {
    await new Promise(resolve => requestAnimationFrame(resolve));
    const html = document.documentElement;
    const previousPalette = html.dataset.prismCodex;
    const row = document.querySelector('[data-app-action-sidebar-thread-selected="true"]');
    const bar = () => getComputedStyle(row, '::after').backgroundImage;
    const wash = () => getComputedStyle(row).backgroundImage;
    const result = [];
    try {
      for (const palette of ['crystal', 'alabaster', 'obsidian', 'warm']) {
        html.dataset.prismCodex = palette;
        const idle = bar();
        const idleWash = wash();
        fixture.sidebarRunning('two', true);
        await Promise.resolve();
        const spinner = row.querySelector('[data-loading-indicator]');
        const core = getComputedStyle(spinner, '::after').backgroundColor;
        const dot = getComputedStyle(spinner.querySelector('svg')).backgroundColor;
        const ring = getComputedStyle(spinner, '::before').backgroundImage;
        const running = bar();
        const runningWash = wash();
        fixture.sidebarRunning('two', false);
        await Promise.resolve();
        result.push({ core, dot, ring, idle, running, idleWash, runningWash, cleared: bar() === idle && wash() === idleWash });
      }
      return result;
    } finally {
      html.dataset.prismCodex = previousPalette;
      fixture.sidebarRunning('two', false);
    }
  })()`);
  for (const [index, [core, dot, ring]] of [
    ['rgb(255, 255, 255)', 'rgb(37, 99, 235)', 'rgb(124, 58, 237)'],
    ['rgb(255, 255, 255)', 'rgb(194, 89, 52)', 'rgb(154, 52, 18)'],
    ['rgb(15, 19, 29)', 'rgb(220, 238, 255)', 'rgb(27, 73, 178)'],
    ['rgb(25, 23, 21)', 'rgb(252, 232, 220)', 'rgb(140, 63, 39)'],
  ].entries()) {
    const sample = sidebarPalettes[index];
    assert.deepEqual([sample.core, sample.dot, sample.cleared], [core, dot, true]);
    assert.ok(sample.ring.includes(ring));
    assert.notEqual(sample.running, sample.idle);
    assert.notEqual(sample.runningWash, sample.idleWash);
    const runningTip = ['rgb(217, 119, 6)', 'rgb(217, 119, 6)', 'rgb(251, 188, 4)', 'rgb(246, 189, 96)'][index];
    assert.ok(sample.running.includes(runningTip));
  }

  const effortAnimation = `(() => {
    const range = document.querySelector('.Range-CJS9gM');
    return range.getAnimations({subtree:true}).find(a => a.animationName === 'prism-effort-stars');
  })()`;
  const readEffort = `(() => {
    const animation = ${effortAnimation};
    return animation ? animation.effect.getTiming().duration / animation.playbackRate / 1000 : null;
  })()`;
  const selectEffort = async (tier, expected) => {
    await evaluate(`main.querySelector('[data-selected-reasoning-effort]').setAttribute('data-selected-reasoning-effort', ${JSON.stringify(tier)})`);
    let value;
    for (let attempt = 0; attempt < 48; attempt++) {
      await delay(16);
      value = await evaluate(readEffort);
      if (expected === null ? value === null : Number.isFinite(value) && Math.abs(value - expected) < .01) return value;
    }
    return value;
  };
  await evaluate('fixture.effortMenu()');
  assert.equal(await evaluate("getComputedStyle(document.getElementById('effort-menu')).borderRadius"), '13px');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('[data-model-picker-view]')).borderRadius"), '0px');
  const highlights = await evaluate(`(() => {
    const slider = document.querySelector('[data-model-picker-power-slider]');
    const control = document.createElement('div');
    control.setAttribute('role', 'menuitem');
    control.setAttribute('data-highlighted', '');
    control.setAttribute('data-reasoning-slider', 'true');
    const item = control.cloneNode();
    item.removeAttribute('data-reasoning-slider');
    slider.append(control);
    slider.parentElement.append(item);
    return [control, item].map(el => getComputedStyle(el).backgroundColor);
  })()`);
  assert.equal(highlights[0], 'rgba(0, 0, 0, 0)', 'focus must not tint the reasoning track');
  assert.notEqual(highlights[1], highlights[0], 'other model items keep their highlight');
  const menuOpacity = await evaluate(`(() => {
    const menu = document.getElementById('effort-menu');
    menu.style.opacity = '0.25';
    menu.dataset.state = 'open';
    const open = getComputedStyle(menu).opacity;
    menu.dataset.state = 'closed';
    const closed = getComputedStyle(menu).opacity;
    delete menu.dataset.state;
    menu.style.removeProperty('opacity');
    return [open, closed];
  })()`);
  assert.deepEqual(menuOpacity, ['1', '0.25'], 'only the open model menu overrides the host fade');
  const periods = [8.6, 7.2, 5.6, 3.4, 2.25, 1.8, 1.5, 1.25];
  const levels = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'persistent'];
  for (let i = 0; i < levels.length; i++) {
    const actual = await selectEffort(levels[i], periods[i]);
    assert.ok(Number.isFinite(actual) && Math.abs(actual - periods[i]) < .01, levels[i] + ' uses its own star drift speed');
  }
  await evaluate(`window.previousDrift = ${effortAnimation}; true`);
  assert.ok(Math.abs(await selectEffort('low', 7.2) - 7.2) < .01);
  assert.equal(await evaluate(`previousDrift === ${effortAnimation}`), true, 'switching speed preserves the phase of the same animation');
  assert.equal(await selectEffort('none', null), null, 'None stops the star pattern');
  assert.ok(Math.abs(await selectEffort('high', 3.4) - 3.4) < .01, 'switching back restores the correct speed');
  await evaluate('fixture.effortMenu()');
  await delay(90);
  assert.ok(Math.abs(await evaluate(readEffort) - 3.4) < .01, 'the reopened menu uses the current committed tier');
  await evaluate('document.querySelector("[data-model-picker-power-slider] [data-reduced-motion]").setAttribute("data-reduced-motion","true")');
  assert.equal(await evaluate(readEffort), null, 'the native reduced-motion setting disables the drift');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await evaluate('fixture.effortMenu()');
  assert.equal(await evaluate(readEffort), null, 'system reduced motion also disables drift on remount');
  await send('Emulation.setEmulatedMedia', { features: [] });
  await delay(90);
  assert.ok(Math.abs(await evaluate(readEffort) - 3.4) < .01, 'normal motion resumes at the selected tier');
  await evaluate('document.getElementById("effort-menu").remove()');

  const context = `document.querySelector('[data-ag-prism-pulse-bar]')?.shadowRoot?.querySelector('button[data-card="context"]')`;
  const cache = `(${context}).getRootNode().querySelector('[data-card="cache"]')`;
  const card = `document.querySelector('[data-ag-prism-pulse-bar]')?.shadowRoot?.getElementById('context-card')`;
  const getWidth = () => evaluate(`(${context}).getBoundingClientRect().width`);
  const down = async expression => {
    const point = await evaluate(`(() => { const r = (${expression}).getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
    return point;
  };
  const up = point => send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
  const click = async expression => up(await down(expression));
  const key = async (name, code) => {
    const keyboardCode = name === ' ' ? 'Space' : name;
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: keyboardCode, windowsVirtualKeyCode: code });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: keyboardCode, windowsVirtualKeyCode: code });
  };
  const reportZeroUsage = () => evaluate(`(() => {
    const prism = window.__codexPrism;
    prism.update(prism.currentConversation(), { fill: 0, window: 475000, used: 0, limits: [] });
  })()`);
  await reportZeroUsage();
  await waitFor(`(${context})?.getClientRects().length > 0`, 'a reported zero is displayed');
  assert.equal(await evaluate(`(${context}).querySelector('#context-percent').textContent`), '0%');
  const position = await evaluate(`(() => { const r = (${context}).getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...position });
  await delay(260);
  assert.equal(await evaluate(`(${card}).hidden`), true, 'hovering the context button never opens the detail');
  assert.equal(await evaluate('document.querySelector(\'[role="img"].text-codex-description\').getClientRects().length'), 0, 'only the Prism context entrance is visible');
  const hasOnlyRing = `(() => {
    const button = (${context});
    const ring = button.querySelector('#context-ring');
    const style = getComputedStyle(ring);
    return ring.getBoundingClientRect().width === 11 && style.borderRadius === '50%' &&
      style.backgroundImage.includes('conic-gradient') &&
      [...button.querySelectorAll('.prism-context-meter,.chip-minibar,.pv-cb')].every(node => !node.getClientRects().length);
  })()`;
  const footerStats = `(() => {
    const host = (${context}).getRootNode().host;
    const model = document.querySelector('button[data-selected-reasoning-effort]');
    const visible = [...host.shadowRoot.querySelectorAll('.bar > button[data-card]')]
      .filter(button => button.getBoundingClientRect().width && getComputedStyle(button).opacity !== '0');
    return { chips:visible.map(button => button.dataset.card),
      beforeModel:host.nextElementSibling?.contains(model) && host.getBoundingClientRect().right <= model.getBoundingClientRect().left };
  })()`;
  assert.deepEqual(await evaluate(footerStats), { chips:['cache', 'context'], beforeModel:true },
    'only cache and context are visible immediately to the left of the native model');
  assert.equal(await evaluate(hasOnlyRing), true, 'the original circular context indicator is the only meter');
  await t.test('94% context ring keeps an even stroke and a transparent center', async () => {
    const ring = `(${context}).querySelector('#context-ring')`;
    const position = await evaluate(`(() => {
      const ring = ${ring};
      ring.style.setProperty('--used-angle', '338deg');
      ring.style.setProperty('--pv-tint', '#f59e0b');
      const bounds = ring.getBoundingClientRect();
      return { x:Math.round(bounds.x), y:Math.round(bounds.y) };
    })()`);
    try {
      const ringPixels = await pixels(position.x, position.y, 11, 11);
      const pixelAt = (x, y) => ringPixels.slice((y * 11 + x) * 4, (y * 11 + x + 1) * 4);
      await evaluate(`${ring}.style.visibility = 'hidden'`);
      const buttonPixel = await pixels(position.x + 5, position.y + 5, 1, 1);
      assert.deepEqual(pixelAt(5, 5), buttonPixel, 'the center lets the button surface show through');
      for (const [x, y] of [[9, 5], [5, 9], [1, 5]]) {
        assert.deepEqual(pixelAt(x, y), [245, 158, 11, 255], 'the progress stroke paints evenly around the ring');
      }
      assert.equal(await evaluate(`getComputedStyle(${ring}, '::after').content`), 'none');
    } finally {
      await evaluate(`(${ring}).style.removeProperty('visibility');
        (${ring}).style.removeProperty('--pv-tint');
        (${ring}).style.setProperty('--used-angle', '0deg');`);
    }
  });
  await t.test('typing and send finish before Prism mascot and toolbar work', async () => {
    const metrics = await evaluate(`(async () => {
      const editor = document.querySelector('[data-prism-codex-composer] [contenteditable="true"]');
      const rig = fixturePetStage;
      const onType = rig.onUserType;
      const trailing = document.querySelector('[data-composer-trailing-controls]');
      const query = trailing.querySelector;
      const stop = document.createElement('button');
      let typing = 0, modelReads = 0;
      rig.onUserType = tail => { typing++; return onType(tail); };
      trailing.querySelector = function (selector) {
        if (selector.includes('data-selected-reasoning-effort')) modelReads++;
        return query.call(this, selector);
      };
      try {
        editor.focus();
        for (const data of ['a', '!']) editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data }));
        const typingInInput = typing;
        const send = document.createElement('button');
        send.addEventListener('click', () => {
          stop.setAttribute('aria-label', 'Stop');
          trailing.append(stop);
        }, { once: true });
        send.click();
        const nativeSendVisible = stop.isConnected;
        for (let i = 0; i < 5; i++) {
          stop.setAttribute('aria-label', i % 2 === 0 ? '停止' : 'Stop');
          await Promise.resolve();
        }
        const beforePaint = modelReads;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return { typingInInput, typing, nativeSendVisible, beforePaint, modelReads,
          stopStyled: stop.hasAttribute('data-prism-codex-stop') };
      } finally {
        rig.onUserType = onType;
        delete trailing.querySelector;
        stop.remove();
      }
    })()`);
    assert.equal(metrics.nativeSendVisible, true);
    assert.equal(metrics.typingInInput, 0, JSON.stringify(metrics));
    assert.equal(metrics.typing, 1, 'the pet reacts once to a burst in the same frame');
    assert.equal(metrics.beforePaint, 0, 'toolbar changes are batched outside the send microtasks');
    assert.ok(metrics.modelReads <= 1 && metrics.stopStyled, JSON.stringify(metrics));
  });
  await t.test('Enter sends and queues without scanning the conversation for caret nodes', async () => {
    await evaluate(`(() => {
      const editor = document.querySelector('[data-prism-codex-composer] [contenteditable="true"]');
      const history = document.createElement('section');
      history.hidden = true;
      for (let i = 0; i < 550; i++) history.append(document.createElement('article'));
      document.body.append(history);
      const controller = new AbortController();
      const originalQuery = document.querySelectorAll;
      const results = { sends: 0, queued: 0, scans: 0 };
      document.querySelectorAll = function (selector) {
        if (/smooth-caret|caret-host|contenteditable/.test(selector)) results.scans++;
        return originalQuery.call(this, selector);
      };
      editor.addEventListener('keydown', event => {
        if (!event.isTrusted || event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
        event.preventDefault();
        if (results.sends) results.queued++;
        else results.sends++;
        editor.blur();
        editor.focus();
      }, { signal: controller.signal });
      window.enterFixture = { results, cleanup() {
        controller.abort();
        delete document.querySelectorAll;
        history.remove();
        delete window.enterFixture;
      } };
      editor.focus();
    })()`);
    try {
      const nextFrame = () => evaluate('new Promise(resolve => requestAnimationFrame(resolve))');
      await nextFrame();
      await evaluate(`(() => {
        enterFixture.caret = document.querySelector('.ag-cs-smooth-caret[data-ag-cs-caret-visible="1"]');
        enterFixture.results.scans = 0;
      })()`);
      assert.equal(await evaluate(`document.activeElement?.matches('[data-ag-cs-smooth-caret="1"]')`), true);
      for (let index = 0; index < 4; index++) {
        await key('Enter', 13);
        await nextFrame();
        assert.equal(await evaluate(`enterFixture.caret?.isConnected &&
          enterFixture.caret.getAttribute('data-ag-cs-caret-visible') === '1'`), true, 'queue refocus reuses the visible caret');
      }
      assert.deepEqual(await evaluate('enterFixture.results'), { sends: 1, queued: 3, scans: 0 });
      assert.equal(await evaluate(`document.activeElement?.matches('[data-ag-cs-smooth-caret="1"]')`), true);
    } finally {
      await evaluate('enterFixture.cleanup()');
    }
  });
  const petCanvases = `(() => [...document.querySelectorAll('[data-prism-codex-pets] .ag-v2-mascot-canvas')]
    .map(canvas => [canvas.getBoundingClientRect().width, canvas.getBoundingClientRect().height, canvas.width, canvas.height]))()`;
  for (const display of [{width:810, height:590, density:2}, {width:1160, height:673, density:1}]) {
    await send('Emulation.setDeviceMetricsOverride', { width:display.width, height:display.height,
      deviceScaleFactor:display.density, mobile:false });
    const expected = [96, 84, 96 * display.density, 84 * display.density];
    let canvases;
    for (let i=0;i<16;i++) {
      canvases = await evaluate(petCanvases);
      if (canvases.length === 2 && canvases.every(canvas => canvas[2] === expected[2])) break;
      await delay(20);
    }
    assert.deepEqual(canvases, [expected, expected], 'mascots keep their CSS size as the window changes display density');
  }
  await send('Emulation.clearDeviceMetricsOverride');
  const mascotPose = 'window.fixturePetStage.getDebugState().yieldMode';
  assert.equal(await evaluate(`(() => {
    const hop = window.__agPrismMascotHop;
    delete window.__agPrismMascotHop;
    try { return window.__codexPrism.wantsMascots(); }
    finally { window.__agPrismMascotHop = hop; }
  })()`), true, 'the watcher loads the hop module when a prior version already left the rig in the renderer');
  assert.equal(await evaluate(`(() => {
    const stage = document.querySelector('[data-prism-codex-pets]');
    const composer = document.querySelector('[data-prism-codex-composer]');
    return Math.abs(stage.getBoundingClientRect().width - composer.getBoundingClientRect().width) <= 2;
  })()`), true, 'the pet stage extends across the composer instead of confining the roster to the right corner');
  await evaluate(`(() => {
    const shell = document.querySelector('[data-composer-surface-overflow]');
    shell.removeAttribute('data-composer-surface-overflow');
    shell.setAttribute('data-composer-overflow', '');
    shell.style.overflow = 'auto';
    window.__codexPrism.refresh();
  })()`);
  await waitFor(`(() => {
    const shell = document.querySelector('[data-composer-overflow]');
    const stage = document.querySelector('[data-prism-codex-pets]');
    return shell.hasAttribute('data-prism-codex-composer-shell') && !shell.contains(stage);
  })()`, 'modern composer keeps the mascot stage outside its scroll container');
  assert.deepEqual(await evaluate(`(() => {
    const shell = document.querySelector('[data-composer-overflow]');
    const { overflowY, scrollbarWidth } = getComputedStyle(shell);
    return [overflowY, scrollbarWidth, Math.max(0, shell.scrollWidth - shell.clientWidth)];
  })()`), ['auto', 'none', 0], 'the composer keeps vertical scrolling without rails or horizontal overflow');
  assert.ok(await evaluate(`(() => {
    const shell = document.querySelector('[data-composer-overflow]');
    const editor = shell.querySelector('[role="textbox"]');
    shell.style.maxHeight = '110px';
    editor.style.minHeight = '240px';
    shell.scrollTop = 60;
    const scroll = shell.scrollTop;
    shell.scrollTop = 0;
    shell.style.removeProperty('max-height');
    editor.style.removeProperty('min-height');
    return scroll;
  })()`) > 0, 'a long draft can still scroll within the native composer shell');
  await evaluate(`(() => {
    document.querySelector('[data-composer-overflow]').closest('[data-codex-composer-root]').style.overflow = 'hidden';
    dispatchEvent(new Event('resize'));
  })()`);
  await waitFor(`!document.querySelector('[data-composer-overflow]').closest('[data-codex-composer-root]')
    .contains(document.querySelector('[data-prism-codex-pets]'))`, 'a clipping composer root also gives way to the enclosing pane');
  await evaluate(`(() => {
    document.querySelector('[data-composer-overflow]').closest('[data-codex-composer-root]').style.removeProperty('overflow');
    dispatchEvent(new Event('resize'));
  })()`);
  await waitFor(`document.querySelector('[data-composer-overflow]').closest('[data-codex-composer-root]')
    .contains(document.querySelector('[data-prism-codex-pets]'))`, 'the pet stage returns to the local root when clipping clears');
  const aboveComposerHits = await evaluate(`(() => {
    const stage = document.querySelector('[data-prism-codex-pets]');
    const actor = stage.querySelector('.ag-v2-mascot-actor');
    const rect = actor.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    return [22, 3].map(y => stage.contains(document.elementFromPoint(x, rect.bottom - y)));
  })()`);
  assert.deepEqual(aboveComposerHits, [true, false], 'the pet can be clicked while its transparent canvas edge leaves Codex reachable');
  const petDrag = await evaluate(`(() => {
    const stage = document.querySelector('[data-prism-codex-pets]');
    const actor = stage.querySelector('.ag-v2-mascot-actor');
    const rect = actor.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.bottom - 22, left: stage.getBoundingClientRect().left };
  })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: petDrag.x, y: petDrag.y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, x: petDrag.x, y: petDrag.y });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'left', buttons: 1, x: petDrag.x - 12, y: petDrag.y });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'left', buttons: 1, x: petDrag.left + 46, y: petDrag.y });
  await delay(45);
  assert.equal(await evaluate(`Boolean(document.querySelector('[data-prism-codex-pets] [data-dragging="1"]'))`),
    true, 'the original actor captures the drag');
  const petCenters = await evaluate('fixturePetStage.getDebugState().actors.map(actor => actor.worldCx)');
  assert.ok(petCenters.some(center => center < 120), `a pet can reach the left side of the composer (${petCenters})`);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, x: petDrag.left + 46, y: petDrag.y });
  const queuePlacement = `(() => {
    const stage = document.querySelector('[data-prism-codex-pets]');
    const queue = document.getElementById('fixture-queued-messages');
    return [stage.getBoundingClientRect().bottom, queue?.getBoundingClientRect().top ?? null];
  })()`;
  const settleQueue = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const miniGroupOffset = `(() => {
    const stage = document.querySelector('[data-prism-codex-pets]');
    const group = stage.querySelector('.ag-v2-mini-pile');
    return stage.getBoundingClientRect().bottom - group.getBoundingClientRect().bottom;
  })()`;
  await evaluate("fixturePetStage.setState({miniPileEnabled:true,reducedMotion:true})");
  const miniGround = await evaluate(`(() => {
    const stage = document.querySelector('[data-prism-codex-pets]');
    const base = stage.getBoundingClientRect().bottom - 9;
    return [...stage.querySelectorAll('[data-mini-crab]')].map(canvas => {
      const box = canvas.getBoundingClientRect();
      const { width, height } = canvas;
      const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
      let bottom = pixels.length - 1;
      for (; bottom >= 0 && pixels[bottom] === 0; bottom -= 4) {}
      const foot = box.top + (Math.floor(bottom / (width * 4)) + 1) * box.height / height;
      return { size: [box.width, box.height], ink: bottom >= 0, distance: Math.abs(foot - base) };
    });
  })()`);
  assert.equal(miniGround.length, 3, 'all three small pets mount on the composer');
  for (const mini of miniGround) {
    assert.deepEqual(mini.size, [40, 32]);
    assert.ok(mini.ink && mini.distance <= 6, `painted sprite feet meet the composer edge (${JSON.stringify(mini)})`);
  }
  assert.equal(await evaluate(miniGroupOffset), 1, 'mini pets share the upstream bottom anchor');
  await evaluate('fixturePetStage.setState({reducedMotion:false})');
  const [idleRoof] = await evaluate(queuePlacement);
  await evaluate(`(() => {
    const portal = document.querySelector('[data-above-composer-portal]');
    const queue = document.createElement('section');
    queue.id = 'fixture-queued-messages';
    Object.assign(queue.style, { height:'64px', display:'flex', justifyContent:'flex-end', alignItems:'flex-start' });
    window.queueActions = [];
    for (const action of ['send', 'edit', 'delete']) {
      const button = document.createElement('button');
      button.id = 'fixture-queue-' + action;
      button.textContent = action;
      button.addEventListener('click', () => queueActions.push(action));
      queue.append(button);
    }
    portal.append(queue);
  })()`);
  await settleQueue();
  await evaluate(`(() => {
    const scope = document.querySelector('[data-prism-codex-pets]').closest('[data-codex-composer-root]');
    const query = scope.querySelectorAll;
    let scans = 0;
    scope.querySelectorAll = function (selector) {
      if (selector.includes('data-above-composer-portal') || selector.includes('data-composer-rail-item')) scans++;
      return query.call(this, selector);
    };
    window.fixtureEndRoofScans = () => {
      delete scope.querySelectorAll;
      delete window.fixtureEndRoofScans;
      return scans;
    };
  })()`);
  for (const height of [64, 112, 146]) {
    await evaluate(`(() => {
      const queue = document.getElementById('fixture-queued-messages');
      queue.style.height = '${height}px';
      queue.firstElementChild.textContent = 'send ${height}';
    })()`);
    await settleQueue();
    const [roof, queueTop] = await evaluate(queuePlacement);
    assert.ok(roof <= queueTop + 1 && roof >= queueTop - 2, `pets stay at the top of the populated queue (${roof} vs ${queueTop})`);
    assert.equal(await evaluate('window.__agPrismMascotHop.getTransitionState().phase'), 'hop-up');
    assert.equal(await evaluate(miniGroupOffset), 1, 'mini pets move with the raised stage');
  }
  assert.equal(await evaluate('fixtureEndRoofScans()'), 0, 'queue content and resize reuse the same roof anchors');
  for (const action of ['send', 'edit', 'delete']) await click(`document.getElementById('fixture-queue-${action}')`);
  assert.deepEqual(await evaluate('queueActions'), ['send', 'edit', 'delete'], 'all queue actions remain clickable below the pets');
  await evaluate(`document.querySelector('[data-above-composer-portal]').hidden = true`);
  await settleQueue();
  assert.equal((await evaluate(queuePlacement))[0], idleRoof, 'a hidden queue does not keep the pets raised');
  assert.equal(await evaluate('window.__agPrismMascotHop.getTransitionState().phase'), 'gravity-land');
  await evaluate(`(() => {
    const portal = document.querySelector('[data-above-composer-portal]');
    const replacement = portal.cloneNode(true);
    replacement.hidden = false;
    portal.replaceWith(replacement);
  })()`);
  await settleQueue();
  const [replacedRoof, replacedTop] = await evaluate(queuePlacement);
  assert.ok(Math.abs(replacedRoof - replacedTop) <= 1, 'replacing the queue portal preserves its roof position');
  await evaluate(`document.getElementById('fixture-queued-messages').remove()`);
  await settleQueue();
  assert.deepEqual(await evaluate(queuePlacement), [idleRoof, null], 'pets return to the composer when the queue is empty');
  assert.equal(await evaluate(miniGroupOffset), 1, 'mini pets land with the stage when the queue is empty');
  await evaluate('fixturePetStage.setState({miniPileEnabled:false})');
  await evaluate(`(() => {
    window.originalPetRig = fixturePetStage;
    const pane = document.createElement('section');
    pane.id = 'fixture-side-chat';
    pane.setAttribute('data-includes-composer', 'true');
    pane.setAttribute('data-app-shell-focus-area', 'right-panel');
    pane.setAttribute('data-app-shell-tab-panel-controller', 'right');
    pane.dataset.tabId = 'side-chat:fixture';
    pane.style.cssText = 'position:absolute;right:0;top:50px;width:340px;z-index:30';
    const root = document.createElement('div');
    root.setAttribute('data-codex-composer-root', '');
    const composer = document.createElement('div');
    composer.setAttribute('data-composer-body', '');
    const editor = document.createElement('div');
    editor.setAttribute('contenteditable', 'true');
    editor.setAttribute('role', 'textbox');
    composer.append(editor);
    root.append(composer);
    pane.append(root);
    document.body.append(pane);
    editor.focus();
  })()`);
  await delay(650);
  assert.equal(await evaluate(`fixturePetStage === originalPetRig && Boolean(
    document.querySelector('#fixture-side-chat [data-prism-codex-pets]'))`), true,
  'focusing the second editor moves the same pet rig into the side pane');
  await evaluate(`(() => {
    const pane = document.getElementById('fixture-side-chat');
    pane.hidden = true;
    pane.dataset.tabId = 'side-chat:inactive';
  })()`);
  await waitFor(`fixturePetStage === originalPetRig && Boolean(
    document.querySelector('main [data-prism-codex-pets]'))`, 'hiding the active side chat returns the pet rig without a main-editor click');
  await evaluate(`(() => {
    const pane = document.getElementById('fixture-side-chat');
    pane.hidden = false;
    pane.querySelector('[role="textbox"]').focus();
  })()`);
  await waitFor(`Boolean(document.querySelector('#fixture-side-chat [data-prism-codex-pets]'))`,
    'the side chat can reclaim the same rig after becoming visible');
  await evaluate(`document.querySelector('main [role="textbox"]').focus()`);
  await delay(650);
  assert.equal(await evaluate(`fixturePetStage === originalPetRig && Boolean(
    document.querySelector('main [data-prism-codex-pets]'))`), true,
  'the same rig returns when focus moves to the main composer');
  await evaluate(`document.getElementById('fixture-side-chat').remove()`);
  await reportZeroUsage();
  await waitFor(`(${context})?.getClientRects().length > 0`, 'the main chat has usage after returning from the side chat');
  const rightSideClear = `(() => {
    const stage = document.querySelector('[data-prism-codex-pets]');
    const actor = stage.querySelector('.ag-v2-mascot-actor');
    const rect = actor.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return getComputedStyle(actor).pointerEvents === 'none' && !stage.contains(hit);
  })()`;
  assert.equal(await evaluate(mascotPose), 'none', 'the closed statistics card leaves pets standing');
  await evaluate(`(() => {
    const panel = (${card});
    window.contextLayoutReads = 0;
    panel.getBoundingClientRect = function () {
      if (!this.matches(':popover-open')) window.contextLayoutReads++;
      return HTMLElement.prototype.getBoundingClientRect.call(this);
    };
  })()`);
  await click(context);
  assert.equal(await evaluate(`(${card}).hidden`), false, 'mouse activates the context detail once');
  assert.equal(await evaluate(`(${card}).matches(':popover-open')`), true, 'the card opens in the browser top layer');
  await evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
  assert.equal(await evaluate('window.contextLayoutReads'), 0, 'opening skips synchronous and next-frame in-flow card measurement');
  assert.equal(await evaluate(`(${card}).style.getPropertyValue('max-width')`), '',
    'the shared dashboard does not refit the top-layer card');
  assert.equal(await evaluate(`(() => {
    const panel = (${card});
    const rect = panel.getBoundingClientRect();
    const button = (${context});
    const hit = panel.getRootNode().elementFromPoint(rect.left + 12, rect.top + 12);
    return rect.bottom < button.getBoundingClientRect().top && panel.contains(hit);
  })()`), true, 'the area above the input is visible and hit-testable');
  assert.equal(await evaluate(mascotPose), 'peek', 'opening the card tucks the original pets into its roof');
  assert.equal(await evaluate(rightSideClear), true, 'tucked pets give up the right-hand hit area');
  assert.equal(await evaluate(hasOnlyRing), true, 'opening the card keeps the circular indicator');
  await evaluate(`(() => {
    const panel = (${card});
    window.contextCloseFrames = new Promise(resolve => {
      panel.getRootNode().addEventListener('click', () => {
        const boundsWhileClosed = [];
        function sample() {
          boundsWhileClosed.push(panel.getClientRects().length);
          if (boundsWhileClosed.length === 6) resolve(boundsWhileClosed);
          else requestAnimationFrame(sample);
        }
        queueMicrotask(sample);
      }, { once: true });
    });
  })()`);
  await click(context);
  assert.equal(await evaluate(`(${card}).hidden`), true, 'second click closes the detail');
  assert.equal(await evaluate(`(${card}).matches(':popover-open')`), false, 'closing removes the card from the top layer');
  assert.deepEqual(await evaluate('window.contextCloseFrames'), [0, 0, 0, 0, 0, 0],
    'the card paints no box on the closing click or during the next five frames');
  await evaluate(`delete (${card}).getBoundingClientRect; delete window.contextLayoutReads; delete window.contextCloseFrames;`);
  assert.equal(await evaluate(mascotPose), 'none', 'closing the card restores the standing pets');
  await evaluate(`(${context}).focus()`);
  await key('Enter', 13);
  assert.equal(await evaluate(`(${card}).hidden`), false, 'Enter activates the same detail');
  await key('Escape', 27);
  assert.equal(await evaluate(`(${card}).hidden && (${context}).getRootNode().activeElement === (${context})`), true, 'Escape closes and retains focus on the button');
  await key(' ', 32);
  assert.equal(await evaluate(`(${card}).hidden`), false, 'Space activates the same detail');
  await click('main.querySelector("[data-selected-reasoning-effort]")');
  assert.equal(await evaluate(`(${card}).hidden`), true, 'an outside control closes context');
  const regular = await getWidth();
  await evaluate('main.style.width = "680px"');
  await delay(300);
  assert.equal(await getWidth(), regular, 'normal resize keeps the same circle and percentage');
  await click(context);
  await evaluate(`window.narrowCard = (${card})`);
  await evaluate('main.style.width = "330px"');
  await delay(350);
  assert.equal(await getWidth(), regular, 'extreme width keeps the context control stable');
  assert.equal(await evaluate(`getComputedStyle((${context}).querySelector('#context-percent')).opacity`), '1');
  assert.deepEqual(await evaluate(footerStats), { chips:['cache', 'context'], beforeModel:true });
  assert.equal(await evaluate(hasOnlyRing), true);
  assert.deepEqual(await evaluate(`({
    retained: (${card}) === narrowCard,
    visible: !narrowCard.hidden && narrowCard.matches(':popover-open'),
    inViewport: narrowCard.getBoundingClientRect().left >= 0 &&
      narrowCard.getBoundingClientRect().right <= innerWidth,
  })`), { retained: true, visible: true, inViewport: true },
    'the open card survives the switch to a compact layout');
  assert.equal(await evaluate(mascotPose), 'peek', 'narrowing keeps the pets tucked while the card is open');
  await key('Escape', 27);
  assert.equal(await evaluate('narrowCard.hidden'), true, 'Escape works in the compact layout');
  await evaluate('main.style.width = ""; fixture.scene("waiting")');
  await delay(140);
  const statsVisible = `Boolean((${context})?.getRootNode().host.getClientRects().length)`;
  assert.equal(await evaluate(statsVisible), false, 'pending first message has no stats controls or footer space');
  await evaluate(`window.waitingContext = (${context}); fixture.commit();`);
  await delay(140);
  assert.equal(await evaluate(`(${context}) === waitingContext && !(${statsVisible})`), true,
    'assigning the chat ID leaves statistics hidden until usage arrives');
  await evaluate(`window.__codexPrism.update('11111111-2222-4333-8444-555555555555', {
    model:'GPT test', fill:.05, window:475000, used:23750, cachePercent:98.9, limits:[{minutes:10080,usedPercent:30}] });`);
  await waitFor(statsVisible, 'first usage reveals both stats controls');
  assert.equal(await evaluate(`(${context}).querySelector('#context-percent').textContent`), '5%');
  assert.equal(await evaluate(`(${context}).querySelector('#context-ring').style.getPropertyValue('--used-angle')`), '18deg');
  assert.equal(await evaluate(`(${cache}).querySelector('#cache-rate').textContent`), '98.9%');
  await evaluate(`(() => {
    const model = document.querySelector('button[data-selected-reasoning-effort]');
    const wrapper = model.parentElement, replacement = wrapper.cloneNode(true);
    wrapper.parentElement.prepend(replacement);
    wrapper.remove();
  })()`);
  await delay(100);
  assert.deepEqual(await evaluate(footerStats), { chips:['cache', 'context'], beforeModel:true },
    'replacing the native model wrapper keeps the existing statistics block on the left');
  assert.equal(await evaluate(`(${context}) === waitingContext`), true);
  await evaluate(`(() => {
    const model = document.querySelector('button[data-selected-reasoning-effort]');
    Object.assign(model.parentElement.style, { display: 'flex', justifyContent: 'flex-end', minWidth: '240px' });
    window.__codexPrism.refresh();
  })()`);
  await waitFor(`(() => {
    const model = document.querySelector('button[data-selected-reasoning-effort]');
    const bar = document.querySelector('[data-prism-codex-context]');
    return bar?.parentElement === model.parentElement && bar.nextElementSibling === model;
  })()`, 'the rebuilt flex toolbar mounts statistics immediately beside its model button');
  await evaluate(`(() => {
    document.querySelector('button[data-selected-reasoning-effort]').parentElement.removeAttribute('style');
    window.__codexPrism.refresh();
  })()`);
  const toolbarScreenshot = process.env.PRISM_TEST_STATS_TOOLBAR_SCREENSHOT;
  if (toolbarScreenshot) {
    await evaluate(`(${context}).blur()`);
    const clip = await evaluate(`(() => {
      const bar = (${context}).getRootNode().host.getBoundingClientRect();
      const model = document.querySelector('button[data-selected-reasoning-effort]').getBoundingClientRect();
      const x = Math.floor(bar.left) - 5, y = Math.floor(bar.top) - 5;
      return { x, y, width:Math.ceil(model.right) + 5 - x, height:Math.ceil(bar.bottom) + 5 - y, scale:1 };
    })()`);
    const shot = await send('Page.captureScreenshot', { format: 'png', clip });
    writeFileSync(toolbarScreenshot, Buffer.from(shot.data, 'base64'));
  }
  await click(context);
  await evaluate('main.querySelector("[data-selected-reasoning-effort]").setAttribute("aria-expanded","true")');
  await delay(30);
  assert.equal(await evaluate(`(${card}).hidden`), true, 'a native model popup closes context');
  await evaluate('main.querySelector("[data-selected-reasoning-effort]").setAttribute("aria-expanded","false")');
  const latestPetEvent = await evaluate('petEvents.length');
  await evaluate('fixture.sidebarRunning("two", true)');
  await evaluate('window.firstSidebarOrbit = document.querySelector("[data-loading-indicator]").getAnimations({subtree:true})[0]');
  await click(cache);
  assert.equal(await evaluate(`(${cache}).getAttribute('aria-expanded')`), 'true', 'cache opens the original shared statistics card');
  assert.deepEqual(await evaluate(`['context-week-quota','context-speed','context-cache'].map(id =>
    (${card}).querySelector('#'+id).textContent)`), ['70%', '—', '98.9%']);
  await delay(110);
  assert.match(await evaluate(`(${card}).querySelector('[data-ag-pulse-quota-title]')?.textContent`),
    /^Codex (额度|quota)$/, 'Codex shows its shared quota without the upstream model-family label');
  const vial = await evaluate(`(() => {
    const debug = window.__agCsPulseBridgeInst.getDebugState();
    const panel = (${card});
    const rail = panel.querySelector('[data-ag-pulse-vial-rail]');
    return { attached: debug.attached, mode: debug.mode, mounted: debug.vialMounted,
      rail: Boolean(rail), canvas: Boolean(rail?.querySelector('canvas')?.getClientRects().length) };
  })()`);
  assert.deepEqual(vial, { attached: true, mode: 'vial', mounted: true, rail: true, canvas: true },
    'the visible shared card renders the original physical water vial');
  const note = `(${card}).querySelector('#context-note')`;
  const reportOverrides = overrides => evaluate(`window.__codexPrism.update(window.__codexPrism.currentConversation(), {
    model:'GPT test', fill:.05, window:475000, used:23750, cachePercent:98.9,
    limits:[{minutes:10080,usedPercent:30}], contextOverrides:${JSON.stringify(overrides)} });`);
  await reportOverrides({ model_context_window:500000, model_auto_compact_token_limit:450000 });
  await waitFor(`!(${note}).hidden && /450,000/.test((${note}).textContent)`, 'configured compaction is visible in the context card');
  assert.match(await evaluate(`(${note}).textContent`), /500,000/);
  assert.match(await evaluate(`(${card}).querySelector('#context-tokens').textContent`), /475K/,
    'configured window does not replace the current session window');
  await reportOverrides({});
  await waitFor(`!(${note}).hidden && !/500,000|450,000/.test((${note}).textContent)`, 'deleting the overrides clears both old values');
  assert.match(await evaluate(`(${note}).textContent`), /Model default|跟随模型默认/);
  assert.equal(await evaluate('petEvents.length'), latestPetEvent + 1, 'opening from cache plays the shared pet cue once');
  assert.equal(await evaluate('fixturePetStage.getDebugState().actors.some(actor => actor.sym === "spark")'), true, 'the original sprite rig starts the spark gesture');
  const screenshot = process.env.PRISM_TEST_CARD_SCREENSHOT;
  if (screenshot) {
    await delay(100);
    const clip = await evaluate(`(() => {
      const panel = (${card}).getBoundingClientRect();
      const pets = document.querySelector('[data-prism-codex-pets]').getBoundingClientRect();
      const x = Math.max(0, Math.floor(Math.min(panel.left, pets.left)) - 8);
      const y = Math.max(0, Math.floor(Math.min(panel.top, pets.top)) - 8);
      const width = Math.min(innerWidth, Math.ceil(Math.max(panel.right, pets.right)) + 8) - x;
      const height = Math.min(innerHeight, Math.ceil(Math.max(panel.bottom, pets.bottom)) + 8) - y;
      return { x, y, width, height, scale: 1 };
    })()`);
    const shot = await send('Page.captureScreenshot', { format: 'png', clip });
    writeFileSync(screenshot, Buffer.from(shot.data, 'base64'));
  }
  await evaluate(`window.sharedCard = (${card}); window.cardVisibilityChanges = 0;
    new MutationObserver(records => cardVisibilityChanges += records.length).observe(sharedCard, {attributes:true,attributeFilter:['hidden']});`);
  await click(context);
  await click(cache);
  await click(context);
  assert.equal(await evaluate(`(${cache}).getAttribute('aria-expanded')`), 'false', 'the context button becomes the active trigger');
  assert.equal(await evaluate(`(${card}) === sharedCard && !sharedCard.hidden && cardVisibilityChanges === 0`), true,
    'crossing entries keeps the same card visibly open without toggling hidden');
  assert.equal(await evaluate(mascotPose), 'peek', 'switching statistics entrances keeps the tucked pose');
  assert.equal(await evaluate('petEvents.length'), latestPetEvent + 1, 'switching entries does not replay the pet cue');
  const vialToggle = `(${card}).querySelector('[data-ag-pulse-vial-toggle]')`;
  await click(vialToggle);
  assert.equal(await evaluate('window.__agCsPulseBridgeInst.getDebugState().mode'), 'bar', 'the card control remains clickable');
  assert.equal(await evaluate(hasOnlyRing), true, 'switching the card to a bar cannot switch the footer ring');
  await settleQueue();
  assert.equal(await evaluate(`(() => {
    const button = ${vialToggle};
    const box = button.getBoundingClientRect();
    return button.contains(button.getRootNode().elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  })()`), true, 'the repainted card toggle remains visible above the composer shell');
  await click(vialToggle);
  assert.equal(await evaluate('window.__agCsPulseBridgeInst.getDebugState().mode'), 'vial', 'the original physical vial can be restored');
  await delay(900);
  assert.equal(await evaluate(mascotPose), 'peek', 'the tucked pose outlasts the short opening cue');
  await key('Escape', 27);
  assert.equal(await evaluate(`sharedCard.hidden && (${context}).getRootNode().activeElement === (${context})`), true,
    'Escape closes a shared card and returns focus to the last trigger');
  const vialState = 'window.__agCsPulseBridgeInst.getDebugState()';
  await evaluate(`new Promise((resolve, reject) => {
    const closeAt = performance.now();
    function settled() {
      const debug = ${vialState};
      if (!debug.rafActive && !debug.cardOpen) return resolve(true);
      if (performance.now() - closeAt > 3000) return reject(new Error('closed vial did not stop'));
      requestAnimationFrame(settled);
    }
    settled();
  })`);
  const waveBefore = await evaluate(`${vialState}.vialDebug.waveEnergy`);
  await evaluate(`(${context}).click()`);
  const waveAfter = await evaluate(`new Promise(resolve => {
    const opened = performance.now();
    let peak = 0;
    function sample() {
      const debug = ${vialState};
      peak = Math.max(peak, debug.vialDebug?.waveEnergy ?? 0);
      if (performance.now() - opened > 220) return resolve(peak);
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  })`);
  assert.ok(waveAfter > waveBefore, 'opening the same vial again gives its liquid a new impulse');
  await key('Escape', 27);
  assert.equal(await evaluate('firstSidebarOrbit === document.querySelector("[data-loading-indicator]").getAnimations({subtree:true})[0]'), true,
    'opening, transferring, and closing statistics preserves the answering animation');
  await evaluate('fixture.sidebarRunning("two", false)');

  await click(context);
  const priorWarningPetEvents = await evaluate('petEvents.length');
  await click('main.querySelector(\'[data-composer-navigation-target="permissions"]\')');
  await delay(65);
  assert.equal(await evaluate('document.querySelector("[data-prism-codex-pets]").getClientRects().length'), 0, 'mascots yield to the native permission warning');
  assert.deepEqual(await evaluate(`(() => { const panel = (${card}); return {
    visible: panel.checkVisibility({visibilityProperty:true}), inert: panel.inert
  }; })()`), { visible: false, inert: true }, 'the statistics overlay gives up its hit area');
  await evaluate('main.style.width = "330px"');
  await delay(180);
  const hit = selector => evaluate(`(() => { const target = document.querySelector(${JSON.stringify(selector)});
    const rect = target.getBoundingClientRect();
    return target.contains(document.elementFromPoint(rect.x+rect.width/2, rect.y+rect.height/2)); })()`);
  for (const selector of ['#warning p', '#warning a', '#warning button']) {
    assert.equal(await hit(selector), true, selector + ' is unobstructed in the narrow layout');
  }
  await click('document.querySelector("#warning a")');
  assert.equal(await evaluate('mockWarningLinkReached'), true, 'the warning link receives its native click');
  await click('document.querySelector("#warning button")');
  await delay(65);
  assert.equal(await evaluate(`!document.getElementById('warning') && !(${card}).hidden && !!(${card}).getClientRects().length`), true,
    'the previous statistics card resumes after the native warning disappears');
  assert.equal(await evaluate(mascotPose), 'peek', 'warning recovery follows the restored card');
  assert.equal(await evaluate('petEvents.length'), priorWarningPetEvents, 'resuming the card does not replay the opening cue');
  await key('Escape', 27);
  await evaluate('main.style.width = ""');
  await delay(180);

  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await click(context);
  assert.equal(await evaluate(`(${card}).hidden`), false, 'reduced motion still opens the shared card');
  assert.equal(await evaluate(mascotPose), 'peek', 'reduced motion keeps the safe tucked pose');
  assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-prism-codex-pets] .ag-v2-mascot-actor")).transitionDuration'),
    '0s', 'reduced motion applies the pose without a slide');
  assert.equal(await evaluate('petEvents.length'), priorWarningPetEvents, 'reduced motion skips the opening pet cue');
  await send('Emulation.setEmulatedMedia', { features: [] });
  await evaluate(`fixture.commit('99999999-9999-4999-8999-999999999999')`);
  await delay(100);
  assert.deepEqual(await evaluate(`({ hidden:(${card}).hidden, stats:${statsVisible}, usage:(${context}).querySelector('#context-percent').textContent })`),
    { hidden: true, stats: false, usage: '\u2014' }, 'switching chats hides the previous usage and pinned detail');
  assert.equal(await evaluate(`window.__codexPrism.update('11111111-2222-4333-8444-555555555555', {
    fill:.05, window:475000, used:23750, limits:[] })`), false, 'late responses from the other chat are ignored');
  assert.equal(await evaluate(statsVisible), false);

  const trigger = `document.querySelector('[data-prism-codex-settings-trigger]')`;
  const dialog = `document.getElementById('prism-codex-settings')`;
  const railQuota = `document.querySelector('[data-fixture-quota]')`;
  const railGeometry = `(() => {
    const entry = (${trigger}), quota = (${railQuota});
    const a = entry.getBoundingClientRect(), b = quota.getBoundingClientRect();
    const icon = entry.querySelector('[data-prism-codex-settings-icon]');
    const mark = icon?.getBoundingClientRect();
    const ring = getComputedStyle(entry, '::before');
    return {
      shape: [a.width, a.height, getComputedStyle(entry).borderRadius, mark?.width, mark?.height],
      ring: [a.width - parseFloat(ring.left) - parseFloat(ring.right), ring.borderRadius, ring.boxShadow.includes('1.78px'), ring.pointerEvents],
      usesInstallerArt: icon?.tagName === 'IMG' && icon.src === ${JSON.stringify(iconUrl)},
      aligned: Math.abs(a.left + a.width / 2 - b.left - b.width / 2) < 1,
      gap: Math.round(b.top - a.bottom),
      sibling: entry.nextElementSibling === quota,
      count: document.querySelectorAll('[data-prism-codex-settings-trigger]').length,
      type: entry.getAttribute('aria-haspopup'),
      accessible: entry.title === entry.getAttribute('aria-label') && entry.title.length > 0,
      decorative: entry.firstElementChild.getAttribute('aria-hidden') === 'true' && !entry.textContent,
    };
  })()`;
  const expectedRail = { shape: [36, 36, '50%', 18, 18], ring: [24, '50%', true, 'none'],
    usesInstallerArt: true, aligned: true, gap: 8, sibling: true, count: 1, type: 'dialog', accessible: true, decorative: true };
  assert.deepEqual(await evaluate(railGeometry), expectedRail, 'settings docks above the native quota ring with the installer icon');
  await click(railQuota);
  assert.equal(await evaluate(`(${railQuota}).getAttribute('aria-expanded') === 'true' && !(${dialog}).open`), true);
  await click(railQuota);
  const hoverPoint = await evaluate(`(() => {
    const r = (${trigger}).getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
  await send('Input.dispatchMouseEvent', { type:'mouseMoved', ...hoverPoint });
  assert.equal(await evaluate(`(${trigger}).matches(':hover') && getComputedStyle(${trigger}).borderRadius === '50%'`),
    true, 'hover follows the circular surface');
  const pressPoint = await down(trigger);
  await delay(140);
  const pressedScale = await evaluate(`new DOMMatrix(getComputedStyle(${trigger}).transform).a`);
  assert.ok(pressedScale >= .94 && pressedScale < .965, 'the settings icon gives localized feedback before the click');
  assert.equal(await evaluate(`getComputedStyle(${trigger}, '::before').borderRadius`), '50%', 'press feedback preserves the round rim');
  await up(pressPoint);
  assert.equal(await evaluate(`(${dialog}).open && (${railQuota}).getAttribute('aria-expanded') === 'false'`), true);
  await key('Escape', 27);
  for (let i = 0; i < 12 && !await evaluate(`document.activeElement === (${trigger})`); i++) await delay(16);
  assert.equal(await evaluate(`document.activeElement === (${trigger})`), true);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await delay(60);
  assert.equal(await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"), true);
  const stillPoint = await down(trigger);
  assert.equal(await evaluate(`getComputedStyle(${trigger}).transform`), 'none', 'the icon stays still under reduced motion');
  await up(stillPoint);
  assert.equal(await evaluate(`(${dialog}).open`), true);
  await key('Escape', 27);
  await send('Emulation.setEmulatedMedia', { features: [] });
  await evaluate(`window.samePrismEntry = (${trigger}); fixtureQuota(false)`);
  for (let i = 0; i < 20 && !await evaluate(`(${trigger}).parentElement.matches('[data-app-navigation-rail]')`); i++) await delay(16);
  assert.equal(await evaluate(`samePrismEntry === (${trigger}) && (${trigger}).parentElement.matches('[data-app-navigation-rail]')`), true,
    'removing the quota keeps one reachable fallback in the rail');
  await evaluate(`fixtureQuota(true, false); window.pendingQuotaNode = (${railQuota});
    pendingQuotaNode.setAttribute('aria-label', 'Utilisation'); window.pendingQuotaParent = pendingQuotaNode.parentElement`);
  for (let i = 0; i < 20 && !(await evaluate(railGeometry)).sibling; i++) await delay(16);
  assert.deepEqual(await evaluate(railGeometry), expectedRail, 'pending usage without its ring uses its known accessible label');
  assert.equal(await evaluate(`samePrismEntry === (${trigger}) && document.activeElement === (${trigger})`), true, 'redocking preserves keyboard focus');
  assert.equal(await evaluate(`pendingQuotaNode === (${railQuota}) && pendingQuotaParent === pendingQuotaNode.parentElement`), true,
    'Prism never moves or replaces the native usage control');
  await evaluate(`document.querySelector('[data-app-navigation-rail]').hidden = true; window.__codexPrism.refresh()`);
  assert.equal(await evaluate(`(${trigger}).parentElement.matches('[data-app-shell-page-sidebar]') && document.activeElement === (${trigger})`), true,
    'a hidden rail yields to the single focusable fallback');
  await evaluate(`document.querySelector('[data-app-navigation-rail]').hidden = false; fixtureQuota(true); window.__codexPrism.refresh()`);
  await evaluate(`(() => {
    const sidebar = document.querySelector('aside[data-app-shell-page-sidebar]');
    const rail = sidebar.querySelector('[data-app-navigation-rail]');
    const quota = rail.querySelector('[data-fixture-quota]');
    const frame = document.createElement('div');
    frame.setAttribute('data-app-shell-frame', '');
    frame.setAttribute('data-app-shell-page-sidebar', '');
    sidebar.before(frame);
    sidebar.removeAttribute('data-app-shell-page-sidebar');
    sidebar.setAttribute('data-app-shell-left-panel-appearance', '');
    sidebar.style.cssText = 'position:absolute;top:0;left:0;width:180px;z-index:10';
    frame.append(sidebar, document.querySelector('main'));
    rail.hidden = true;
    const navigation = document.createElement('div');
    navigation.setAttribute('data-sidebar-navigation-root', '');
    navigation.append(...sidebar.querySelectorAll('[data-app-action-sidebar-thread-row]'));
    const footer = document.createElement('div');
    footer.style.cssText = 'display:flex;align-items:center;gap:4px';
    footer.className = 'h-toolbar';
    footer.innerHTML = '<div class="sidebar-item" style="flex:1"><button aria-haspopup="menu">Profile</button></div>';
    footer.append(quota);
    navigation.append(footer);
    sidebar.append(navigation);
    const observe = MutationObserver.prototype.observe;
    try {
      MutationObserver.prototype.observe = function(target, options) {
        if (options.attributeFilter?.includes('data-loading-indicator')) window.fixtureObservedSidebar = target;
        return observe.call(this, target, options);
      };
      window.__codexPrism.refresh();
    } finally { MutationObserver.prototype.observe = observe; }
  })()`);
  assert.equal(await evaluate(`(() => {
    const entry = (${trigger}), quota = (${railQuota});
    const nav = document.querySelector('[data-sidebar-navigation-root]');
    const a = entry.getBoundingClientRect(), b = quota.getBoundingClientRect();
    return entry === samePrismEntry && entry.nextElementSibling === quota && a.right < b.left &&
      Math.abs(a.top - b.top) < 1 && fixtureObservedSidebar === nav;
  })()`), true, 'new shell docks settings in the native footer and observes only navigation');
  await evaluate(`window.savedQuota = (${railQuota}); savedQuota.remove(); window.__codexPrism.refresh()`);
  assert.equal(await evaluate(`samePrismEntry.parentElement.matches('.h-toolbar') &&
    samePrismEntry.previousElementSibling.matches('.sidebar-item') &&
    samePrismEntry.hasAttribute('data-prism-codex-settings-docked')`), true,
    'without usage, settings stays beside the profile instead of adding a sidebar row');
  await evaluate(`samePrismEntry.parentElement.append(savedQuota); window.__codexPrism.refresh()`);
  assert.equal(await evaluate('samePrismEntry.nextElementSibling === savedQuota'), true);
  await evaluate(`(() => {
    const sidebar = document.querySelector('[data-app-shell-left-panel-appearance]');
    const frame = sidebar.parentElement, main = frame.querySelector('main');
    const rail = sidebar.querySelector('[data-app-navigation-rail]');
    const navigation = sidebar.querySelector('[data-sidebar-navigation-root]');
    rail.querySelector('[data-fixture-usage-slot]').append(navigation.querySelector('[data-fixture-quota]'));
    sidebar.append(...navigation.querySelectorAll('[data-app-action-sidebar-thread-row]'));
    navigation.remove();
    sidebar.removeAttribute('data-app-shell-left-panel-appearance');
    sidebar.setAttribute('data-app-shell-page-sidebar', '');
    sidebar.style.removeProperty('position');
    sidebar.style.removeProperty('top');
    sidebar.style.removeProperty('left');
    sidebar.style.removeProperty('width');
    sidebar.style.removeProperty('z-index');
    frame.replaceWith(sidebar, main);
    rail.hidden = false;
    window.__codexPrism.refresh();
  })()`);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 640, deviceScaleFactor: 1, mobile: false });
  for (const theme of ['light', 'dark']) {
    await evaluate(`document.documentElement.setAttribute('data-theme', '${theme}')`);
    await evaluate('new Promise(resolve => requestAnimationFrame(resolve))');
    assert.deepEqual(await evaluate(railGeometry), expectedRail, 'rail remains aligned in ' + theme + ' at narrow width');
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 205, y: 178 });
    await evaluate(`(${trigger}).blur()`);
    const mark = await evaluate(`(() => {
      const icon = (${trigger}).querySelector('[data-prism-codex-settings-icon]');
      const r = icon.getBoundingClientRect();
      return { x: Math.round(r.left), y: Math.round(r.top), size: r.width, loaded: icon.complete && icon.naturalWidth > 0,
        animations: icon.getAnimations().length };
    })()`);
    assert.equal(mark.loaded, true, 'the installer icon loads in ' + theme);
    assert.equal(mark.animations, 0);
    const rgba = await pixels(mark.x, mark.y, mark.size, mark.size);
    const colors = Array.from({ length: rgba.length / 4 }, (_, index) => rgba.slice(index * 4, index * 4 + 3));
    assert.ok(colors.some(([red, green, blue]) => red > 225 && green > 225 && blue > 225), 'white facet is visible in ' + theme);
    assert.ok(colors.some(([red, green, blue]) => red > 210 && green > 140 && blue < 100), 'yellow facet is visible in ' + theme);
    assert.ok(colors.some(([red, green, blue]) => red > 165 && green < 118 && blue < 118), 'red facet is visible in ' + theme);
    const target = await evaluate(`(() => {
      const rect = (${trigger}).getBoundingClientRect();
      return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
    })()`);
    const ringColors = await evaluate(`[
      getComputedStyle((${trigger}), '::before').color,
      getComputedStyle((${railQuota}).querySelector('path')).stroke
    ]`);
    assert.equal(ringColors[0], ringColors[1], 'the ring matches native usage color in ' + theme);
    assert.equal(ringColors[0], theme === 'dark' ? 'rgb(163, 167, 176)' : 'rgb(104, 105, 106)');
    const outside = await pixels(target.x - 15, target.y, 1, 1);
    const edge = await pixels(target.x - 11, target.y, 1, 1);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...target });
    await delay(160);
    assert.deepEqual(await pixels(target.x - 15, target.y, 1, 1), outside, 'hover leaves the area outside the 24 px ring clear in ' + theme);
    assert.deepEqual(await pixels(target.x - 11, target.y, 1, 1), edge, 'hover retains the shared ring color in ' + theme);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 205, y: 178 });
    if (process.env.PRISM_TEST_SETTINGS_RAIL_PREFIX) {
      const bounds = await evaluate(`(() => {
        const first = (${trigger}).getBoundingClientRect(), last = (${railQuota}).getBoundingClientRect();
        return { x: Math.max(0, first.left - 6), y: Math.max(0, first.top - 6), width: first.width + 12, height: last.bottom - first.top + 12, scale: 1 };
      })()`);
      const shot = await send('Page.captureScreenshot', { format: 'png', clip: bounds });
      writeFileSync(process.env.PRISM_TEST_SETTINGS_RAIL_PREFIX + '-' + theme + '.png', Buffer.from(shot.data, 'base64'));
    }
  }
  await send('Emulation.clearDeviceMetricsOverride');
  await key('Tab', 9);
  await evaluate(`(${trigger}).focus()`);
  assert.equal(await evaluate(`document.activeElement === (${trigger})`), true);
  assert.equal(await evaluate(`(() => {
    const focus = getComputedStyle((${trigger}), '::before');
    return focus.borderRadius === '50%' && focus.outlineWidth === '2px';
  })()`), true, 'keyboard navigation retains a visible circular focus indicator');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  assert.equal(await evaluate(`(${dialog})?.open || false`), true, 'keyboard opens Prism settings');
  if (resources) {
    const { version } = JSON.parse(asset('installer/macos/Codex/codex-package.json'));
    assert.equal(await evaluate(`(${dialog}).querySelector('.prism-codex-settings-title-line span').textContent`), 'v' + version);
  }
  assert.equal(await evaluate(`(${dialog}).contains(document.activeElement)`), true, 'native dialog acquires focus');
  assert.deepEqual(await evaluate(`[...(${dialog}).querySelectorAll('[data-ag-cs-subtab]')].map(tab => tab.dataset.agCsSubtab)`),
    ['all', 'appearance', 'interaction', 'modules', 'beta', 'about']);
  assert.equal(await evaluate(`Boolean((${dialog}).querySelector(
    '[data-ag-cs-group="thought"], [data-ag-cs-repo-sync], [data-ag-cs-uninstall], [data-testid="prism-suggester-slot"]'))`), false,
  'unavailable host options are removed from the settings dialog');
  assert.deepEqual(await evaluate(`[...(${dialog}).querySelectorAll('[data-ag-cs-group="modules"] [data-ag-cs-row]')]
    .map(row => row.dataset.agCsRow)`), ['performanceMode', 'motionLevel', 'targetFps']);
  assert.equal(await evaluate(`document.querySelector('[data-ag-cs-row="weatherScene"]').parentElement.dataset.prismSettingsSection`), '4');
  assert.equal(await evaluate(`document.querySelector('[data-ag-cs-cfg-footer]').closest('[data-ag-cs-group]').dataset.agCsGroup`), 'about');
  await evaluate(`document.querySelector('[data-ag-cs-subtab="about"]').click()`);
  assert.equal(await evaluate(`document.querySelector('[data-ag-cs-subtab="about"]').getAttribute('aria-selected')`), 'true');
  const aboutLinks = await evaluate(`(() => {
    const about = document.querySelector('[data-ag-cs-about]');
    const license = about.querySelector('.ag-cs-about-license');
    return {
      links: [...about.querySelectorAll('a[href]')].map(link => [link.textContent, link.href, link.target, link.rel]),
      creditsGrid: Boolean(about.querySelector('.ag-cs-about-credits-title, .ag-cs-about-credits')),
      attribution: license.querySelector('summary').textContent.includes('Obsidian Prism / RMvdesi'),
      licenseText: license.querySelector('pre').textContent.includes('THIRD_PARTY_NOTICES.md'),
      licenseOpen: license.open,
    };
  })()`);
  assert.deepEqual(aboutLinks, {
    links: [['obsidian-prism-for-codex', 'https://github.com/huan646943/obsidian-prism-for-codex', '_blank', 'noopener noreferrer']],
    creditsGrid: false, attribution: true, licenseText: true, licenseOpen: false,
  });
  await evaluate(`window.__codexPrismUpdate.show({current:'0.2.2', latest:'0.2.3', phase:'available',
    notes:'<img src="" onerror="window.injected=true">', automatic:false})`);
  const update = 'document.querySelector("[data-prism-codex-update]")';
  assert.deepEqual(await evaluate(`(() => {
    const card = (${update});
    return [card.querySelector('[data-update-version]').textContent.includes('0.2.3'),
      card.querySelector('[role="switch"]').getAttribute('aria-checked') === 'true',
      card.querySelector('pre').textContent.startsWith('<img'), !card.querySelector('pre img')];
  })()`), [true, false, true, true], 'the About pane shows version and safely displays release notes');
  assert.deepEqual(await evaluate(`(() => {
    const card = (${update});
    card.querySelector('[data-update-action="check"]').click();
    card.querySelector('[data-update-action="install"]').click();
    return window.__codexPrismUpdate.takeCommands();
  })()`), ['check', 'install'], 'the About pane sends native updater commands');
  const updateSwitch = `(${update}).querySelector('[role="switch"]')`;
  const updateCopy = await evaluate(`(() => {
    const toggle = ${updateSwitch};
    return [toggle.getAttribute('aria-label'), document.getElementById(toggle.getAttribute('aria-describedby')).textContent];
  })()`);
  assert.ok(['自动更新', 'Automatic updates'].includes(updateCopy[0]));
  assert.match(updateCopy[1], /不退出 Codex|without closing Codex/);

  await evaluate(`(${updateSwitch}).focus()`);
  await key(' ', 32);
  assert.deepEqual(await evaluate(`[window.__codexPrismUpdate.takeCommands(), (${updateSwitch}).getAttribute('aria-checked')]`),
    [['auto-on'], 'true'], 'the switch toggles with the keyboard and shows immediate feedback');
  await click(updateSwitch);
  assert.deepEqual(await evaluate(`[window.__codexPrismUpdate.takeCommands(), (${updateSwitch}).getAttribute('aria-checked')]`),
    [['auto-off'], 'false'], 'the switch also responds to the pointer');
  const updateTheme = await evaluate('document.documentElement.dataset.theme');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 640, deviceScaleFactor: 1, mobile: false });
  for (const theme of ['light', 'dark']) {
    await evaluate(`document.documentElement.dataset.theme = '${theme}'`);
    await delay(50);
    const layout = await evaluate(`(() => {
      const card = (${update});
      const check = card.querySelector('[data-update-action="check"]');
      const track = card.querySelector('[data-ui-kind="switch"]');
      return { palette: document.documentElement.dataset.agCsTheme, fits: card.scrollWidth <= card.clientWidth,
        checkHeight: check.getBoundingClientRect().height, fill: getComputedStyle(check).backgroundColor,
        trackWidth: track.getBoundingClientRect().width, thumb: track.querySelector('span').getBoundingClientRect().width };
    })()`);
    assert.equal(layout.palette, theme);
    assert.ok(layout.fits && layout.checkHeight >= 25 && layout.fill !== 'rgba(0, 0, 0, 0)' &&
      layout.trackWidth >= 36 && layout.thumb >= 12, JSON.stringify(layout));
  }
  await send('Emulation.clearDeviceMetricsOverride');
  await evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(updateTheme)}`);
  const showUpdatePhase = phase => evaluate(`window.__codexPrismUpdate.show({current:'0.2.3', phase:${JSON.stringify(phase)},automatic:false})`);
  const updaterCheck = `(${update}).querySelector('[data-update-action="check"]')`;
  await showUpdatePhase('checking');
  assert.equal(await evaluate(`(${updaterCheck}).checkVisibility() && (${updaterCheck}).disabled`), true,
    'the busy check button stays visible while duplicate clicks are disabled');
  await showUpdatePhase('offline');
  assert.equal(await evaluate(`(${updaterCheck}).disabled`), false, 'a failed check can be retried');
  await showUpdatePhase('current');
  assert.match(await evaluate(`(${update}).querySelector('[role="status"]').textContent`), /已是最新版本|up to date/);
  await evaluate(`window.__codexPrismUpdate.show({current:'0.2.2', latest:'0.2.3', phase:'staged', automatic:true})`);
  assert.match(await evaluate(`(${update}).querySelector('[role="status"]').textContent`), /更新已就绪|Update ready/);
  const licenseSummary = `document.querySelector('.ag-cs-about-license summary')`;
  await evaluate(`(${licenseSummary}).click()`);
  assert.equal(await evaluate(`document.querySelector('.ag-cs-about-license').open`), true);
  await evaluate(`document.querySelector('[data-ag-cs-subtab="appearance"]').click()`);
  if (process.env.PRISM_TEST_SETTINGS_VISUAL_PREFIX) {
    await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 640, deviceScaleFactor: 1, mobile: false });
    const descriptions = [];
    for (const theme of ['light', 'dark']) {
      await evaluate(`document.documentElement.setAttribute('data-theme', '${theme}')`);
      await delay(220);
      descriptions.push(await evaluate(`(${dialog}).querySelector('[data-ag-cs-row="lightPreset"] [data-k="d"]').textContent`));
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(process.env.PRISM_TEST_SETTINGS_VISUAL_PREFIX + '-' + theme + '.png', Buffer.from(shot.data, 'base64'));
      await click(`(${dialog}).querySelector('[data-ag-cs-subtab="interaction"]')`);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
      await delay(220);
      const interaction = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(process.env.PRISM_TEST_SETTINGS_VISUAL_PREFIX + '-interaction-' + theme + '.png', Buffer.from(interaction.data, 'base64'));
      await click(`(${dialog}).querySelector('[data-ag-cs-subtab="appearance"]')`);
    }
    await send('Emulation.clearDeviceMetricsOverride');
    if (process.env.PRISM_TEST_SETTINGS_VISUAL_BASELINE) return;
    assert.notEqual(descriptions[0], descriptions[1], 'the open dialog updates theme-dependent descriptions immediately');
  }
  assert.equal(await evaluate(`JSON.parse(
    (${dialog}).querySelector('[data-ag-cs-key="targetFps"][aria-pressed="true"]').dataset.agCsVal)`),
    '120', 'new Codex profiles start with the 120 fps motion setting');
  await evaluate(`(${dialog}).querySelector('[data-ag-cs-preset="ultra"]').click()`);
  const readSelection = `(() => {
    const area = (${dialog});
    const pixel = document.createElement('canvas').getContext('2d');
    const lightness = css => {
      pixel.clearRect(0, 0, 1, 1);
      pixel.fillStyle = css;
      pixel.fillRect(0, 0, 1, 1);
      const [r,g,b] = [...pixel.getImageData(0,0,1,1).data].map(n => n/255)
        .map(n => n <= .04045 ? n/12.92 : ((n+.055)/1.055)**2.4);
      return r*.2126 + g*.7152 + b*.0722;
    };
    const ratio = (a,b) => (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    return ['.ag-cs-subtab-btn[aria-selected=true]', '.ag-cs-preset-btn[data-active="1"]',
      '[data-ag-cs-row="palette"] button[aria-pressed=true]'].map(selector => {
      const button = area.querySelector(selector);
      if (!button) return null;
      const style = getComputedStyle(button);
      return { text:ratio(lightness(style.backgroundColor), lightness(style.color)),
        surface:ratio(lightness(style.backgroundColor), lightness(style.getPropertyValue('--settings-control'))),
        fill:style.backgroundColor, stroke:style.boxShadow,
        borderless:['Top', 'Right', 'Bottom', 'Left'].every(side =>
          style['border' + side + 'Width'] === '0px' || style['border' + side + 'Color'] === 'rgba(0, 0, 0, 0)') };
    });
  })()`;
  const selectionContrast = {};
  for (const theme of ['light','dark']) {
    await evaluate(`document.documentElement.dataset.theme = '${theme}'`);
    await delay(180);
    const samples = await evaluate(readSelection);
    const minimumSurfaceContrast = theme === 'light' ? 1.2 : 2;
    assert.ok(samples.every(sample => sample?.text >= 4.5 && sample.surface >= minimumSurfaceContrast &&
      sample.stroke === 'none' && sample.borderless),
      'selected segments, tabs and presets have legible text and borderless fills in ' + theme + ': ' + JSON.stringify(samples));
    assert.equal(new Set(samples.map(sample => sample.fill)).size, 1, 'all three choice controls share the selected fill');
    selectionContrast[theme] = samples;
  }
  t.diagnostic('Settings selection contrast ' + JSON.stringify(selectionContrast));
  await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="appearance"]').focus()`);
  await key('ArrowRight', 39);
  assert.equal(await evaluate(`document.activeElement.dataset.agCsSubtab`), 'interaction');
  assert.equal(await evaluate('document.activeElement.getAttribute("aria-selected")'), 'true');
  assert.equal(await evaluate(`getComputedStyle(document.activeElement).outlineWidth`), '2px', 'keyboard focus remains visible');
  await key('ArrowRight', 39);
  assert.equal(await evaluate(`document.activeElement.dataset.agCsSubtab`), 'modules');
  assert.equal(await evaluate(`document.querySelector('[data-ag-cs-row="performanceMode"]').checkVisibility()`), true);
  assert.equal(await evaluate(`document.querySelector('[data-ag-cs-row="weatherScene"]').checkVisibility()`), false);
  await key('Home', 36);
  assert.equal(await evaluate('document.activeElement.dataset.agCsSubtab'), 'all');
  await key('End', 35);
  assert.equal(await evaluate('document.activeElement.dataset.agCsSubtab'), 'about');
  await key('ArrowRight', 39);
  assert.equal(await evaluate('document.activeElement.dataset.agCsSubtab'), 'all');
  await key('ArrowRight', 39);
  assert.equal(await evaluate(`document.activeElement.dataset.agCsSubtab`), 'appearance');
  const settingsLayout = `(() => {
    const dialog = (${dialog});
    const body = dialog.querySelector('.ag-cs-settings-scroll-body');
    const header = dialog.querySelector('header');
    const tabs = dialog.querySelector('[role=tablist]');
    const rect = dialog.getBoundingClientRect();
    const paletteCopy = document.createRange();
    paletteCopy.selectNodeContents(dialog.querySelector('[data-ag-cs-row="palette"] [data-k="d"]'));
    return {
      safe: Math.min(rect.left, rect.top, innerWidth - rect.right, innerHeight - rect.bottom),
      height: rect.height,
      headerTop: header.getBoundingClientRect().top,
      tabsTop: tabs.getBoundingClientRect().top,
      headerWidth: tabs.clientWidth,
      tabsOverflow: tabs.scrollWidth - tabs.clientWidth,
      bodyWidthOverflow: body.scrollWidth - body.clientWidth,
      scrollY: body.scrollTop,
      rootScroll: dialog.scrollTop,
      paletteLines: new Set([...paletteCopy.getClientRects()].map(rect => rect.top)).size,
      lines: [...dialog.querySelectorAll('.ag-cs-settings-card > *')].flatMap(row => {
        const style = getComputedStyle(row);
        return [style.borderTopWidth, style.borderBottomWidth];
      }).filter(width => width !== '0px'),
      windowScope: (() => {
        const row = dialog.querySelector('[data-ag-cs-row="fullWindow"]');
        const input = row?.querySelector('input[name="fullWindow"]');
        const track = input?.parentElement;
        if (!track) return null;
        return {
          role: input.getAttribute('role'),
          width: track.offsetWidth,
          siblings: dialog.querySelectorAll('[data-ag-cs-row="fullWindow"]').length,
          ordered: row.previousElementSibling?.dataset.agCsRow === 'palette',
          hasDescription: Boolean(row.querySelector('[data-k="d"]')?.textContent),
          fits: track.getBoundingClientRect().right <= row.getBoundingClientRect().right,
        };
      })(),
      duplicateHeading: dialog.querySelector('.ag-cs-settings-fold-head').getClientRects().length,
    };
  })()`;
  for (const [width, height] of [[800, 640], [390, 320]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    for (const theme of ['light', 'dark']) {
      await evaluate(`document.documentElement.setAttribute('data-theme', '${theme}');
        (${dialog}).querySelector('[data-ag-cs-subtab="all"]').click()`);
      const top = await evaluate(settingsLayout);
      if (width === 390 && theme === 'light' && process.env.PRISM_TEST_SETTINGS_VISUAL_PREFIX) {
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(process.env.PRISM_TEST_SETTINGS_VISUAL_PREFIX + '-short.png', Buffer.from(shot.data, 'base64'));
      }
      assert.ok(top.safe >= 9.5 && top.height <= 571,
        `dialog has safe margins at ${width} × ${height} in ${theme}: ${JSON.stringify(top)}`);
      assert.ok(top.headerWidth > 40 && top.tabsOverflow <= 1 && top.bodyWidthOverflow <= 1,
        `toolbar and body fit at ${width} × ${height} in ${theme}: ${JSON.stringify(top)}`);
      if (width === 800) assert.equal(top.paletteLines, 1, 'the Chinese palette description fits on one line');
      assert.deepEqual(top.lines, [], 'settings rows suppress host separator lines');
      assert.deepEqual(top.windowScope, {
        role: 'switch', width: 38, siblings: 1, ordered: true, hasDescription: true, fits: true,
      }, 'the full-window switch follows the palette row and fits the shared appearance layout');
      assert.equal(top.duplicateHeading, 0, 'the upstream fold header does not duplicate the popup title');
      const lastItem = `(${dialog}).querySelector('[data-ag-cs-cfg-action="reset"]')`;
      await evaluate(`(${lastItem}).focus(); (${lastItem}).scrollIntoView({block:'nearest'})`);
      const bottom = await evaluate(settingsLayout);
      assert.ok(bottom.scrollY > 0, 'body scrolls to reach the last action');
      assert.deepEqual([bottom.headerTop, bottom.tabsTop, bottom.rootScroll], [top.headerTop, top.tabsTop, 0]);
      assert.equal(await evaluate(`(() => {
        const end = (${lastItem}), body = end.closest('.ag-cs-settings-scroll-body').getBoundingClientRect();
        const rect = end.getBoundingClientRect();
        return document.activeElement === end && rect.top >= body.top - 1 && rect.bottom <= body.bottom + 1;
      })()`), true, 'last configuration action is visible and keyboard focusable');
      await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="appearance"]').click();
        (${dialog}).querySelector('[data-ag-cs-row="language"]').scrollIntoView({block:'center'})`);
      assert.equal(await evaluate(`(() => {
        const row = (${dialog}).querySelector('[data-ag-cs-row="language"]');
        const bounds = row.getBoundingClientRect();
        const choices = [...row.querySelectorAll('button[data-ag-cs-val]')];
        return choices.length === 9 && choices.every(choice => {
          const rect = choice.getBoundingClientRect();
          return rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1;
        });
      })()`), true, 'all nine language choices wrap within the row');
    }
  }
  await send('Emulation.clearDeviceMetricsOverride');
  await evaluate(`(${dialog}).querySelector('.ag-cs-settings-scroll-body').scrollTop = 0`);
  const pick = (setting, value) => evaluate(`(() => {
    const button = [...(${dialog}).querySelectorAll('button[data-ag-cs-key],button[data-ag-cs-ext-key]')].find(button =>
      (button.dataset.agCsKey || button.dataset.agCsExtKey) === ${JSON.stringify(setting)} &&
      (button.dataset.agCsVal || button.dataset.agCsExtVal || JSON.stringify(button.dataset.agCsExtPerf)) === ${JSON.stringify(JSON.stringify(value))});
    if (!button || button.disabled) return false;
    button.click(); return true;
  })()`);
  const cssValue = (selector, property) => evaluate(`getComputedStyle(document.querySelector(${JSON.stringify(selector)})).getPropertyValue(${JSON.stringify(property)}).trim()`);
  const themeAttr = selector => evaluate(`document.documentElement.getAttribute(${JSON.stringify(selector)})`);
  const shell = '[data-app-shell-main-surface]';
  for (const [palette, expected] of [['warm', 'warm'], ['host', 'obsidian'], ['obsidian', 'obsidian']]) {
    assert.equal(await pick('palette', palette), true);
    assert.equal(await themeAttr('data-prism-codex'), expected);
    const filter = await cssValue('[data-prism-codex-composer]', 'backdrop-filter');
    assert.equal(filter === 'none', palette === 'host' && await themeAttr('data-ag-cs-perf-mode') !== 'quality');
    assert.equal(await cssValue(shell, 'background-color'), {
      warm: 'rgb(20, 20, 19)', host: 'rgb(25, 25, 25)', obsidian: 'rgb(14, 14, 17)',
    }[palette]);
  }
  await evaluate('document.documentElement.setAttribute("data-theme", "light")');
  for (const [preset, color] of [['alabaster', 'rgb(246, 244, 238)'], ['crystal', 'rgb(244, 247, 251)']]) {
    assert.equal(await pick('lightPreset', preset), true);
    assert.equal(await cssValue(shell, 'background-color'), color);
  }
  await evaluate('document.documentElement.setAttribute("data-theme", "dark")');
  const surfaces = [];
  for (const material of ['prism', 'neon']) {
    assert.equal(await pick('darkAuraStyle', material), true);
    await delay(160);
    surfaces.push(await footerPixel());
  }
  assert.notDeepEqual(surfaces[0], surfaces[1], 'dark materials affect the displayed aura');
  assert.equal(await pick('darkAuraStyle', 'prism'), true);
  const horizons = [];
  for (const intensity of ['subtle', 'balanced', 'vivid']) {
    assert.equal(await pick('darkAura', intensity), true);
    await delay(160);
    horizons.push((await footerPixel()).join('/'));
  }
  assert.equal(new Set(horizons).size, 3, 'each dark horizon setting changes the displayed aura');
  assert.equal(await pick('darkAura', 'balanced'), true);
  const accent = [];
  for (const tone of ['follow', 'cobalt', 'iris', 'amber', 'mono']) {
    assert.equal(await pick('accentTone', tone), true);
    accent.push(await cssValue('html', '--prism-accent'));
  }
  assert.equal(new Set(accent).size, 5, 'all accent choices provide a distinct rendered token');
  assert.equal(await evaluate(`Boolean(document.querySelector('[data-ag-cs-row="cornerStyle"]'))`), false, 'only the original host controls the composer radius');
  for (const value of ['0', '35', '70', '100']) {
    assert.equal(await pick('ambientIntensity', value), true);
    assert.equal(await cssValue('html', '--prism-ambient-intensity'), value + '%');
    assert.match(await cssValue(shell, 'background-image'), /radial-gradient/);
  }
  for (const level of ['subtle', 'medium', 'full', 'off']) {
    assert.equal(await pick('convRipple', level), true);
    const field = await evaluate('document.querySelector("[data-ripple-mode=conv]")?.getAttribute("data-conv-level") ?? null');
    assert.equal(field, level === 'off' ? null : level);
  }
  for (const mode of ['performance', 'quality', 'balanced']) {
    assert.equal(await pick('performanceMode', mode), true);
    assert.equal(await themeAttr('data-ag-cs-perf-mode'), mode);
    assert.equal(await evaluate('!!document.querySelector(".ag-cs-conv-aura-host canvas")'), true);
  }
  for (const preset of ['focus', 'eco', 'ultra']) {
    await evaluate(`(${dialog}).querySelector('[data-ag-cs-preset="${preset}"]').click()`);
    assert.equal(await evaluate(`(${dialog}).querySelector('[data-ag-cs-preset="${preset}"]').getAttribute('aria-pressed')`), 'true');
    assert.equal(await evaluate('!!document.querySelector("[data-prism-codex-pets]")'), preset === 'ultra');
    assert.equal(await cssValue('html', '--prism-ambient-intensity'), { focus: '35%', eco: '0%', ultra: '100%' }[preset]);
  }
  assert.equal(await pick('hostLocalization', 'on'), false, 'unsupported host settings cannot change the native app');
  await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="interaction"]').click()`);
  await evaluate(`(() => {
    const response = document.createElement('div');
    response.id = 'font-sample';
    response.setAttribute('data-turn-response', '');
    const code = document.createElement('code');
    code.textContent = '=>';
    response.append('Sample ', code);
    main.append(response);
  })()`);
  for (const [mode, family] of [['system-sans', 'system-ui'], ['noto-sans', 'Noto Sans'], ['inter', 'Inter'], ['harmony', 'HarmonyOS']]) {
    await evaluate(`(() => {
      const select = (${dialog}).querySelector('[data-ag-cs-ext-select="chatFont"]');
      select.value = ${JSON.stringify(mode)};
      select.dispatchEvent(new Event('change'));
    })()`);
    assert.ok((await cssValue('#font-sample', 'font-family')).includes(family), 'rendered chat uses ' + family);
  }
  for (const [mode, family] of [['jetbrains', 'JetBrains Mono'], ['cascadia', 'Cascadia Code'], ['sfmono', 'SF Mono']]) {
    assert.equal(await pick('codeFont', mode), true);
    assert.ok((await cssValue('#font-sample code', 'font-family')).includes(family), 'rendered code uses ' + family);
  }
  const setInput = (name, value) => evaluate(`(() => {
    const input = (${dialog}).querySelector('[data-ag-cs-ext-input=' + ${JSON.stringify(name)} + ']');
    input.value = ${JSON.stringify(value)};
    input.dispatchEvent(new Event('change'));
  })()`);
  await evaluate(`(() => {
    const select = (${dialog}).querySelector('[data-ag-cs-ext-select="chatFont"]');
    select.value = 'custom';
    select.dispatchEvent(new Event('change'));
  })()`);
  await setInput('chatFontCustom', 'Courier New');
  assert.match(await cssValue('#font-sample', 'font-family'), /Courier New/);
  assert.equal(await pick('codeFont', 'custom'), true);
  await setInput('codeFontCustom', 'Prism Nonexistent Fixture Font, Courier New');
  assert.match(await cssValue('#font-sample code', 'font-family'), /Prism Nonexistent Fixture Font.*Courier New/);
  const measureFont = stack => evaluate(`(() => {
    const sample = document.querySelector('#font-sample code');
    const base = sample.getBoundingClientRect().width;
    sample.style.setProperty('font-family', ${JSON.stringify(stack)}, 'important');
    const fallback = sample.getBoundingClientRect().width;
    sample.style.removeProperty('font-family');
    return [base, fallback];
  })()`);
  const fallbackWidths = await measureFont('"Courier New", monospace');
  assert.ok(Math.abs(fallbackWidths[0] - fallbackWidths[1]) < .1, 'missing custom font falls back to Courier New metrics');
  assert.equal(await pick('codeFont', 'default'), true);
  assert.equal(await pick('codeLigatures', true), true);
  assert.match(await cssValue('#font-sample code', 'font-variant-ligatures'), /common-ligatures/);
  assert.equal(await pick('codeLigatures', false), true);
  assert.equal(await cssValue('#font-sample code', 'font-variant-ligatures'), 'none');
  for (const [preset, expected] of [['quad', [1, 1, 1, 1, false]], ['quad-minis', [1, 1, 1, 1, true]], ['crab', [1, 1, 0, 0, false]]]) {
    assert.equal(await pick('mascot', preset), true);
    assert.deepEqual(await evaluate(`(() => {
      const { c, k, d, w, minis } = fixturePetStage.getDebugState().roster;
      return [c, k, d, w, minis];
    })()`), expected);
  }
  await evaluate(`(${dialog}).querySelector('[data-ag-mascot-stage-open]').click()`);
  const duckSlot = `(${dialog}).querySelector('[data-ag-stage-slot="d"]')`;
  await evaluate(`(${duckSlot}).scrollIntoView({block:'nearest'})`);
  await click(duckSlot);
  const customRoster = await evaluate('fixturePetStage.getDebugState().roster');
  assert.deepEqual([customRoster.c, customRoster.k, customRoster.d, customRoster.w], [1, 1, 1, 0]);
  const dualPreset = `(${dialog}).querySelector('[data-ag-stage-preset="crab"]')`;
  await evaluate(`(${dualPreset}).scrollIntoView({block:'nearest'})`);
  await click(dualPreset);
  await evaluate(`(${dialog}).querySelector('#ag-cs-settings-sec').__agMascotStageApi.close()`);
  assert.equal(await pick('placeholderStyle', 'host'), true);
  assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-placeholder]"), "::before").content'), '"Native composer"');
  assert.equal(await pick('placeholderStyle', 'studio'), true);
  const beforePlaceholder = () => evaluate('getComputedStyle(document.querySelector("[data-placeholder]"), "::before").content');
  const studioPlaceholder = await beforePlaceholder();
  assert.notEqual(studioPlaceholder, '"Native composer"');
  assert.notEqual(studioPlaceholder, 'none');
  await evaluate(`(() => {
    const paragraph = document.querySelector('[data-empty-paragraph][data-placeholder]');
    const prediction = document.createElement('span');
    prediction.dataset.cumberbatch = '';
    prediction.setAttribute('contenteditable','false');
    prediction.setAttribute('aria-hidden','true');
    prediction.inert = true;
    prediction.textContent = 'Synthetic inline completion remains visible';
    paragraph.append(prediction, document.createElement('br'));
  })()`);
  assert.equal(await beforePlaceholder(), 'none', 'the native completion takes precedence over the Studio placeholder');
  assert.equal(await evaluate(`document.querySelector('[data-cumberbatch]').checkVisibility()`), true);
  assert.equal(await pick('placeholderStyle', 'host'), true);
  assert.equal(await beforePlaceholder(), 'none', 'the host placeholder also stays hidden during completion');
  await evaluate(`document.querySelector('[data-cumberbatch]').remove()`);
  assert.equal(await beforePlaceholder(), '"Native composer"');
  assert.equal(await pick('placeholderStyle', 'studio'), true);
  assert.equal(await beforePlaceholder(), studioPlaceholder);
  for (const allow of [false, true]) {
    assert.equal(await pick('composerRestyle', allow), true);
    assert.equal(await evaluate('document.querySelector("[data-composer-body]").hasAttribute("data-prism-codex-composer")'), allow);
    assert.equal(await pick('sidebarRestyle', allow), true);
    assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-app-action-sidebar-thread-selected=true]"), "::after").content') !== 'none', allow);
  }
  const rowHeight = () => evaluate('document.querySelector("[data-app-action-sidebar-thread-row]").getBoundingClientRect().height');
  assert.equal(await pick('sidebarCompact', false), true);
  const normalHeight = await rowHeight();
  assert.equal(await pick('sidebarCompact', true), true);
  const compactHeight = await rowHeight();
  assert.ok(compactHeight < normalHeight, 'compact sidebar reduces actual row height');
  assert.equal(await pick('sidebarRestyle', false), true);
  assert.equal(await rowHeight(), normalHeight, 'native row height returns when sidebar theming is off');
  assert.equal(await pick('sidebarRestyle', true), true);
  assert.equal(await pick('sidebarCompact', false), true);
  const extraNav = 'button[data-sidebar-destination="builtin:automations"]';
  const foldSelector = '[data-prism-codex-nav-toggle]';
  assert.equal(await pick('sidebarNavFold', 'on'), true);
  assert.equal(await cssValue(extraNav, 'display'), 'none');
  assert.notEqual(await cssValue('button[data-sidebar-destination="builtin:projects"]', 'display'), 'none');
  await evaluate(`new Promise(resolve => {
    (${dialog}).addEventListener('close', () => { document.querySelector(${JSON.stringify(foldSelector)}).focus(); resolve(); }, {once:true});
    (${dialog}).close();
  })`);
  await key(' ', 32);
  assert.notEqual(await cssValue(extraNav, 'display'), 'none', 'keyboard expands extra navigation');
  await evaluate(`document.querySelector(${JSON.stringify(extraNav)}).setAttribute('aria-current','page')`);
  await key(' ', 32);
  assert.notEqual(await cssValue(extraNav, 'display'), 'none', 'folded navigation keeps the current native destination');
  await evaluate(`document.querySelector(${JSON.stringify(extraNav)}).removeAttribute('aria-current'); (${trigger}).click()`);
  assert.equal(await pick('sidebarNavFold', 'off'), true);
  assert.notEqual(await cssValue(extraNav, 'display'), 'none');
  await evaluate(`(() => {
    const scroll = document.createElement('div');
    scroll.id = 'native-scroll-sample';
    scroll.setAttribute('data-app-action-timeline-scroll', '');
    Object.assign(scroll.style, { width: '100px', height: '40px', overflowY: 'auto' });
    const contents = document.createElement('div');
    contents.style.height = '300px';
    const button = document.createElement('button');
    button.className = 'group/scroll-to-bottom';
    button.textContent = 'Scroll to bottom';
    button.onclick = () => { window.nativeScrollCount = (window.nativeScrollCount || 0) + 1; };
    contents.append(button);
    scroll.append(contents);
    main.append(scroll);
  })()`);
  const checkScroll = () => evaluate(`(() => {
    const scroll = document.getElementById('native-scroll-sample');
    scroll.scrollTop = 0;
    scroll.querySelector('button').click();
    return scroll.scrollTop;
  })()`);
  assert.equal(await pick('scrollBottomMotion', 'smooth'), true);
  assert.equal(await checkScroll(), 0, 'smooth preserves Codex handling');
  assert.equal(await pick('scrollBottomMotion', 'instant'), true);
  assert.equal(await checkScroll(), 260, 'instant takes the native pane to the bottom');
  assert.equal(await evaluate('nativeScrollCount'), 2, 'both choices preserve the native click');
  await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="interaction"]').click()`);
  assert.equal(await evaluate(`document.querySelector('[data-ag-cs-group="interaction"] [data-ag-cs-row="effortSliderModule"]').checkVisibility()`), true);
  await evaluate('fixture.effortMenu()');
  for (const mode of ['off', 'on', 'auto']) {
    assert.equal(await pick('effortSliderModule', mode), true);
    assert.equal(await evaluate(`!!${effortAnimation}`), mode !== 'off', 'the toggle affects the native effort control animation');
  }
  await evaluate('document.getElementById("effort-menu").remove()');
  await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="appearance"]').click()`);
  assert.equal(await evaluate(`document.querySelector('[data-ag-cs-group="appearance"] [data-ag-cs-row="telemetryModule"]').checkVisibility()`), true);
  for (const mode of ['off', 'on', 'auto']) {
    assert.equal(await pick('telemetryModule', mode), true);
    assert.equal(await evaluate('!!document.querySelector("[data-ag-prism-pulse-bar]")'), mode !== 'off');
    assert.equal(await evaluate('!!document.querySelector("[role=img].text-codex-description").getClientRects().length'), mode === 'off');
  }
  await evaluate(`(() => {
    const toolbar = document.querySelector('[data-composer-trailing-controls] > div');
    const vendorBar = document.createElement('div');
    vendorBar.id = 'ag-pulse-status-bar';
    toolbar.append(vendorBar);
    window.compatibilityFixtureBar = vendorBar;
  })()`);
  assert.equal(await pick('telemetryModule', 'off'), true);
  await evaluate(`(() => {
    const controller = window.__agPrismTelemetry;
    const sync = controller.sync;
    window.quotaSyncHistory = [];
    controller.sync = function (configuration) {
      const state = sync.call(this, configuration);
      quotaSyncHistory.push([state.mode, state.mountedCount, state.pollIntervalMs]);
      return state;
    };
    window.restoreQuotaSync = () => { controller.sync = sync; };
  })()`);
  const bothQuota = `document.querySelector('[data-ag-cs-ext-qmode="both"]')`;
  const setLegacyQuota = mode => evaluate(`(() => {
    const key = 'prism-for-codex.settings';
    const config = JSON.parse(localStorage.getItem(key));
    config.telemetryQuotaMode = '${mode}';
    const value = JSON.stringify(config);
    localStorage.setItem(key, value);
    dispatchEvent(new StorageEvent('storage', { key, newValue: value }));
  })()`);
  assert.equal(await evaluate(`Boolean(${bothQuota})`), false, 'the obsolete footer quota setting is removed');
  await setLegacyQuota('both');
  const quotaHistory = await evaluate('quotaSyncHistory');
  assert.ok(quotaHistory.length > 0 && quotaHistory.every(value => JSON.stringify(value) === '["off",0,0]'),
    'changing a quota layout while off cannot re-enable or briefly restart the dashboard: ' + JSON.stringify(quotaHistory));
  assert.equal(await evaluate('Boolean(document.querySelector("[data-ag-prism-pulse-bar]") )'), false);
  await evaluate('restoreQuotaSync()');
  assert.equal(await pick('telemetryModule', 'auto'), true);
  assert.deepEqual(await evaluate(`(() => {
    const ctl = window.__agPrismTelemetry.getState();
    return [ctl.mode, ctl.yieldedToExternal, ctl.mountedCount, compatibilityFixtureBar.getAttribute('data-ag-prism-hidden')];
  })()`), ['auto', true, 0, null], 'Auto yields only to the already present compatible bar');
  assert.equal(await pick('telemetryModule', 'on'), true);
  assert.deepEqual(await evaluate(`(() => {
    const ctl = window.__agPrismTelemetry.getState();
    return [ctl.mode, ctl.yieldedToExternal, ctl.mountedCount, compatibilityFixtureBar.getAttribute('data-ag-prism-hidden')];
  })()`), ['on', false, 1, '1'], 'On selects the built-in bar while avoiding an overlap');
  await evaluate('compatibilityFixtureBar.remove()');
  assert.equal(await pick('telemetryModule', 'auto'), true);
  await evaluate(`window.__codexPrism.update('99999999-9999-4999-8999-999999999999', {
    model:'GPT test', fill:.12, window:475000, used:57000,
    limits:[{minutes:300,usedPercent:30},{minutes:10080,usedPercent:70}] });`);
  for (const legacyMode of ['both', 'compact']) {
    await setLegacyQuota(legacyMode);
    await delay(120);
    assert.deepEqual(await evaluate(footerStats), { chips:['cache', 'context'], beforeModel:true });
    assert.deepEqual(await evaluate(`['context-five-quota','context-week-quota'].map(id =>
      (${card}).querySelector('#'+id).textContent)`), ['70%', '30%'], 'both quota values remain in the shared card');
  }
  await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="appearance"]').click()`);
  const saved = await evaluate('JSON.parse(localStorage.getItem("prism-for-codex.settings"))');
  assert.equal(saved.cornerStyle, undefined);
  assert.equal(saved.hostLocalization, undefined);
  const aboutTab = `(${dialog}).querySelector('[data-ag-cs-subtab="about"]')`;
  const aboutLabels = { 'zh-CN': '关于', en: 'About' };
  for (const lang of ['zh-CN', 'zh-TW', 'ja', 'ko', 'es', 'fr', 'de', 'tr', 'en']) {
    assert.equal(await pick('language', lang), true);
    assert.equal(await evaluate(`(${dialog}).querySelector('#ag-cs-settings-sec').dataset.agCsLang`), lang);
    if (aboutLabels[lang]) assert.equal(await evaluate(`(${aboutTab}).textContent`), aboutLabels[lang]);
  }
  if (process.env.PRISM_TEST_SETTINGS_INVENTORY) {
    const inventory = await evaluate(`[...(${dialog}).querySelectorAll('[data-ag-cs-group]')].map(group => [
      group.dataset.agCsGroup, [...group.querySelectorAll('[data-ag-cs-row]')].map(row => ({
        key: row.dataset.agCsRow, title: row.querySelector('[data-k=t]')?.textContent, supported: !row.hasAttribute('data-prism-codex-unsupported'),
        choices: [...row.querySelectorAll('button[data-ag-cs-key], button[data-ag-cs-ext-key], option')].map(b =>
          [b.textContent, b.dataset.agCsVal ?? b.dataset.agCsExtVal ?? b.dataset.agCsExtPerf ?? b.value]),
      }))
    ])`);
    writeFileSync(process.env.PRISM_TEST_SETTINGS_INVENTORY, JSON.stringify(inventory, null, 2));
  }
  if (process.env.PRISM_TEST_SETTINGS_SCREENSHOT) {
    assert.equal(await pick('language', 'zh-CN'), true);
    await evaluate(`(${dialog}).scrollTop = 0`);
    await delay(220);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(process.env.PRISM_TEST_SETTINGS_SCREENSHOT, Buffer.from(shot.data, 'base64'));
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 640, deviceScaleFactor: 1, mobile: false });
  assert.deepEqual(await evaluate(`(() => {
    const dialog = (${dialog}), r = dialog.getBoundingClientRect();
    const tablist = dialog.querySelector('[role=tablist]');
    return [r.left >= 0 && r.right <= innerWidth, r.height <= innerHeight, tablist.scrollWidth <= tablist.clientWidth];
  })()`), [true, true, true], 'narrow settings remain within the viewport');
  await send('Emulation.clearDeviceMetricsOverride');
  await key('Escape', 27);
  assert.equal(await evaluate(`(${dialog}).open`), false);
  for (let i = 0; i < 10 && !await evaluate(`document.activeElement === (${trigger})`); i++) await delay(16);
  assert.equal(await evaluate(`document.activeElement === (${trigger})`), true);
  await evaluate(`(${trigger}).click(); fixture.permissionWarning(true)`);
  for (let i = 0; i < 15 && !await evaluate(`(${trigger}).disabled && !(${dialog}).open`); i++) await delay(20);
  assert.deepEqual(await evaluate(`({
    disabled: (${trigger}).disabled, open: (${dialog}).open,
    warning: !!document.getElementById('warning')?.checkVisibility({ visibilityProperty: true }),
    warningTagged: !!document.querySelector('[data-prism-codex-warning-visible]'),
  })`), { disabled: true, open: false, warning: true, warningTagged: true }, 'native safety notice takes precedence over settings');
  await click(railQuota);
  assert.equal(await evaluate(`(${railQuota}).getAttribute('aria-expanded') === 'true' && (${trigger}).disabled`), true,
    'blocking Prism settings during the warning preserves the native usage action');
  await click(railQuota);
  await evaluate('document.querySelector("#warning button").click()');
  await delay(65);
  assert.equal(await evaluate(`(${trigger}).disabled`), false);
  await evaluate(`(${trigger}).click(); (${dialog}).querySelector('[data-ag-cs-cfg-action="reset"]').click()`);
  assert.equal(await cssValue('[data-prism-codex-composer]', 'border-top-left-radius'), '22px');
  await evaluate('fixture.scene("home"); window.__codexPrism.refresh()');
  const studio = '.ag-cs-home-panel-seat';
  const visibleStudioHeight = () => evaluate(`document.querySelector(${JSON.stringify(studio)})?.getBoundingClientRect().height || 0`);
  const greetingAlignment = () => cssValue('[data-feature=game-source]', 'text-align');
  for (const [layout, alignment] of [['classic', 'center'], ['off', 'end'], ['studio', 'start']]) {
    assert.equal(await pick('homeLayout', layout), true);
    const selection = await evaluate('window.__codexPrism.homeSessionIds()');
    assert.equal(Array.isArray(selection), layout === 'studio', 'only Studio requests usage history');
    await evaluate('window.__codexPrism.updateHome({records:[],limits:[]})');
    assert.equal(await greetingAlignment(), alignment);
    assert.equal((await visibleStudioHeight()) > 0, layout === 'studio');
  }
  assert.equal(await pick('logoInk', 'foreground'), true);
  const badgeFill = await cssValue('.Greeting-fixture svg', 'fill');
  assert.equal(await pick('logoInk', 'accent'), true);
  assert.notEqual(await cssValue('.Greeting-fixture svg', 'fill'), badgeFill, 'the greeting SVG paints the selected ink');
  const closeSettings = () => evaluate(`new Promise(resolve => {
    const dialog = (${dialog}); dialog.addEventListener('close', resolve, {once:true}); dialog.close();
  })`);
  const openSettings = () => evaluate(`(${trigger}).click()`);
  for (const [theme, layout] of [['light', 'off'], ['dark', 'studio']]) {
    assert.equal(await pick('homeLayout', layout), true);
    await evaluate(`document.documentElement.dataset.theme = "${theme}"; fixture.scene('home')`);
    await closeSettings();
    await send('Emulation.setDeviceMetricsOverride', { width: 640, height: 515, deviceScaleFactor: 1, mobile: false });
    await settleQueue();
    const home = '[data-composer-utility-bar-variant="home"]';
    assert.equal(await cssValue(home + ' [data-composer-body]', 'border-radius'), '22px');
    assert.equal(await evaluate(`(() => {
      const box = document.querySelector('${home} [data-composer-body]');
      return [...box.querySelectorAll('button[data-fixture-home-action], [data-composer-navigation-target], [data-selected-reasoning-effort]')]
        .filter(button => {
          const r = button.getBoundingClientRect();
          return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }).length;
    })()`), 4, 'all native home buttons remain independently hittable in ' + layout);
    if (process.env.PRISM_TEST_HOME_PREFIX) {
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(process.env.PRISM_TEST_HOME_PREFIX + '-' + theme + '.png', Buffer.from(shot.data, 'base64'));
    }
    await click(`document.querySelector('[data-fixture-home-action="attachment"]')`);
    assert.equal(await evaluate('homeActions.at(-1)'), 'attachment');
    const start = await evaluate('fixture.frames.length');
    await click(`document.querySelector('[data-fixture-home-action="send"]')`);
    for (let i = 0; i < 35 && !await evaluate('fixture.frames.at(-1).phase === "conversation"'); i++) await delay(25);
    const transition = await evaluate(`fixture.frames.slice(${start}).filter(frame => frame.phase !== 'home')`);
    assert.deepEqual([...new Set(transition.map(frame => frame.phase))], ['waiting-without-composer', 'waiting', 'conversation']);
    const palette = transition[0].theme;
    assert.ok(transition.every(frame => frame.theme === palette && (frame.phase === 'waiting-without-composer' ? frame.surface : frame.gradient)));
    assert.ok(transition.filter(frame => frame.phase !== 'waiting-without-composer').every(frame => frame.fill === 'rgba(0, 0, 0, 0)'));
    await send('Emulation.clearDeviceMetricsOverride');
    await evaluate('fixture.scene("home"); window.__codexPrism.refresh()');
    await openSettings();
  }
  await t.test('Studio reads scoped local conversations and refreshes recorded quotas', async () => {
    await closeSettings();
    const snapshot = { records: [{
      cascadeId: '11111111-2222-4333-8444-555555555555',
      days: { '2026-12-02': { calls: 1, total: 240, input: 100, cacheRead: 60,
        models: { 'fixture-model': { total: 240, input: 100, cacheRead: 60 } } } },
    }], limits: [] };
    const ids = await evaluate(`(() => {
      const rows = [...document.querySelectorAll('[data-app-action-sidebar-thread-row]')];
      rows[0].dataset.appActionSidebarThreadId = 'local:device-scope-1:11111111-2222-4333-8444-555555555555';
      rows[1].dataset.appActionSidebarThreadId = 'local:22222222-2222-4333-8444-555555555555';
      window.__codexPrism.refresh();
      return window.__codexPrism.homeSessionIds();
    })()`);
    assert.deepEqual(ids, [snapshot.records[0].cascadeId, '22222222-2222-4333-8444-555555555555']);
    assert.equal(await evaluate(`window.__codexPrism.updateHome(${JSON.stringify(snapshot)})`), true);
    await click(`document.querySelector('.ag-cs-home-tab[data-tab="models"]')`);
    assert.ok(await evaluate(`document.querySelector('.ag-cs-home-panel-body').textContent.includes('fixture-model')`));
    await click(`document.querySelector('.ag-cs-home-tab[data-tab="quotas"]')`);
    const button = "document.querySelector('.ag-cs-quota-refresh')";
    assert.equal(await evaluate(`window.__codexPrism.homeRefreshId()`), 0, 'visiting the quota tab does not request a forced reload');
    await click(button);
    const request = await evaluate(`[window.__codexPrism.homeRefreshId(), (${button}).disabled]`);
    assert.ok(request[0] > 0 && request[1], 'manual refresh queues a local reload and shows pending feedback');
    assert.equal(await evaluate(`window.__codexPrism.updateHome(${JSON.stringify(snapshot)})`), true);
    assert.equal(await evaluate(`window.__codexPrism.homeRefreshId()`), request[0], 'an automatic poll cannot complete a manual request');
    const updated = { ...snapshot, limits: [{ usedPercent: 25, minutes: 300 }] };
    assert.equal(await evaluate(`window.__codexPrism.updateHome(${JSON.stringify(updated)}, ${request[0]})`), true);
    await waitFor(`!window.__codexPrism.homeRefreshId() && !(${button}).disabled`, 'the matching reply clears pending feedback');
    assert.ok(await evaluate(`document.querySelector('.ag-cs-quota-grid').checkVisibility()`), 'recorded quotas render after refresh');
    await click(button);
    const sameRequest = await evaluate('window.__codexPrism.homeRefreshId()');
    assert.ok(sameRequest > request[0]);
    await evaluate(`window.__codexPrism.updateHome(${JSON.stringify(updated)}, ${sameRequest})`);
    await waitFor(`!window.__codexPrism.homeRefreshId() && !(${button}).disabled`, 'unchanged data still completes a manual refresh');
    await openSettings();
  });
  assert.equal(await pick('homeRipple', true), true);
  assert.equal(await pick('homeGlow', true), true);
  const homeOptics = () => evaluate(`(() => {
    const surface = document.querySelector('[data-prism-codex-surface="home"]');
    return { canvas: !!surface.querySelector('.ag-cs-ripple-host'), background: getComputedStyle(surface).backgroundImage };
  })()`);
  const homePixels = [];
  for (const layout of ['studio', 'off', 'classic']) {
    assert.equal(await pick('homeLayout', layout), true);
    await closeSettings();
    await delay(230);
    assert.equal((await homeOptics()).canvas, layout !== 'off', 'native home suspends both effects and restoring a layout restores the saved optics');
    if (layout === 'off') assert.equal((await homeOptics()).background, 'none', 'native home clears the prepaint horizon too');
    homePixels.push(await footerPixel());
    await openSettings();
  }
  assert.notDeepEqual(homePixels[0], homePixels[1], 'native home removes the painted bottom glow');
  assert.notDeepEqual(homePixels[1], homePixels[2], 'classic home brings back the saved bottom glow');
  await t.test('an opaque native workspace exposes home optics with wallpaper off', async () => {
    const point = await evaluate(`(() => {
      const surface = document.querySelector('[data-prism-codex-surface="home"]');
      const backing = document.createElement('div');
      backing.id = 'fixture-home-workspace-backing';
      backing.style.cssText = 'position:absolute;inset:0;isolation:isolate;background-color:var(--prism-content)';
      for (const child of [...surface.children]) {
        if (!child.matches('.ag-cs-ripple-host')) backing.append(child);
      }
      surface.append(backing);
      window.__codexPrism.refresh();
      const bounds = surface.getBoundingClientRect();
      return [Math.floor(bounds.right - 40), Math.floor(bounds.bottom - 12)];
    })()`);
    try {
      await closeSettings();
      await delay(200);
      const backing = '#fixture-home-workspace-backing';
      assert.equal(await cssValue(backing, 'background-color'), 'rgba(0, 0, 0, 0)',
        'Studio or classic home reveals the optics through the native workspace');
      const glowPixel = await pixels(...point, 1, 1);
      await openSettings();
      assert.equal(await pick('homeLayout', 'off'), true);
      await closeSettings();
      await delay(200);
      assert.notEqual(await cssValue(backing, 'background-color'), 'rgba(0, 0, 0, 0)',
        'native home retains the original workspace fill');
      assert.notDeepEqual(await pixels(...point, 1, 1), glowPixel,
        'the embedded optics change pixels through the native backing');
    } finally {
      await evaluate('fixture.scene("home"); window.__codexPrism.refresh()');
      if (await evaluate(`!(${dialog}).open`)) await openSettings();
    }
  });
  assert.equal(await pick('homeLayout', 'studio'), true);
  const motionDurations = {};
  for (const [mode, duration] of [['off', null], ['subtle', 120], ['standard', 160], ['ultra', 160]]) {
    assert.equal(await pick('motionLevel', mode), true);
    await closeSettings();
    await openSettings();
    const actual = await evaluate(`(${dialog}).getAnimations().find(a =>
      a.animationName === 'prism-settings-appear')?.effect.getTiming().duration ?? null`);
    assert.equal(actual, duration, mode + ' sets the actual panel animation');
    motionDurations[mode] = actual;
  }
  const glowSamples = [];
  assert.equal(await pick('homeRipple', false), true);
  for (const enabled of [true, false]) {
    assert.equal(await pick('homeGlow', enabled), true);
    await closeSettings();
    await delay(200);
    glowSamples.push(await footerPixel());
    await openSettings();
  }
  assert.notDeepEqual(glowSamples[0], glowSamples[1], 'home glow changes bottom pixels independently of ripple');
  const ripplePixels = async () => {
    await closeSettings();
    await delay(275);
    const x = 910, y = 375;
    const before = await pixels(x, y, 52, 44);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, x, y });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, x, y });
    await delay(95);
    const after = await pixels(x, y, 52, 44);
    const changed = after.reduce((sum, value, index) => sum + (Math.abs(value - before[index]) > 3), 0);
    await openSettings();
    return changed;
  };
  for (const enabled of [false, true]) {
    assert.equal(await pick('homeRipple', enabled), true);
    const changed = await ripplePixels();
    assert.equal(changed > 24, enabled, `home ripple ${enabled} changed ${changed} sampled channels`);
  }
  assert.equal(await pick('homeGlow', true), true);
  assert.equal(await pick('homeRipple', false), true);
  const ambientSamples = {};
  for (const scale of ['0', '35', '70', '100']) {
    assert.equal(await pick('ambientIntensity', scale), true);
    await closeSettings();
    await delay(180);
    ambientSamples[scale] = await footerPixel();
    await openSettings();
  }
  const brightness = Object.values(ambientSamples).map(pixel => pixel[0] + pixel[1] + pixel[2]);
  assert.deepEqual(ambientSamples[0], [14, 14, 17, 255], 'zero hides a previously composited glow frame');
  assert.ok(brightness.every((value, index) => index === 0 || value > brightness[index - 1]),
    'ambient levels progressively brighten the same region with the glyph field disabled: ' + brightness.join(', '));
  assert.equal(await pick('homeRipple', true), true);
  await send('Emulation.setDeviceMetricsOverride', { width: 1160, height: 760, deviceScaleFactor: 2, mobile: false });
  const backingWidths = {};
  for (const mode of ['performance', 'balanced', 'quality']) {
    assert.equal(await pick('performanceMode', mode), true);
    await delay(160);
    backingWidths[mode] = await evaluate(`document.querySelector('canvas.ag-cs-ripple-canvas')?.width || 0`);
  }
  await send('Emulation.clearDeviceMetricsOverride');
  assert.ok(backingWidths.performance > 0 && backingWidths.performance < backingWidths.balanced &&
    backingWidths.balanced < backingWidths.quality, 'all three performance modes change the actual canvas backing store');
  await evaluate('fixture.scene("conversation"); window.__codexPrism.refresh()');
  const rippleOption = level => `[data-ag-cs-row="convRipple"] button[data-ag-cs-val='${JSON.stringify(level)}']`;
  const rippleLayout = `(() => {
    const row = document.querySelector('[data-ag-cs-row="convRipple"]');
    const rect = el => {
      const r = el.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height].map(n => Math.round(10 * n) / 10);
    };
    return {
      scroll: document.querySelector('.ag-cs-settings-scroll-body').scrollTop, row: rect(row),
      next: rect(row.nextElementSibling), buttons: [...row.querySelectorAll('button')].map(rect),
    };
  })()`;
  assert.equal(await pick('motionLevel', 'standard'), true);
  for (const [language, width] of [['zh-CN', 420], ['en', 1024]]) {
    await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="all"]').click()`);
    assert.equal(await pick('language', language), true);
    await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="appearance"]').click()`);
    await send('Emulation.setDeviceMetricsOverride', { width, height: 650, mobile: false, deviceScaleFactor: 1 });
    await delay(250); // The language change remounts the upstream settings entrance animation.
    await evaluate(`document.querySelector('[data-ag-cs-row="convRipple"]').scrollIntoView({ block:'center' })`);
    const baseline = await evaluate(rippleLayout);
    const pill = ".ag-cs-pill-glide";
    for (const level of ['off', 'subtle', 'medium', 'full']) {
      const selector = rippleOption(level);
      await click(`document.querySelector(${JSON.stringify(selector)})`);
      assert.equal(await evaluate(`document.activeElement.matches(${JSON.stringify(selector)}) &&
        document.activeElement.getAttribute('aria-pressed') === 'true'`), true, 'focus and selection stay on the clicked tier');
      assert.deepEqual(await evaluate(rippleLayout), baseline, 'rapid switching preserves buttons, row, neighbors and scroll in ' + language);
      assert.ok(await evaluate(`document.querySelectorAll('${pill}').length <= 1 && !document.activeElement.getAnimations().some(a =>
        a.effect?.getKeyframes().some(frame => frame.transform?.includes('translateX')))`), 'only the separate indicator can move');
    }
    assert.equal(await evaluate(`document.querySelector('${pill}')?.getAnimations().some(a => a.effect.getTiming().duration === 220)`),
      true, 'the existing upstream indicator runs on the independent pill');
    await send('Emulation.setEmulatedMedia', { features: [{ name:'prefers-reduced-motion', value:'reduce' }] });
    const reducedSelector = rippleOption('off');
    await click(`document.querySelector(${JSON.stringify(reducedSelector)})`);
    assert.equal(await evaluate(`document.querySelector('${pill}') === null && document.activeElement.matches(${JSON.stringify(reducedSelector)})`),
      true, 'reduced motion still changes the selected tier, without an indicator transition');
    assert.deepEqual(await evaluate(rippleLayout), baseline);
    await send('Emulation.setEmulatedMedia', { features: [] });
  }
  await send('Emulation.clearDeviceMetricsOverride');
  const conversationRippleSamples = {};
  for (const level of ['off', 'subtle', 'medium', 'full']) {
    assert.equal(await pick('convRipple', level), true);
    conversationRippleSamples[level] = await ripplePixels();
  }
  assert.ok(conversationRippleSamples.off <= 24, 'the disabled conversation ripple does not animate');
  assert.ok(['subtle', 'medium', 'full'].every(level => conversationRippleSamples[level] > 24),
    'each active conversation ripple paints after a real pointer press: ' + JSON.stringify(conversationRippleSamples));
  if (process.env.PRISM_TEST_EFFECT_EVIDENCE) {
    writeFileSync(process.env.PRISM_TEST_EFFECT_EVIDENCE, JSON.stringify({
      motionDurations, glowSamples, ambientSamples, backingWidths, conversationRippleSamples,
      darkMaterialPixels: surfaces, darkHorizonPixels: horizons,
      compactRowPixels: [normalHeight, compactHeight], customFontFallbackWidths: fallbackWidths,
    }, null, 2));
  }
  await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="interaction"]').click()`);
  const editor = '[data-composer-body] [role="textbox"][contenteditable="true"]';
  const selector = JSON.stringify(editor);
  const caretMarker = '.ag-cs-smooth-caret[data-ag-cs-caret-visible="1"]';
  const overlay = `document.querySelector(${JSON.stringify(caretMarker)})`;
  const transparent = 'rgba(0, 0, 0, 0)';
  async function checkCaret(visible) {
    for (let i=0;i<14;i++) {
      if (Boolean(await evaluate(`Boolean(${overlay})`)) === visible) break;
      await delay(20);
    }
    const drawn = await evaluate(`Boolean(${overlay})`);
    const state = drawn === visible ? '' : await evaluate(`(() => {
      const ed = document.querySelector(${selector}), sel = getSelection();
      return JSON.stringify({view:window.__codexPrism.status().view, focus:document.hasFocus(),
        editable:document.activeElement===ed, range:sel.rangeCount,
        children:[...ed.childNodes].map(n=>[n.nodeName,n.childNodes.length,n.getAttribute?.('data-empty-paragraph')]),
        overlay:ed.parentElement.querySelector('.ag-cs-smooth-caret')?.getAttributeNames(),
        motion:document.documentElement.dataset.agCsMotion, tint:document.documentElement.dataset.prismCodexCaretTint});
    })()`);
    assert.equal(drawn, visible, 'Prism caret ownership ' + state);
    assert.equal(await cssValue(editor, 'caret-color') === transparent, visible, 'only one caret paints');
  }
  assert.equal(await pick('motionLevel', 'standard'), true);
  assert.equal(await pick('smoothCaret', true), true);
  await closeSettings();
  await evaluate(`(() => {
    const style = document.createElement('style');
    style.id = 'fixture-composer-min-height';
    style.textContent = '[data-composer-input-layout] { padding-inline: 12px; }' +
      '[data-composer-input-layout] > * { min-height: 40px; }' +
      '[data-composer-input-layout] > [role=textbox] { font: 14px/20px system-ui; outline: none; }' +
      '[data-composer-input-layout] p { margin: 0; }';
    document.head.append(style);
  })()`);
  for (const [view, theme] of [['home','light'], ['conversation','dark']]) {
    await evaluate(`document.documentElement.dataset.theme = '${theme}'; fixture.scene('${view}'); window.__codexPrism.refresh()`);
    await evaluate(`(() => {
      const ed = document.querySelector(${selector}), p = ed.firstElementChild;
      const placeholder = p.dataset.placeholder;
      if ('${view}' === 'conversation') p.append(document.createElement('br'));
      ed.addEventListener('input', () => {
        const empty = !ed.textContent;
        p.classList.toggle('placeholder', empty);
        if (empty) {
          p.dataset.emptyParagraph = 'true';
          p.dataset.placeholder = placeholder;
        } else {
          delete p.dataset.emptyParagraph;
          delete p.dataset.placeholder;
        }
      });
    })()`);
    await click(`document.querySelector(${selector})`);
    await checkCaret(true);
    if (view === 'conversation') {
      for (const target of ['[data-sidebar-destination]', '[data-composer-body] button[data-selected-reasoning-effort]']) {
        const focusTransfer = await evaluate(`(() => {
          const caret = ${overlay};
          const destination = document.querySelector('${target}');
          destination.focus();
          const suspended = document.activeElement === destination && caret.isConnected &&
            !caret.hasAttribute('data-ag-cs-caret-visible');
          document.querySelector(${selector}).focus();
          return suspended;
        })()`);
        assert.equal(focusTransfer, true, target + ' hides the caret without rebuilding its editor');
        await checkCaret(true);
        assert.equal(await evaluate(`document.querySelectorAll('${caretMarker}').length`), 1);
      }
    }
    const emptyLine = await evaluate(`(() => {
      const p = document.querySelector(${selector}).firstElementChild;
      const text = p.getBoundingClientRect(), caret = (${overlay}).getBoundingClientRect();
      return {width:caret.width, height:caret.height, x:Math.round(caret.x), y:Math.round(caret.y),
        xGap:text.left - caret.right, top:caret.top - text.top,
        ink:getComputedStyle(${overlay}).backgroundColor.match(/\\d+/g).map(Number),
        placeholder:getComputedStyle(p, '::before').content};
    })()`);
    assert.equal(emptyLine.width, 2, 'the first focused frame uses the 2 px caret');
    assert.ok(emptyLine.height >= 16 && emptyLine.height <= 20 && Math.abs(emptyLine.xGap) <= 1 &&
      Math.abs(emptyLine.top) <= 3, 'the empty caret sits beside the first text line: ' + JSON.stringify(emptyLine));
    assert.match(emptyLine.placeholder, /Native composer|How can I help|描述/);
    await evaluate(`(${overlay}).style.animation='none'`);
    assert.deepEqual(await pixels(emptyLine.x, emptyLine.y + 7, 2, 1),
      [...emptyLine.ink, 255, ...emptyLine.ink, 255], 'both columns of the initial caret are visible');
    if (process.env.PRISM_TEST_CARET_PREFIX) {
      const clip = {x:emptyLine.x-4, y:emptyLine.y-5, width:200, height:32, scale:1};
      const shot = await send('Page.captureScreenshot', {format:'png',clip});
      writeFileSync(process.env.PRISM_TEST_CARET_PREFIX + '-empty-' + theme + '.png', Buffer.from(shot.data,'base64'));
    }
    await evaluate(`(${overlay}).style.removeProperty('animation')`);
    await send('Input.insertText', {text:'Local input'});
    await checkCaret(true);
    assert.equal(await cssValue(caretMarker, 'width'), '2px');
    assert.equal(await cssValue(caretMarker, 'box-shadow'), 'none');
    assert.equal(await cssValue(caretMarker, 'pointer-events'), 'none');
    assert.equal(await cssValue(caretMarker, 'z-index'), '-1');
    // Attachment previews change parent padding without changing the draft or selection.
    for (const padding of ['14px', '0px', '14px', '']) {
      await evaluate(`document.querySelector(${selector}).parentElement.style.paddingTop = '${padding}'`);
      await waitFor(`Math.abs((${overlay})?.getBoundingClientRect().top -
        getSelection().getRangeAt(0).getBoundingClientRect().top) <= 1`, 'caret follows attachment layout at ' + padding);
    }
    // Codex can handle a deletion in keydown without emitting input or moving the selection.
    await evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
    for (const name of ['Backspace', 'Delete']) {
      const recovered = await evaluate(`(async () => {
        const editor = document.querySelector(${selector});
        const caret = ${overlay};
        caret.removeAttribute('data-ag-cs-caret-typing');
        editor.dispatchEvent(new KeyboardEvent('keydown', { key: '${name}', bubbles: true }));
        await new Promise(requestAnimationFrame);
        return caret.hasAttribute('data-ag-cs-caret-typing') && getComputedStyle(caret).opacity === '1';
      })()`);
      assert.ok(recovered, name + ' restores a solid caret even without input or selectionchange');
    }
    await evaluate(`(${overlay}).remove()`);
    await checkCaret(true);

    await key('ArrowLeft', 37);
    assert.equal(await evaluate('getSelection().anchorOffset'), 10);
    await delay(80);
    const heights = await evaluate(`(() => {
      const ed = document.querySelector(${selector}), caret = (${overlay}).getBoundingClientRect();
      return {text:getSelection().getRangeAt(0).getBoundingClientRect().height,
        caret:caret.height, editor:getComputedStyle(ed).minHeight};
    })()`);
    assert.equal(heights.editor, '40px', 'the native input keeps its minimum height');
    assert.ok(heights.text >= 15 && Math.abs(heights.caret - heights.text) <= 1,
      'the 2 px caret matches the text line despite the host minimum: ' + JSON.stringify(heights));
    const offset = await evaluate(`(() => {
      const b = (${overlay}).getBoundingClientRect(), range = getSelection().getRangeAt(0).getBoundingClientRect();
      return [b.x-range.x,b.y-range.y];
    })()`);
    assert.ok(offset.every(delta => Math.abs(delta) <= 1), 'the 2 px caret stays aligned to the native selection: ' + offset);
    await evaluate(`(() => {
      const ed = document.querySelector(${selector}), selection = getSelection();
      window.fixtureCaretMarkup = { nodes: [...ed.childNodes], anchor: selection.anchorNode, offset: selection.anchorOffset };
      ed.style.height = 'auto';
      ed.replaceChildren(document.createElement('p'));
    })()`);
    const fontSamples = [];
    for (const location of ['normal', 'large', 'after-large']) {
      const expected = await evaluate(`(() => {
        const p = document.querySelector(${selector}).firstElementChild;
        const normal = document.createTextNode('Normal ');
        const large = document.createElement('strong');
        large.style.fontSize = '32px';
        large.textContent = '大字号';
        p.replaceChildren(normal, large);
        const native = document.createRange();
        const text = '${location}' === 'normal' ? normal : large.firstChild;
        native.setStart(text, text.length);
        native.collapse(true);
        if ('${location}' === 'after-large') getSelection().collapse(p, p.childNodes.length);
        else getSelection().collapse(text, text.length);
        const { x, y, height } = native.getBoundingClientRect();
        return [x, y, height];
      })()`);
      await checkCaret(true);
      await delay(90);
      const painted = await evaluate(`(() => {
        const { x, y, height, width } = (${overlay}).getBoundingClientRect();
        return [x, y, height, width];
      })()`);
      assert.equal(painted[3], 2, 'the caret stays 2 px wide for mixed sizes');
      assert.ok(expected.every((value, index) => Math.abs(painted[index] - value) <= 1),
        `${view} ${location}: expected native caret ${expected}, drew ${painted}`);
      fontSamples.push(painted[2]);
    }
    assert.ok(fontSamples[1] >= fontSamples[0] + 12, 'large text gets a proportionally taller caret');
    t.diagnostic(`${view} mixed-size caret heights ${fontSamples.join('/')}`);
    await evaluate(`(() => {
      const ed = document.querySelector(${selector}), { nodes, anchor, offset } = window.fixtureCaretMarkup;
      ed.style.removeProperty('height');
      ed.replaceChildren(...nodes);
      getSelection().collapse(anchor, offset);
      delete window.fixtureCaretMarkup;
    })()`);

    if (process.env.PRISM_TEST_CARET_PREFIX) {
      const box = await evaluate(`(() => {const r=(${overlay}).getBoundingClientRect();
        return {x:Math.round(r.x)-110,y:Math.round(r.y)-8,width:185,height:45,scale:1};})()`);
      await evaluate(`(${overlay}).style.animation='none'`);
      const shot = await send('Page.captureScreenshot', {format:'png',clip:box});
      writeFileSync(process.env.PRISM_TEST_CARET_PREFIX + '-' + theme + '.png', Buffer.from(shot.data,'base64'));
      await evaluate(`(${overlay}).style.removeProperty('animation')`);
    }
    await evaluate(`(() => {
      const widget = document.createElement('span');
      widget.setAttribute('data-cumberbatch','');
      widget.contentEditable = 'false';
      widget.textContent = ' completion';
      document.activeElement.append(widget);
    })()`);
    await checkCaret(false);
    assert.ok(await evaluate('document.querySelector("[data-cumberbatch]").checkVisibility()'));
    await evaluate('document.querySelector("[data-cumberbatch]").remove()');
    await checkCaret(true);
    assert.equal(await evaluate(`document.activeElement.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true,cancelable:true}))`),true);
    await checkCaret(false);
    await evaluate(`document.activeElement.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}))`);
    await checkCaret(true);
    assert.equal(await evaluate('document.activeElement.textContent'), 'Local input');
    await evaluate("window.dispatchEvent(new Event('blur'))");
    await checkCaret(false);
    await evaluate("window.dispatchEvent(new Event('focus'))");
    await checkCaret(true);
    await evaluate('getSelection().selectAllChildren(document.activeElement)');
    await key('Backspace', 8);
    assert.equal(await evaluate('document.activeElement.textContent'), '');
    await checkCaret(true);
  }
  await evaluate(`document.getElementById('fixture-composer-min-height').remove()`);
  await openSettings();
  await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="interaction"]').click()`);
  assert.equal(await pick('smoothCaret', false), true);
  await closeSettings();
  await click(`document.querySelector(${selector})`);
  await checkCaret(false);
  assert.equal(await cssValue(editor, 'caret-color'), await cssValue(editor, 'color'), 'turning off the theme caret returns native color');
  await t.test('typing particles follow committed native input and fully go idle', async () => {
    const particles = '[data-prism-typing-particle]';
    const count = () => evaluate(`document.querySelectorAll('${particles}').length`);
    const focusEditor = () => click(`document.querySelector(${selector})`);
    const chooseEffect = async mode => {
      await openSettings();
      await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="interaction"]').click()`);
      assert.equal(await pick('typingEffects', mode), true);
      assert.equal(await evaluate('JSON.parse(localStorage.getItem("prism-for-codex.settings")).typingEffects'), mode);
      await closeSettings();
      await focusEditor();
    };
    const finishFrame = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    const captureTypingGeometry = `(() => {
      const data = Object.getOwnPropertyDescriptor(InputEvent.prototype, 'data');
      const measure = Range.prototype.getClientRects;
      let inInput = false;
      let synchronousReads = 0;
      const endInput = () => { inInput = false; };
      document.addEventListener('input', endInput);
      Object.defineProperty(InputEvent.prototype, 'data', {
        ...data,
        get() {
          if (this.type === 'input' && this.isTrusted) inInput = true;
          return data.get.call(this);
        },
      });
      Range.prototype.getClientRects = function () {
        if (inInput) synchronousReads++;
        return measure.call(this);
      };
      window.fixtureEndTypingGeometry = () => {
        document.removeEventListener('input', endInput);
        Object.defineProperty(InputEvent.prototype, 'data', data);
        Range.prototype.getClientRects = measure;
        delete window.fixtureEndTypingGeometry;
        return synchronousReads;
      };
    })()`;
    await evaluate(captureTypingGeometry);
    await evaluate(`document.addEventListener('input', event => {
      const editor = event.target;
      requestAnimationFrame(() => {
        window.firstEditFrame = [editor.textContent.includes('Rainbow'), document.querySelectorAll('${particles}').length];
      });
    }, { once: true })`);
    try {
      await send('Input.insertText', { text: 'Rainbow' });
      await finishFrame();
      assert.deepEqual(await evaluate('window.firstEditFrame'), [true, 0], 'the first edit paints before its particles');
    } finally {
      assert.equal(await evaluate('fixtureEndTypingGeometry()'), 0, 'typing effects do not measure a range during native input');
    }
    assert.equal(await evaluate(`document.querySelectorAll('[data-prism-typing-particle="rainbow"]').length`), 8,
      'typing effects default to rainbow');
    const effects = [
      ['glow', 3, 310, 5], ['rainbow', 8, 420, 6],
      ['fireworks', 12, 560, 8], ['stars', 7, 450, 10],
    ];
    for (const [mode, expected, duration, width] of effects) {
      await evaluate(`document.documentElement.dataset.theme = '${mode === 'stars' ? 'light' : 'dark'}'`);
      await chooseEffect(mode);
      await send('Input.insertText', { text: 'x' });
      await finishFrame();
      assert.equal(await evaluate(`document.querySelectorAll('[data-prism-typing-particle="${mode}"]').length`), expected);
      assert.equal(await cssValue(particles, 'pointer-events'), 'none');
      assert.equal(await cssValue(particles, 'width'), width + 'px');
      if (mode === 'stars') {
        assert.match(await cssValue(particles, 'background-color'), /^rgb\((166, 90, 0|197, 120, 0|135, 97, 11)\)$/,
          'stars use a deeper gold on light backgrounds');
      }
      const timing = await evaluate(`[...document.querySelectorAll('${particles}')].map(node =>
        node.getAnimations().find(animation => animation.playState === 'running')?.effect.getTiming().duration)`);
      assert.deepEqual(timing, Array(expected).fill(duration), 'each visible particle animates for its preset duration');
      if (mode !== 'glow') {
        await evaluate(`document.querySelectorAll('${particles}').forEach(node => {
          for (const animation of node.getAnimations()) animation.currentTime = ${duration * .45};
        })`);
        const spread = await evaluate(`(() => {
          const rects = [...document.querySelectorAll('${particles}')].map(node => node.getBoundingClientRect());
          return Math.max(...rects.map(rect => rect.right)) - Math.min(...rects.map(rect => rect.left));
        })()`);
        assert.ok(spread >= 27, mode + ' visibly fans out from the caret');
        if (mode === 'fireworks') {
          const quadrants = await evaluate(`new Set([...document.querySelectorAll('${particles}')].map(node => {
            const rect = node.getBoundingClientRect();
            const right = rect.left + rect.width / 2 > parseFloat(node.style.left);
            const below = rect.top + rect.height / 2 > parseFloat(node.style.top);
            return String(right) + String(below);
          })).size`);
          assert.equal(quadrants, 4, 'fireworks burst in all four directions');
        }
        if (process.env.PRISM_TEST_TYPING_VISUAL_PREFIX) {
          const screenshot = await send('Page.captureScreenshot', { format: 'png' });
          writeFileSync(process.env.PRISM_TEST_TYPING_VISUAL_PREFIX + '-' + mode + '.png', Buffer.from(screenshot.data, 'base64'));
        }
      }
      await delay(duration + 60);
      assert.equal(await count(), 0, 'effects leave no particle nodes between keystrokes');
    }
    await evaluate('document.documentElement.dataset.theme = "dark"');
    await send('Input.imeSetComposition', { text: 'zhong', selectionStart: 5, selectionEnd: 5 });
    await finishFrame();
    assert.equal(await count(), 0, 'IME preedit is quiet');
    await send('Input.insertText', { text: '中' });
    await waitFor(`document.querySelectorAll('${particles}').length === 7`, 'confirmed IME text produces one burst after the input settles');
    assert.match(await evaluate('document.activeElement.textContent'), /中/);
    await delay(500);
    await send('Input.imeSetComposition', { text: 'test', selectionStart: 4, selectionEnd: 4 });
    await send('Input.imeSetComposition', { text: '', selectionStart: 0, selectionEnd: 0 });
    await finishFrame();
    assert.equal(await count(), 0, 'canceling IME preedit remains quiet');
    await send('Input.insertText', { text: 'x' });
    await waitFor(`document.querySelectorAll('${particles}').length === 7`, 'ordinary typing works again after canceling IME preedit');
    await delay(500);
    await key('Backspace', 8);
    assert.equal(await count(), 0, 'deleting never produces a burst');
    await evaluate(`(() => {
      const hint = document.createElement('span');
      hint.id = 'fixture-typing-suggestion';
      hint.dataset.inlineCompletion = '';
      document.activeElement.append(hint);
    })()`);
    await send('Input.insertText', { text: 'y' });
    assert.equal(await count(), 0, 'the native suggestion keeps the editor quiet');
    await evaluate("document.getElementById('fixture-typing-suggestion').remove()");
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await finishFrame();
    await send('Input.insertText', { text: 'z' });
    assert.equal(await count(), 0, 'system reduced motion disables effects');
    await send('Emulation.setEmulatedMedia', { features: [] });
    await finishFrame();
    await send('Input.insertText', { text: '!' });
    await finishFrame();
    assert.equal(await count(), 7, 'effects resume after reduced motion is disabled');
    await evaluate("window.dispatchEvent(new Event('blur'))");
    assert.equal(await count(), 0, 'blur clears particles immediately');
    await chooseEffect('fireworks');
    await openSettings();
    assert.equal(await pick('performanceMode', 'performance'), true);
    await closeSettings();
    await focusEditor();
    await send('Input.insertText', { text: 'x' });
    await finishFrame();
    assert.equal(await count(), 4, 'power saving keeps a smaller firework burst');
    await chooseEffect('off');
    await send('Input.insertText', { text: '.' });
    assert.equal(await count(), 0, 'turning off an active effect stops further bursts');
    await chooseEffect('stars');
  });
  await openSettings();
  await evaluate(`(${dialog}).querySelector('[data-ag-cs-cfg-action="reset"]').click()`);
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("prism-for-codex.settings")).typingEffects'), 'rainbow',
    'reset restores the default rainbow setting');
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("prism-for-codex.settings")).targetFps'), '120',
    'reset restores the Codex motion frame rate default');
  const importConfig = patch => evaluate(`(() => {
    const file = new File([${JSON.stringify(JSON.stringify(patch))}], "settings.json", {type:"application/json"});
    const data = new DataTransfer();
    data.items.add(file);
    const input = (${dialog}).querySelector('input[type=file]');
    input.files = data.files;
    input.dispatchEvent(new Event('change'));
  })()`);
  await importConfig({ settings: { palette: 'warm', accentTone: 'iris', autoUpdate: 'on', password: 'test-invalid' }, thought: { profiles: [{ apiKey: 'test-invalid' }] } });
  await delay(100);
  assert.equal(await themeAttr('data-prism-codex'), 'warm');
  assert.deepEqual(await evaluate(`(() => {
    const cfg = JSON.parse(localStorage.getItem('prism-for-codex.settings'));
    return [cfg.accentTone, cfg.autoUpdate, cfg.password, cfg.thought];
  })()`), ['iris', null, null, null], 'imports retain only allowed Codex settings');
  const exportResult = await evaluate(`new Promise((resolve, reject) => {
    const original = URL.createObjectURL;
    const click = HTMLAnchorElement.prototype.click;
    const timeout = setTimeout(() => reject(new Error('Missing settings export')), 1000);
    URL.createObjectURL = blob => {
      clearTimeout(timeout);
      URL.createObjectURL = original;
      blob.text().then(text => resolve(JSON.parse(text)), reject);
      return 'blob:local-codex-fixture';
    };
    HTMLAnchorElement.prototype.click = function () {
      HTMLAnchorElement.prototype.click = click;
      if (!this.download.startsWith('obsidian-prism-settings-')) click.call(this);
    };
    (${dialog}).querySelector('[data-ag-cs-cfg-action="export"]').click();
  })`);
  assert.equal(exportResult.schema, 'obsidian-prism-config-v1');
  assert.equal(exportResult.settings.accentTone, 'iris');
  assert.equal(exportResult.settings.autoUpdate, undefined);
  assert.equal(exportResult.thought, undefined);
  await send('Page.reload');
  for (let i = 0; i < 90 && !await evaluate('window.fixture?.frames?.length > 2'); i++) await delay(20);
  assert.equal(await themeAttr('data-prism-codex'), 'warm', 'saved palette applies after reload');
  assert.equal(await evaluate('fixture.frames[0].theme'), 'warm', 'saved palette is ready on the first drawn frame');
  assert.equal(await cssValue('html', '--prism-accent'), '#a687ff');
  await mountBundle();
  await send('Runtime.evaluate', {
    expression: 'window.peerWindow = window.open("/?peer", "prism-peer", "popup,width=660,height=550")',
    userGesture: true,
  });
  for (let i = 0; i < 90 && !await evaluate('peerWindow?.fixture != null'); i++) await delay(20);
  await mountBundle('peerWindow');
  assert.equal(await evaluate('peerWindow.__codexPrism.status().palette'), 'warm', 'a second window reads persisted preferences');
  await evaluate(`(${trigger}).click()`);
  assert.equal(await pick('palette', 'obsidian'), true);
  for (let i = 0; i < 90 && !await evaluate('peerWindow.__codexPrism.status().palette === "obsidian"'); i++) await delay(20);
  assert.equal(await evaluate('peerWindow.__codexPrism.status().palette'), 'obsidian', 'open windows receive updates without reloading');
  const peerExtraVisible = () => evaluate(`peerWindow.document.querySelector(${JSON.stringify(extraNav)}).getBoundingClientRect().width > 0`);
  assert.equal(await pick('sidebarNavFold', 'on'), true);
  for (let i = 0; i < 30 && await peerExtraVisible(); i++) await delay(25);
  assert.equal(await peerExtraVisible(), false, 'the second window folds its own navigation');
  await evaluate(`(${dialog}).querySelector('[data-ag-cs-cfg-action="reset"]').click()`);
  for (let i = 0; i < 30 && !await peerExtraVisible(); i++) await delay(25);
  assert.equal(await peerExtraVisible(), true, 'restoring defaults restores the second window navigation');
  assert.equal(await pick('palette', 'warm'), true);
  await evaluate('peerWindow.close()');
  const wallpaper = '#ag-prism-wallpaper-root';
  const wallpaperMedia = wallpaper + ' .ag-prism-wp-media';
  async function waitFor(expression, detail) {
    for (let i = 0; i < 80; i++) {
      if (await evaluate(expression)) return;
      await delay(35);
    }
    assert.fail(detail);
  }
  const wallpaperSelector = name => `document.querySelector('[data-testid="prism-wp-${name}"]')`;
  const clickWallpaper = async name => {
    const control = wallpaperSelector(name);
    await waitFor(`(${control})?.matches(':not([disabled], [aria-disabled="true"])')`, `wallpaper control ${name} can be used`);
    await evaluate(`(${control}).scrollIntoView({ block: 'center', behavior: 'instant' })`);
    await waitFor(`(() => {
      const button = ${control};
      const rect = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    })()`, `wallpaper control ${name} is visible and hit-testable`);
    await click(control);
  };
  const openWallpaper = async () => {
    if (!await evaluate(`(${dialog})?.open || false`)) await openSettings();
    await click(`document.querySelector('[data-ag-cs-subtab="beta"]')`);
  };
  const wallpaperImage = join(profile, 'two-color.png');
  const samplePng = await evaluate(`(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f02227';
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = '#0618d0';
    ctx.fillRect(256, 0, 256, 512);
    return canvas.toDataURL().split(',')[1];
  })()`);
  writeFileSync(wallpaperImage, Buffer.from(samplePng, 'base64'));
  const selectWallpaper = async path => {
    await send('Page.setInterceptFileChooserDialog', { enabled: true });
    try {
      await clickWallpaper('pick-btn');
      const picker = '#prism-codex-settings input[type=file][accept*=".mp4"]';
      await waitFor(`Boolean(document.querySelector(${JSON.stringify(picker)}))`, 'the wallpaper picker opens');
      const { root } = await send('DOM.getDocument', { depth: 0 });
      const { nodeId } = await send('DOM.querySelector', {
        nodeId: root.nodeId, selector: picker,
      });
      assert.ok(nodeId, 'the wallpaper picker requests a local file');
      await send('DOM.setFileInputFiles', { nodeId, files: [path] });
    } finally {
      await send('Page.setInterceptFileChooserDialog', { enabled: false });
    }
  };
  const wallpaperReady = (view, tag = 'img') =>
    `Boolean(document.querySelector('[data-prism-codex-surface="${view}"] > ${wallpaper} > ${tag}')?.${tag === 'img' ? 'naturalWidth' : 'videoWidth'})`;
  const wallpaperPending = `!(${wallpaperSelector('apply-btn')}).disabled`;
  const wallpaperOption = name => `document.querySelector('#prism-codex-settings input[name="${name}"]')`;
  const fullWallpaper = `Boolean(document.querySelector('[data-prism-wallpaper-frame] > ${wallpaper}'))`;
  const fullWindow = 'document.documentElement.hasAttribute("data-prism-window-scope")';
  const toggleFullWindow = async () => {
    await evaluate(`document.querySelector('[data-ag-cs-subtab="appearance"]').click()`);
    const option = wallpaperOption('fullWindow');
    const enabled = !await evaluate(fullWindow);
    assert.equal(await evaluate(`(() => {
      const input = ${option};
      input.focus();
      return document.activeElement === input;
    })()`), true, 'full-window appearance is reachable in the Appearance tab');
    await key(' ', 32);
    await waitFor(`${enabled ? '' : '!'}${fullWindow}`, 'the appearance control saves before leaving its tab');
    await evaluate(`document.querySelector('[data-ag-cs-subtab="beta"]').click()`);
  };
  const setWallpaperSlider = (setting, value) => evaluate(`(() => {
    const slider = ${wallpaperSelector(setting)};
    slider.value = '${value}';
    slider.dispatchEvent(new Event('input', { bubbles:true }));
    slider.dispatchEvent(new Event('change', { bubbles:true }));
  })()`);
  const queueAfterRestart = `(() => {
    fixture.scene('conversation');
    const portal = document.querySelector('[data-above-composer-portal]');
    const rail = document.createElement('div');
    rail.setAttribute('data-composer-rail', '');
    rail.setAttribute('data-composer-rail-placement', 'above');
    const attached = document.createElement('div');
    attached.setAttribute('data-above-composer-attached-portal', '');
    const queue = document.createElement('section');
    queue.id = 'fixture-queued-messages';
    queue.setAttribute('data-composer-rail-item', '');
    queue.setAttribute('data-composer-rail-placement', 'above');
    queue.style.height = '70px';
    Object.assign(queue.style, { display:'flex', justifyContent:'flex-end', alignItems:'flex-end' });
    window.queueActions = [];
    for (const action of ['steer', 'delete', 'menu']) {
      const button = document.createElement('button');
      button.id = 'fixture-attached-' + action;
      button.textContent = action;
      button.addEventListener('click', () => queueActions.push(action));
      queue.append(button);
    }
    attached.append(queue);
    rail.append(attached);
    portal.after(rail);
    const unrelated = portal.cloneNode(true);
    const unrelatedCard = document.createElement('section');
    unrelatedCard.style.height = '86px';
    unrelated.append(unrelatedCard);
    unrelated.setAttribute('data-above-composer-conversation-id', 'local:unrelated');
    portal.before(unrelated);
  })()`;

  await t.test('wallpaper picker renders local media and applies the visual controls', async () => {
    await evaluate('fixture.scene("home"); window.__codexPrism.refresh()');
    await openWallpaper();
    assert.equal(await evaluate(`document.querySelector('[data-ag-cs-subtab="beta"]').textContent.trim()`), '壁纸');
    assert.equal(await evaluate(`document.querySelector('[data-testid="prism-wallpaper-card"] .ag-prism-wp-title').textContent`),
      '自定义静态 / 动态背景壁纸');
    assert.equal(await evaluate(`document.querySelector('[data-ag-cs-group="beta"]')
      .querySelector(':scope > .ag-cs-settings-subhead, [data-testid="prism-beta-notice"]') === null`), true,
      'the wallpaper section has no Beta heading or experimental notice');
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('[data-prism-wallpaper-heading]')].map(heading => heading.textContent)`),
      ['选择壁纸', '画面', '播放']);
    assert.equal(await evaluate(`(${wallpaperSelector('status')}).textContent`), '未启用壁纸（零资源占用）。');
    const weather = "document.querySelector('[data-ag-cs-row=weatherScene]')";
    const scopeRow = "document.querySelector('[data-ag-cs-row=weatherScope]')";
    const weatherChoice = scene => `Array.from(${weather}.querySelectorAll(":scope > .py-2 button")).find(button => JSON.parse(button.dataset.agCsVal) === ${JSON.stringify(scene)})`;
    const selectedWeather = `JSON.parse(${weather}.querySelector(':scope > .py-2 [aria-pressed=true]').dataset.agCsVal)`;
    const selectWeather = scene => evaluate(`${weatherChoice(scene)}.click()`);
    const layer = "document.querySelector('[data-prism-winter]')";
    const snow = "document.querySelector('[data-prism-winter=snow]')";
    const interaction = "document.querySelector('[data-ag-cs-subtab=interaction]').click()";
    assert.equal(await evaluate(selectedWeather), 'snow', 'weather defaults to snow above the composer');
    assert.equal(await evaluate(`Boolean(${snow})`), true, 'snow starts enabled for a fresh install');
    assert.equal(await evaluate(`${weather}.closest('[data-ag-cs-group=interaction]') != null && !${weather}.checkVisibility()`),
      true, 'the weather selector belongs to Interaction and is hidden on the Wallpaper tab');
    await evaluate(interaction);
    assert.equal(await evaluate(`${scopeRow}.parentElement === ${weather}`), true, 'the scope control belongs to Atmosphere');
    assert.equal(await evaluate(`${scopeRow}.checkVisibility()`), true, 'scope is visible when weather is on');
    assert.equal(await evaluate(`JSON.parse(${scopeRow}.querySelector('[aria-pressed=true]').dataset.agCsVal)`), 'composer');
    assert.equal(await evaluate(`${scopeRow}.querySelector('[role=group]').getAttribute('aria-label')`), '氛围场景 · 显示范围');
    assert.deepEqual(await evaluate(`Array.from(${weather}.querySelectorAll(":scope > .py-2 .ag-cs-seg-btn"), button => button.textContent)`),
      ['关闭', '飘雪', '细雨', '萤火']);
    await selectWeather('off');
    await waitFor(`!${snow} && !${scopeRow}.checkVisibility()`, 'turning weather off hides the scene and scope');
    await evaluate(`new Promise((resolve, reject) => {
      const request = indexedDB.open('prism-for-codex.wallpaper', 1);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('wallpaper', 'readwrite');
        const store = tx.objectStore('wallpaper');
        const saved = store.get('current');
        saved.onsuccess = () => {
          const legacy = { ...saved.result, winterScene: true };
          delete legacy.weatherScene;
          store.put(legacy, 'current');
        };
        tx.oncomplete = () => {
          db.close();
          const channel = new BroadcastChannel('prism-for-codex.wallpaper');
          channel.postMessage('changed');
          channel.close();
          resolve();
        };
      };
    })`);
    await waitFor(`${selectedWeather} === 'snow' && Boolean(${snow})`, 'legacy winter switch migrates to snow');
    await openWallpaper();
    assert.equal(await evaluate(`${selectedWeather} === 'snow' && Boolean(${snow})`), true, 'changing settings tabs preserves the scene');
    await evaluate(interaction);
    await waitFor(`!${snow}.hidden`, 'winter positions outside the clipped composer');
    const winterLayer = await evaluate(`(() => {
      const layer = ${snow};
      const host = document.querySelector('main [data-composer-body]');
      const edge = layer.getBoundingClientRect().bottom - host.closest('[data-codex-composer-root]').getBoundingClientRect().top;
      return { edge, outsideClip: layer.parentElement === host.closest('[data-codex-composer-root]'),
        accumulation: Boolean(layer.querySelector('canvas:not([data-weather-canvas])')), dust: Boolean(layer.querySelector('[data-snow-dust]')),
        pointerEvents: getComputedStyle(layer).pointerEvents, decorative: layer.getAttribute('aria-hidden') };
    })()`);
    assert.deepEqual(winterLayer, { edge: 1, outsideClip: true, accumulation: false, dust: true, pointerEvents: 'none', decorative: 'true' });
    const layerOnRoot = `${snow}.getBoundingClientRect().bottom - document.querySelector('main [data-codex-composer-root]').getBoundingClientRect().top === 1`;
    const layerBottom = await evaluate(`${snow}.getBoundingClientRect().bottom`);
    await evaluate(`(() => {
      const rail = document.createElement('div');
      rail.id = 'fixture-composer-rail';
      rail.style.height = '40px';
      document.querySelector('main [data-codex-composer-root]').prepend(rail);
    })()`);
    await waitFor(`${snow}.getBoundingClientRect().bottom <= ${layerBottom - 40} && ${layerOnRoot}`,
      'composer weather sits on the bar stacked above the composer body');
    await evaluate(`document.querySelector('#fixture-composer-rail').remove()`);
    await waitFor(`${snow}.getBoundingClientRect().bottom === ${layerBottom}`, 'removing the bar returns the weather to the composer body');
    const fallingSnow = await evaluate(`(() => {
      const layer = ${snow};
      const flakes = [...layer.querySelectorAll('[data-weather-flake]')];
      return {
        count: flakes.length,
        sizes: new Set(flakes.map(flake => flake.style.getPropertyValue('--distance'))).size,
        periods: new Set(flakes.map(flake => flake.style.getPropertyValue('--period'))).size,
        directions: new Set(flakes.map(flake => Math.sign(parseFloat(flake.style.getPropertyValue('--snow-sway'))))).size,
        animations: layer.getAnimations({subtree:true}).length,
        canvas: Boolean(layer.querySelector(':scope > [data-weather-canvas]')?.checkVisibility()),
      };
    })()`);
    assert.deepEqual(fallingSnow, { count: 16, sizes: 7, periods: 16, directions: 2, animations: 0, canvas: true },
      'composer flakes drift independently on the worker canvas with varied sizes and fall times');
    const weatherCanvasShown = `Boolean(${layer}.querySelector(':scope > [data-weather-canvas]')?.checkVisibility())`;
    await evaluate('window.dispatchEvent(new Event("blur"))');
    assert.equal(await evaluate(weatherCanvasShown), false, 'falling snow pauses on blur');
    await evaluate('window.dispatchEvent(new Event("focus"))');
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    assert.equal(await evaluate(weatherCanvasShown), false, 'falling snow respects reduced motion');
    await send('Emulation.setEmulatedMedia', { features: [] });
    await closeSettings();
    await evaluate(`(() => {
      const shift = document.createElement('style');
      shift.id = 'fixture-winter-shift';
      shift.textContent = '[data-thread-composer-backdrop] { translate: -28px 15px; }';
      document.head.append(shift);
    })()`);
    await click(`document.querySelector('[data-fixture-home-action="send"]')`);
    const snowAtComposer = `(() => {
      const layer = ${snow};
      const body = document.querySelector('main [data-composer-body]');
      if (!layer || layer.hidden || !body) return false;
      const r = layer.getBoundingClientRect();
      const box = body.getBoundingClientRect();
      return Math.abs(r.left - box.left) < 1 && Math.abs(r.bottom - box.top - 1) < 1;
    })()`;
    await waitFor(`document.querySelector('[data-response-starting]') && ${snowAtComposer}`, 'snow stays at the responding composer in a translated container');
    await waitFor(`!document.querySelector('[data-response-starting]') && ${snowAtComposer}`, 'snow stays at the completed conversation composer');
    await evaluate(`document.querySelector('#fixture-winter-shift').remove(); fixture.scene('home')`);
    await openSettings();
    await evaluate(interaction);
    const activeAnimations = `${layer}.getAnimations({ subtree: true })`;
    for (const scene of ['rain', 'fireflies']) {
      await selectWeather(scene);
      await waitFor(`${layer}?.dataset.prismWinter === '${scene}' && !${layer}.hidden`, scene + ' follows the composer');
      assert.equal(await evaluate(`document.querySelectorAll('[data-prism-winter]').length`), 1);
      assert.equal(await evaluate(`Boolean(${layer}.querySelector('[data-snow-dust], canvas:not([data-weather-canvas])'))`), false);
      assert.deepEqual(await evaluate(`[${activeAnimations}.length, ${weatherCanvasShown}]`), [0, true],
        scene + ' draws on the worker canvas');
      assert.equal(await evaluate(selectedWeather), scene);
      await evaluate('window.dispatchEvent(new Event("blur"))');
      assert.equal(await evaluate(weatherCanvasShown), false);
      await evaluate('window.dispatchEvent(new Event("focus"))');
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      assert.equal(await evaluate(weatherCanvasShown), false);
      await send('Emulation.setEmulatedMedia', { features: [] });
    }
    await evaluate('window.fixtureWeatherWorker = globalThis.__codexPrismWeatherWorker; delete globalThis.__codexPrismWeatherWorker');
    for (const [scene, animations] of [
      ['rain', ['prism-weather-rain', 'prism-weather-splash']],
      ['snow', ['prism-weather-snow']],
      ['fireflies', ['prism-weather-fireflies']],
    ]) {
      await selectWeather(scene);
      await waitFor(`${layer}?.dataset.prismWinter === '${scene}' && !${layer}.hidden`, scene + ' falls back to CSS');
      assert.deepEqual(await evaluate(`[Array.from(new Set(${activeAnimations}.map(animation => animation.animationName))).sort(),
        Boolean(${layer}.querySelector('[data-weather-canvas]'))]`), [animations, false], scene + ' keeps the CSS fallback');
      await evaluate('window.dispatchEvent(new Event("blur"))');
      assert.equal(await evaluate(`${activeAnimations}.length`), 0);
      await evaluate('window.dispatchEvent(new Event("focus"))');
    }
    await evaluate('globalThis.__codexPrismWeatherWorker = window.fixtureWeatherWorker; delete window.fixtureWeatherWorker');
    await evaluate(`(() => {
      const now = Date.now, timeout = window.setTimeout, clear = window.clearTimeout;
      let clock = now(), pending;
      Date.now = () => clock;
      window.setTimeout = (callback, ms, ...args) => {
        if (callback.name !== 'syncIdleTimer') return timeout(callback, ms, ...args);
        pending = { callback, at: clock + ms };
        return -42;
      };
      window.clearTimeout = id => { if (id === -42) pending = undefined; else clear(id); };
      window.weatherClock = {
        tick(ms) {
          clock += ms;
          if (pending?.at <= clock) pending.callback();
        },
        restore() {
          Date.now = now; window.setTimeout = timeout; window.clearTimeout = clear;
          delete window.weatherClock;
        },
      };
    })()`);
    await selectWeather('fireflies');
    await evaluate('weatherClock.tick(181000)');
    await waitFor(`${layer}?.hasAttribute('data-idle') && ${layer}.getAnimations({ subtree: true }).every(item => item.playState === 'paused')`,
      'weather freezes in place after the idle pause interval');
    await key('ArrowLeft', 37);
    await waitFor(`!${layer}.hasAttribute('data-idle') && ${layer}.getAnimations({ subtree: true }).every(item => item.playState === 'running')`,
      'real input resumes the frozen weather');
    await evaluate('weatherClock.restore()');
    const setScope = value => evaluate(`Array.from(${scopeRow}.querySelectorAll('button'))
      .find(button => JSON.parse(button.dataset.agCsVal) === ${JSON.stringify(value)}).click()`);
    assert.equal(await evaluate(`JSON.parse(${scopeRow}.querySelector('[aria-pressed=true]').dataset.agCsVal)`), 'composer');
    await evaluate(`(() => {
      const frame = document.createElement('div');
      frame.id = 'fixture-weather-frame';
      frame.setAttribute('data-app-shell-frame', '');
      Object.assign(frame.style, { position: 'absolute', inset: 0 });
      const main = document.querySelector('main');
      const sidebar = document.querySelector('[data-app-shell-page-sidebar]');
      document.body.prepend(frame);
      frame.append(sidebar, main);
      window.__codexPrism.refresh();
    })()`);
    await setScope('background');
    const background = "document.querySelector('[data-prism-winter][data-weather-background]')";
    await waitFor(`${background}?.parentElement.id === 'fixture-weather-frame'`, 'whole-window weather mounts on the stable window frame');
    await toggleFullWindow();
    await waitFor(`${background}?.parentElement.matches('main')`, 'turning off whole-window coverage keeps weather in the chat background');
    await toggleFullWindow();
    for (const [scene, count] of [['snow', 24], ['rain', 18], ['fireflies', 15]]) {
      await selectWeather(scene);
      await waitFor(`${background}?.dataset.prismWinter === '${scene}'`, scene + ' extends to the full background');
      assert.deepEqual(await evaluate(`(() => {
        const effect = ${background};
        const bounds = effect.getBoundingClientRect();
        return [effect.querySelectorAll(':scope > span').length, getComputedStyle(effect).pointerEvents, bounds.height >= innerHeight - 1,
          effect.getAnimations({subtree:true}).length > 0, Boolean(effect.querySelector('[data-snow-dust]')),
          Boolean(effect.querySelector(':scope > [data-weather-canvas]'))];
      })()`), [count, 'none', true, false, false, true], scene + ' draws the full background on a worker canvas');
      if (scene === 'rain') {
        const composer = "document.querySelector('main [data-composer-body]')";
        const centredRain = `(() => {
          const layer = ${background};
          const bounds = layer.getBoundingClientRect();
          const chat = document.querySelector('[data-prism-codex-surface="home"]').getBoundingClientRect();
          const start = chat.left + chat.width / 4;
          const end = chat.right - chat.width / 4;
          const columns = [...layer.querySelectorAll('[data-weather-drop]')].map(drop => bounds.left + bounds.width * parseFloat(drop.style.getPropertyValue('--x')) / 100);
          return columns.filter(x => x < start).length === 3 && columns.filter(x => x > end).length === 3;
        })()`;
        await waitFor(centredRain, 'twelve rain columns concentrate in the middle of the chat');
        const impacts = `(() => {
          const layer = ${background};
          const bounds = layer.getBoundingClientRect();
          const roof = ${composer}.getBoundingClientRect();
          const top = ${composer}.closest('[data-codex-composer-root]').getBoundingClientRect().top;
          return [...layer.querySelectorAll('[data-weather-drop]')].map(drop => {
            const x = bounds.left + bounds.width * parseFloat(drop.style.getPropertyValue('--x')) / 100;
            return {
              expected: x >= roof.left + 16 && x <= roof.right - 16,
              actual: parseFloat(drop.style.getPropertyValue('--rain-impact-y')) || 0,
              roof: Math.round(bounds.bottom - top)
            };
          });
        })()`;
        const impactsMatch = `${impacts}.every(drop => drop.expected ? drop.actual === drop.roof : drop.actual === 0)`;
        await waitFor(impactsMatch, 'rain hits the composer roof or the window floor');
        const targets = await evaluate(impacts);
        const roofHits = targets.filter(drop => drop.expected).length;
        assert.ok(roofHits > 0 && roofHits < targets.length);
        await evaluate(`${composer}.style.width = '56%'`);
        await waitFor(`(${impactsMatch}) && ${impacts}.filter(drop => drop.expected).length < ${roofHits}`,
          'rain follows composer width without restarting the scene');
        await evaluate(`${composer}.style.removeProperty('width')`);
        await waitFor(impactsMatch, 'restoring the composer width restores the rain impact positions');
        const roofHeight = `${composer}.closest('[data-codex-composer-root]').getBoundingClientRect().height`;
        const bodyHeight = await evaluate(roofHeight);
        await evaluate(`(() => {
          const rail = document.createElement('div');
          rail.id = 'fixture-composer-rail';
          rail.style.height = '40px';
          ${composer}.closest('[data-codex-composer-root]').prepend(rail);
        })()`);
        await waitFor(`${roofHeight} >= ${bodyHeight + 40} && (${impactsMatch}) && ${impacts}.some(drop => drop.actual > 0)`,
          'rain lands on the bar stacked above the composer body');
        await evaluate(`document.querySelector('#fixture-composer-rail').remove()`);
        await waitFor(impactsMatch, 'removing the bar returns the rain to the composer body');
      }
      await evaluate('window.dispatchEvent(new Event("blur"))');
      assert.equal(await evaluate(`${background}.getAnimations({subtree:true}).length`), 0);
      await evaluate('window.dispatchEvent(new Event("focus"))');
    }
    await closeSettings();
    await evaluate(`window.fixtureWeatherLayer = ${background}`);
    await click(`document.querySelector('[data-fixture-home-action="send"]')`);
    await waitFor(`document.querySelector('[data-response-starting]')`, 'background weather remains while sending');
    assert.equal(await evaluate(`${background} === window.fixtureWeatherLayer`), true);
    await waitFor(`!document.querySelector('[data-response-starting]')`, 'fixture answer settled');
    await evaluate(`fixture.scene('home'); window.__codexPrism.refresh()`);
    assert.equal(await evaluate(`${background} === window.fixtureWeatherLayer`), true, 'switching page does not remount the weather layer');
    await openSettings();
    await evaluate(interaction);
    await setScope('composer');
    await waitFor(`${layer} && !${background}`, 'returning to composer coverage removes the background layer');
    await selectWeather('off');
    await waitFor(`!${layer}`, 'disabling weather removes its decorative layer');
    assert.equal(await evaluate(`${scopeRow}.hidden`), true);
    await toggleFullWindow();
    await evaluate(`(() => {
      const frame = document.querySelector('#fixture-weather-frame');
      frame.replaceWith(...frame.children);
      delete window.fixtureWeatherLayer;
      window.__codexPrism.refresh();
    })()`);
    await toggleFullWindow();
    await openWallpaper();
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 640, deviceScaleFactor: 1, mobile: false });
    assert.equal(await evaluate(`(() => {
      const card = document.querySelector('[data-testid="prism-wallpaper-card"]');
      return card.scrollWidth <= card.clientWidth;
    })()`), true, 'the wallpaper card fits a narrow settings dialog');
    await send('Emulation.clearDeviceMetricsOverride');
    assert.equal(await evaluate(`(${wallpaperSelector('path-input')}).readOnly`), true);
    assert.equal(await evaluate(wallpaperPending), false, 'Apply is disabled until a file is picked');
    assert.equal(await evaluate(`Boolean((${wallpaperOption('fullWindow')}).closest('[data-ag-cs-group="appearance"]'))`), true);
    assert.equal(await evaluate(`Boolean(document.querySelector('[data-testid="prism-wallpaper-card"] input[name="fullWindow"]'))`), false);
    await waitFor(fullWindow, 'full-window appearance is active by default without a wallpaper');
    assert.equal(await evaluate(fullWallpaper), false, 'appearance does not add a blank wallpaper layer');
    assert.match(await cssValue('[data-prism-wallpaper-frame]', 'background-image'), /radial-gradient/);
    assert.match(await cssValue('[data-app-shell-page-sidebar]', 'background-image'), /^linear-gradient/);
    await toggleFullWindow();
    await waitFor(`!${fullWindow}`, 'the stock scope is restored after disabling full-window appearance');
    const canvasTarget = [425, 154];
    await closeSettings();
    const originalPixel = await pixels(...canvasTarget, 1, 1);
    await openWallpaper();
    await selectWallpaper(wallpaperImage);
    await waitFor(wallpaperPending, 'a valid file enables Apply');
    assert.equal(await evaluate(wallpaperReady('home')), false, 'selecting a file leaves the surface unchanged');
    assert.equal(await evaluate(`(${wallpaperSelector('status')}).dataset.tone`), 'pending');
    const paletteColors = [];
    for (const [theme, palette, lightPreset] of [
      ['dark', 'obsidian', 'crystal'],
      ['dark', 'warm', 'crystal'],
      ['light', 'host', 'crystal'],
      ['light', 'host', 'alabaster'],
    ]) {
      await evaluate(`document.documentElement.dataset.theme = '${theme}'`);
      assert.equal(await pick('palette', palette), true);
      if (theme === 'light') assert.equal(await pick('lightPreset', lightPreset), true);
      const pair = await evaluate(`(() => {
        const apply = getComputedStyle(${wallpaperSelector('apply-btn')});
        const clear = getComputedStyle(${wallpaperSelector('clear-btn')});
        const slider = getComputedStyle(${wallpaperSelector('opacity')});
        const card = getComputedStyle(document.querySelector('[data-testid="prism-wallpaper-card"]'));
        const input = getComputedStyle(${wallpaperSelector('path-input')});
        return { scheme:slider.colorScheme, appearance:slider.appearance, apply:apply.backgroundColor, clear:clear.backgroundColor,
          input:input.backgroundColor, card:card.backgroundColor, accent:slider.accentColor };
      })()`);
      assert.equal(pair.scheme, theme, 'native slider follows the selected theme');
      assert.equal(pair.appearance, 'auto', 'the native range track survives the host reset');
      assert.notEqual(pair.apply, pair.clear, 'the primary action is distinguishable');
      assert.notEqual(pair.input, pair.card, 'the filename field is distinguishable');
      assert.notEqual(pair.accent, 'auto');
      paletteColors.push(pair.apply);
    }
    assert.equal(new Set(paletteColors).size, 4, 'the Apply fill adapts to all four palettes');
    await evaluate('document.documentElement.dataset.theme = "dark"');
    assert.equal(await pick('palette', 'warm'), true);
    await clickWallpaper('clear-btn');
    await waitFor(`!${wallpaperPending} && !(${wallpaperSelector('path-input')}).value`, 'Clear discards the staged file');
    await selectWallpaper(wallpaperImage);
    await waitFor(wallpaperPending, 'applying is available after picking again');
    await clickWallpaper('apply-btn');
    await waitFor(wallpaperReady('home'), 'applying the image renders it on the home surface');
    const mediaCSS = property => cssValue(wallpaperMedia, property);
    const topEdge = wallpaper + ' .prism-wallpaper-edge[data-edge="top"]';
    const leftEdge = wallpaper + ' .prism-wallpaper-edge[data-edge="left"]';
    assert.equal(await mediaCSS('filter'), 'none');
    assert.equal(await cssValue(topEdge, 'backdrop-filter'), 'blur(3px)');
    assert.equal(await cssValue(topEdge, 'pointer-events'), 'none');
    for (const [setting, value] of [['opacity', 0.85], ['blur', 0], ['dim', 0], ['conv-overlay', 0.65]]) {
      await setWallpaperSlider(setting, value);
      await delay(40);
    }
    assert.equal(await mediaCSS('opacity'), '0.85');
    assert.equal(await mediaCSS('filter'), 'none');
    assert.equal(await cssValue(topEdge, 'backdrop-filter'), 'none');
    assert.equal(await cssValue(wallpaper + ' .ag-prism-wp-dim', 'background-color'), 'rgba(8, 10, 14, 0)');
    await clickWallpaper('fit-contain');
    await waitFor(`getComputedStyle(document.querySelector('${wallpaperMedia}')).objectFit === 'contain'`, 'contain fits the image');
    await clickWallpaper('fit-cover');
    await waitFor(`getComputedStyle(document.querySelector('${wallpaperMedia}')).objectFit === 'cover'`, 'cover fills the image');
    await closeSettings();
    const edgeProbe = await evaluate(`(() => {
      const box = document.querySelector('${wallpaper}').getBoundingClientRect();
      return { x: Math.floor(box.left + box.width / 2) - 4, top: Math.ceil(box.top) + 6, center: Math.ceil(box.top) + 130 };
    })()`);
    const sampleBlur = async y => {
      const region = await pixels(edgeProbe.x - 64, y - 4, 128, 44);
      const index = (4 * 128 + 64) * 4;
      return region.slice(index, index + 4);
    };
    const edgeBefore = await sampleBlur(edgeProbe.top);
    const centerBefore = await sampleBlur(edgeProbe.center);
    await openWallpaper();
    await setWallpaperSlider('blur', 22);
    await waitFor(`getComputedStyle(document.querySelector('${topEdge}')).backdropFilter === 'blur(22px)'`, 'changing blur affects the edge');
    await closeSettings();
    assert.notDeepEqual(await sampleBlur(edgeProbe.top), edgeBefore, 'the rendered wallpaper edge softens');
    const centerAfter = await sampleBlur(edgeProbe.center);
    assert.ok(centerAfter.every((channel, index) => Math.abs(channel - centerBefore[index]) <= 1),
      'the same wallpaper pixels stay sharp in the reading area within compositing rounding');
    await openWallpaper();
    await setWallpaperSlider('blur', 0);
    await closeSettings();
    const imagePixel = await pixels(...canvasTarget, 1, 1);
    assert.ok(imagePixel[0] > originalPixel[0] + 50, 'picked wallpaper actually changes the visible home frame');
    const oldAccent = await cssValue('html', '--prism-accent');
    const sidebarPixel = await pixels(166, 22, 1, 1);
    await openWallpaper();
    assert.equal(await evaluate(`(${wallpaperOption('useWallpaperAccent')}).checked || (${wallpaperOption('fullWindow')}).checked`), false,
      'picking a wallpaper preserves the saved scope and keeps image colors off');
    await click(wallpaperOption('useWallpaperAccent'));
    await waitFor('document.documentElement.hasAttribute("data-prism-wallpaper-accent")', 'the applied image supplies an accent');
    const wallpaperAccent = await cssValue('html', '--prism-accent');
    assert.notEqual(wallpaperAccent, oldAccent);
    assert.equal(await evaluate(fullWallpaper), false, 'changing accent alone keeps the wallpaper in the main area');
    await evaluate('document.documentElement.dataset.theme = "light"');
    await waitFor('document.documentElement.dataset.agCsTheme === "light"', 'light theme is applied');
    assert.notEqual(await cssValue('html', '--prism-accent'), wallpaperAccent, 'image accent adapts to light themes');
    await evaluate('document.documentElement.dataset.theme = "dark"');
    await waitFor('document.documentElement.dataset.agCsTheme === "dark"', 'dark theme is restored');
    await toggleFullWindow();
    await waitFor(fullWallpaper, 'full-window mode moves the existing wallpaper into the shell');
    assert.equal(await evaluate(`document.querySelectorAll('${wallpaperMedia}').length`), 1, 'one media layer covers the full window');
    await closeSettings();
    assert.notDeepEqual(await pixels(166, 22, 1, 1), sidebarPixel, 'wallpaper visibly reaches the sidebar');
    await evaluate(`(() => {
      const frame = document.createElement('div');
      frame.setAttribute('data-app-shell-frame', '');
      Object.assign(frame.style, { position: 'absolute', inset: '0', borderRadius: '14px', overflow: 'hidden' });
      const main = document.querySelector('main');
      const backing = document.createElement('div');
      backing.setAttribute('data-app-shell-surface-backing', '');
      backing.setAttribute('aria-hidden', 'true');
      Object.assign(backing.style, { position: 'absolute', inset: '0 0 0 180px', pointerEvents: 'none', background: '#171717' });
      frame.append(backing, document.querySelector('[data-app-shell-page-sidebar]'), main);
      document.body.prepend(frame);
      fixture.scene('conversation');
      const pane = document.createElement('div');
      pane.className = 'electron:before:bg-surface';
      pane.setAttribute('data-app-shell-main-content-layout', 'thread-edge-scroll');
      pane.append(...main.children);
      main.append(pane);
      const styles = document.createElement('style');
      styles.id = 'fixture-native-wallpaper-shell';
      styles.textContent = \`
        html[data-theme] [data-app-shell-frame] [data-app-shell-main-surface] { background: #171717 !important; }
        [data-app-shell-main-content-layout] { position: relative; isolation: isolate; height: 100%; }
        [data-app-shell-surface-backing]::before, [data-app-shell-surface-backing]::after {
          content: ''; position: absolute; inset: 0; background: #171717;
        }
        [data-app-shell-main-content-layout]::before { content: ''; position: absolute; inset: 0; z-index: -1; background: #171717; }
      \`;
      document.head.append(styles);
      window.__codexPrism.refresh();
    })()`);
    const framedWallpaper = '[data-app-shell-frame][data-prism-wallpaper-frame] > ' + wallpaper;
    await waitFor(`Boolean(document.querySelector('${framedWallpaper}'))`, 'the wallpaper moves under the rounded window frame');
    assert.equal(await cssValue(framedWallpaper, 'border-radius'), '14px');
    const titlebarFixture = await evaluate(`(() => {
      const layout = document.querySelector('[data-app-shell-main-content-layout]');
      const surface = layout.querySelector('[data-prism-codex-surface="conversation"]');
      const group = document.createElement('div');
      group.id = 'fixture-titlebar-group';
      group.style.setProperty('--app-shell-header-height', '46px');
      surface.before(group);
      group.append(surface);
      Object.assign(group.style, { position: 'relative', height: '100%' });
      const fade = document.createElement('div');
      fade.id = 'fixture-titlebar-fade';
      fade.className = 'opacity-(--app-shell-content-fade-opacity,1)';
      Object.assign(fade.style, { position: 'absolute', inset: '0 0 auto', zIndex: '20', pointerEvents: 'none' });
      const style = document.createElement('style');
      style.textContent = ':where(#fixture-titlebar-fade, #fixture-right-fade) { height: 58px; background-image: linear-gradient(#fffffff2, transparent); }';
      const scroll = document.createElement('div');
      scroll.id = 'fixture-titlebar-scroll';
      scroll.setAttribute('data-app-action-timeline-scroll', '');
      Object.assign(scroll.style, { position: 'absolute', inset: '0', overflow: 'auto', zIndex: '15' });
      const transcript = document.createElement('div');
      transcript.setAttribute('data-thread-user-message-navigation-content', '');
      transcript.style.height = '1600px';
      const marker = document.createElement('div');
      marker.id = 'fixture-titlebar-marker';
      Object.assign(marker.style, { marginLeft: '240px', width: '24px', height: '140px', background: '#ff00ff' });
      const button = document.createElement('button');
      button.id = 'fixture-titlebar-control';
      button.addEventListener('click', () => { button.dataset.clicked = 'yes'; });
      Object.assign(button.style, { position: 'absolute', top: '4px', left: '284px', width: '28px', height: '28px', zIndex: '30' });
      transcript.append(marker);
      scroll.append(transcript);
      surface.append(scroll);
      group.prepend(fade, style);
      group.append(button);
      scroll.scrollTop = 25;
      const box = scroll.getBoundingClientRect();
      return { x: Math.round(box.left + 252), y: Math.round(box.top), scrollTop: scroll.scrollTop };
    })()`);
    assert.equal(titlebarFixture.scrollTop, 25, 'the transcript can still scroll behind the titlebar cutoff');
    const titlebarFade = '#fixture-titlebar-fade';
    const titlebarScrollable = '#fixture-titlebar-scroll';
    const titlebarMarker = "document.getElementById('fixture-titlebar-marker')";
    for (const layout of ['legacy', 'modern']) {
      if (layout === 'modern') {
        await evaluate(`(() => {
          const group = document.getElementById('fixture-titlebar-group');
          const shell = group.parentElement;
          shell.removeAttribute('data-app-shell-main-content-layout');
          shell.setAttribute('data-app-shell-workspace-layout', '');
          Object.assign(shell.style, { position: 'relative', isolation: 'isolate', height: '100%' });
          const fade = group.querySelector('#fixture-titlebar-fade');
          fade.className = '';
          fade.setAttribute('data-app-shell-fade', '');
          const focusArea = document.createElement('div');
          focusArea.setAttribute('data-app-shell-focus-area', 'main');
          focusArea.style.height = '100%';
          const surface = group.querySelector('[data-prism-codex-surface="conversation"]');
          surface.before(focusArea);
          focusArea.append(surface);
          const side = document.createElement('aside');
          side.setAttribute('data-app-shell-tab-panel-controller', 'right');
          Object.assign(side.style, { position: 'absolute', inset: '0 0 auto auto', width: '80px' });
          const sideFade = document.createElement('div');
          sideFade.id = 'fixture-right-fade';
          sideFade.setAttribute('data-app-shell-fade', '');
          side.append(sideFade, document.createElement('div'));
          group.append(side);
        })()`);
        assert.match(await cssValue('#fixture-right-fade', 'background-image'), /^linear-gradient/,
          'a separate right-pane fade retains its native painting');
      }
      for (const theme of ['light', 'dark']) {
        await evaluate(`document.documentElement.dataset.theme = '${theme}'`);
        await waitFor(`document.documentElement.dataset.agCsTheme === '${theme}'`, 'the titlebar follows the active theme');
        assert.equal(await cssValue(titlebarFade, 'background-image'), 'none', 'the titlebar shows the wallpaper without a separate tint');
        assert.equal(await cssValue(titlebarScrollable, 'clip-path'), 'inset(46px 0px 0px)', 'the header clips the transcript paint');
        const { x, y } = titlebarFixture;
        assert.deepEqual(await pixels(x, y + 60, 1, 1), [255, 0, 255, 255], 'the scrolled transcript is fully visible below the titlebar');
        const clipped = await pixels(x, y + 20, 1, 1);
        await evaluate(`(${titlebarMarker}).style.visibility = 'hidden'`);
        assert.deepEqual(await pixels(x, y + 20, 1, 1), clipped, 'the transcript contributes no pixels behind the titlebar');
        await evaluate(`(${titlebarMarker}).style.removeProperty('visibility')`);
      }
      await click("document.getElementById('fixture-titlebar-control')");
      assert.equal(await evaluate("document.getElementById('fixture-titlebar-control').dataset.clicked"), 'yes',
        'the titlebar control remains clickable');
      await evaluate('window.__agPrismWallpaper.bridge.saveConfig({enabled:false})');
      assert.equal(await cssValue(titlebarScrollable, 'clip-path'), 'none', 'wallpaper off restores native transcript painting');
      assert.match(await cssValue(titlebarFade, 'background-image'), /^linear-gradient/, 'wallpaper off restores the host fade');
      await evaluate('window.__agPrismWallpaper.bridge.saveConfig({enabled:true})');
      await waitFor(fullWallpaper, 'the full-window wallpaper resumes after the titlebar check');
    }
    await evaluate(`(() => {
      const group = document.getElementById('fixture-titlebar-group');
      document.getElementById('fixture-titlebar-scroll').remove();
      group.parentElement.removeAttribute('data-app-shell-workspace-layout');
      group.parentElement.setAttribute('data-app-shell-main-content-layout', 'thread-edge-scroll');
      for (const name of ['position', 'isolation', 'height']) group.parentElement.style.removeProperty(name);
      group.replaceWith(group.querySelector('[data-prism-codex-surface="conversation"]'));
    })()`);
    await waitFor(`document.querySelector('${leftEdge}').getBoundingClientRect().width === 222`,
      'the left effect covers the measured 180px sidebar and its fade without a host width variable');
    await evaluate(`document.querySelector('[data-app-shell-page-sidebar]').style.width = '240px'`);
    await waitFor(`document.querySelector('${leftEdge}').getBoundingClientRect().width === 282`,
      'resizing the sidebar extends the softening to its new edge');
    assert.equal(await evaluate(`document.querySelector('${wallpaper}').style.getPropertyValue('--prism-wallpaper-measured-sidebar')`), '240px');
    assert.equal(await evaluate(`document.querySelector('[data-prism-wallpaper-frame]').style.getPropertyValue('--prism-wallpaper-measured-sidebar')`), '');
    await evaluate(`document.querySelector('[data-app-shell-page-sidebar]').style.removeProperty('width')`);
    await evaluate(`(() => {
      const frame = document.querySelector('[data-prism-wallpaper-frame]');
      const sidebar = frame.querySelector('[data-app-shell-page-sidebar]');
      sidebar.removeAttribute('data-app-shell-page-sidebar');
      sidebar.setAttribute('data-app-shell-left-panel-appearance', '');
      sidebar.style.width = '205px';
      frame.setAttribute('data-app-shell-page-sidebar', '');
      window.__codexPrism.refresh();
    })()`);
    await waitFor(`document.querySelector('${leftEdge}').getBoundingClientRect().width === 247`,
      'the combined shell measures only its real left panel');
    await evaluate(`(() => {
      const frame = document.querySelector('[data-prism-wallpaper-frame]');
      window.fixtureDetachedSidebar = frame.querySelector('[data-app-shell-left-panel-appearance]');
      fixtureDetachedSidebar.remove();
      frame.setAttribute('data-app-shell-sidebar-open', 'false');
    })()`);
    await waitFor(`getComputedStyle(document.querySelector('${wallpaper}')).getPropertyValue('--prism-wallpaper-sidebar-width').trim() === '0px'`,
      'removing the left panel clears its measured width');
    await evaluate(`(() => {
      const frame = document.querySelector('[data-prism-wallpaper-frame]');
      const reopened = fixtureDetachedSidebar.cloneNode(false);
      reopened.append(...fixtureDetachedSidebar.childNodes);
      frame.prepend(reopened);
      frame.setAttribute('data-app-shell-sidebar-open', 'true');
    })()`);
    await waitFor(`document.querySelector('${leftEdge}').getBoundingClientRect().width === 247`,
      'recreating the left panel restores its measured edge without changing the composer');
    await evaluate(`(() => {
      const frame = document.querySelector('[data-prism-wallpaper-frame]');
      const sidebar = frame.querySelector('[data-app-shell-left-panel-appearance]');
      sidebar.style.removeProperty('width');
      frame.removeAttribute('data-app-shell-page-sidebar');
      sidebar.removeAttribute('data-app-shell-left-panel-appearance');
      sidebar.setAttribute('data-app-shell-page-sidebar', '');
      window.__codexPrism.refresh();
    })()`);
    await openWallpaper();
    await setWallpaperSlider('blur', 4);
    await waitFor(`getComputedStyle(document.querySelector('${leftEdge}')).backdropFilter === 'blur(10px)'`,
      'side-panel wallpaper softens more strongly than the top edge at the same slider value');
    assert.equal(await cssValue(topEdge, 'backdrop-filter'), 'blur(4px)');
    await closeSettings();
    assert.equal(await cssValue('[data-app-shell-surface-backing]', 'background-color'), 'rgba(0, 0, 0, 0)',
      'the macOS conversation backing no longer hides the wallpaper');
    const backingColors = `['::before', '::after'].map(pseudo =>
      getComputedStyle(document.querySelector('[data-app-shell-surface-backing]'), pseudo).backgroundColor)`;
    assert.deepEqual(await evaluate(backingColors), Array(2).fill('rgba(0, 0, 0, 0)'));
    assert.match(await cssValue('[data-app-shell-page-sidebar]', 'background-image'), /^linear-gradient/);
    assert.match(await cssValue('[data-prism-codex-surface="conversation"]', 'background-image'), /^linear-gradient/);
    assert.equal(await cssValue('[data-app-shell-main-surface]', 'background-color'), 'rgba(0, 0, 0, 0)');
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-app-shell-main-content-layout]'), '::before').backgroundColor`),
      'rgba(0, 0, 0, 0)', 'the native opaque conversation underlay is transparent in full-window mode');
    assert.ok((await pixels(...canvasTarget, 1, 1))[0] > 45, 'the image visibly reaches the conversation through the native shell');
    await evaluate(`(() => {
      const tabs = document.createElement('div');
      tabs.setAttribute('data-app-shell-tabs', 'true');
      tabs.style.cssText = 'position:absolute;inset:90px 0 0 auto;width:280px';
      const markup = new DOMParser().parseFromString(\`
        <div data-app-shell-tab-strip-controller="right">
          <div data-app-shell-tab-controller="right" data-tab-id="workspace-new-tab:test">
            <button role="tab" aria-selected="true">New tab</button>
          </div>
          <div data-app-shell-tab-controller="right" data-tab-id="terminal:test">
            <button role="tab" aria-selected="false">Terminal</button>
          </div>
        </div>
        <div class="bg-[var(--app-shell-panel-background,var(--color-surface))]" style="height:100%;background:#171717">
          <div role="tabpanel" data-app-shell-tab-panel-controller="right" data-tab-id="workspace-new-tab:test" style="height:100%">
            <div data-new-tab-scroll-root="true" style="height:100%;background:#171717">
              <input data-browser-sidebar-address-input="true" aria-label="Search files or enter URL">
            </div>
          </div>
          <div role="tabpanel" data-app-shell-tab-panel-controller="right" data-tab-id="terminal:test" hidden>Terminal</div>
        </div>\`, 'text/html');
      tabs.append(...markup.body.children);
      tabs.querySelectorAll('[role=tab]').forEach(button => button.addEventListener('click', () => {
        const active = button.parentElement.dataset.tabId;
        for (const candidate of tabs.querySelectorAll('[role=tab]')) {
          candidate.setAttribute('aria-selected', String(candidate === button));
        }
        for (const panel of tabs.querySelectorAll('[role=tabpanel]')) panel.hidden = panel.dataset.tabId !== active;
      }));
      document.querySelector('[data-app-shell-frame]').append(tabs);
    })()`);
    const workspaceBacking = '[data-app-shell-tab-panel-controller="right"]';
    const backingFill = `getComputedStyle(document.querySelector('${workspaceBacking}').parentElement).backgroundColor`;
    await waitFor(`${backingFill} === 'rgba(0, 0, 0, 0)'`, 'the active empty workspace reveals the shared wallpaper');
    const workspacePoint = await evaluate(`(() => {
      const box = document.querySelector('[data-new-tab-scroll-root]').getBoundingClientRect();
      return [Math.round(box.left + 75), Math.round(box.top + 110)];
    })()`);
    const tintedWorkspace = await pixels(...workspacePoint, 1, 1);
    assert.notDeepEqual(tintedWorkspace, [23, 23, 23, 255], 'the wallpaper paints behind the empty workspace');
    await click("document.querySelector('[data-browser-sidebar-address-input]')");
    assert.equal(await evaluate("document.activeElement.matches('[data-browser-sidebar-address-input]')"), true);
    await click(`document.querySelector('[data-tab-id="terminal:test"] [role="tab"]')`);
    await waitFor(`${backingFill} === 'rgb(23, 23, 23)'`, 'switching to an existing terminal restores its native backing');
    assert.deepEqual(await pixels(...workspacePoint, 1, 1), [23, 23, 23, 255]);
    await click(`document.querySelector('[data-tab-id="workspace-new-tab:test"] [role="tab"]')`);
    await waitFor(`${backingFill} === 'rgba(0, 0, 0, 0)'`, 'returning to the empty workspace restores its wallpaper');
    assert.deepEqual(await pixels(...workspacePoint, 1, 1), tintedWorkspace);
    const workspaceSwitches = await evaluate(`(async () => {
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      await frame();
      await frame();
      const tab = id => document.querySelector('[data-tab-id="' + id + ':test"] [role="tab"]');
      const backing = document.querySelector('[data-app-shell-tab-panel-controller="right"]').parentElement;
      const hasWallpaper = () => backing.hasAttribute('data-prism-workspace-new-tab-backing');
      const originalBounds = Element.prototype.getBoundingClientRect;
      let editorReads = 0;
      Element.prototype.getBoundingClientRect = function () {
        if (this.matches('[data-composer-body] [contenteditable="true"]')) editorReads++;
        return originalBounds.call(this);
      };
      try {
        const states = [];
        for (let i = 0; i < 12; i++) {
          tab('terminal').click();
          await Promise.resolve();
          states.push(hasWallpaper());
          tab('workspace-new-tab').click();
          // A telemetry reply can arrive before the wallpaper observer runs.
          window.__codexPrism.update('stale-fixture-id', null);
          await Promise.resolve();
          states.push(hasWallpaper());
          await frame();
        }
        await frame();
        return { correctBacking: states.every((shown, index) => shown === (index % 2 === 1)), editorReads };
      } finally {
        Element.prototype.getBoundingClientRect = originalBounds;
      }
    })()`);
    assert.deepEqual(workspaceSwitches, { correctBacking: true, editorReads: 0 },
      'workspace-only changes update the backing before paint without resolving the composer');
    await openWallpaper();
    await toggleFullWindow();
    await waitFor(wallpaperReady('conversation'), 'disabling full-window mode returns the wallpaper to the conversation');
    assert.equal(await cssValue('[data-app-shell-main-surface]', 'background-color'), 'rgb(23, 23, 23)', 'the host fill is restored');
    assert.equal(await cssValue('[data-app-shell-surface-backing]', 'background-color'), 'rgb(23, 23, 23)');
    assert.deepEqual(await evaluate(backingColors), Array(2).fill('rgb(23, 23, 23)'));
    assert.equal(await evaluate(backingFill), 'rgb(23, 23, 23)', 'window scope off restores the new tab backing');
    await click(wallpaperOption('useWallpaperAccent'));
    await waitFor('!document.documentElement.hasAttribute("data-prism-wallpaper-accent")', 'turning off image colors restores the previous accent');
    assert.equal(await cssValue('html', '--prism-accent'), oldAccent);
    await evaluate(`(() => {
      const frame = document.querySelector('[data-app-shell-frame]');
      frame.querySelector('[data-app-shell-surface-backing]').remove();
      frame.querySelector('[data-app-shell-tabs]').remove();
      frame.replaceWith(...frame.children);
      document.getElementById('fixture-native-wallpaper-shell').remove();
    })()`);
    await closeSettings();
    await evaluate('fixture.scene("conversation"); window.__codexPrism.refresh()');
    await waitFor(wallpaperReady('conversation'), 'the wallpaper follows the conversation surface');
    assert.match(await cssValue(wallpaper, '--ag-prism-wp-conv-scrim'), /65%/);
    assert.notDeepEqual(await pixels(...canvasTarget, 1, 1), imagePixel, 'conversation scrim changes the painted pixels');
    await openWallpaper();
    assert.equal(await pick('palette', 'host'), true);
    await evaluate('document.documentElement.dataset.theme = "light"');
    for (const [setting, value] of [['opacity', 0.57], ['dim', 0.15], ['conv-overlay', 0.35]]) {
      await setWallpaperSlider(setting, value);
      await delay(40);
    }
    await closeSettings();
    await waitFor(`getComputedStyle(document.querySelector('${wallpaperMedia}')).opacity === '0.57'`,
      'the light theme uses the saved wallpaper opacity');
    const lightPixel = await pixels(...canvasTarget, 1, 1);
    assert.ok(lightPixel[0] - lightPixel[1] > 60,
      `the light conversation preserves the red wallpaper's color separation (${lightPixel})`);
    const scrimSelector = `document.querySelector('${wallpaper}')`;
    const scrim = () => evaluate(`getComputedStyle(${scrimSelector}, '::after').backgroundColor`);
    assert.match(await scrim(), /\/ 0\.268\d*\)/, 'light conversation lifts the background at the default slider value');
    assert.equal(await evaluate(`(() => {
      const response = document.createElement('div');
      response.setAttribute('data-turn-response', '');
      const text = document.createElement('p');
      text.setAttribute('data-markdown-text-style', 'prose');
      response.append(text);
      document.querySelector('[data-prism-codex-surface="conversation"]').append(response);
      const shadow = getComputedStyle(text).textShadow;
      response.remove();
      return shadow;
    })()`), 'none', 'conversation text stays unshadowed over a light wallpaper');
    await evaluate(`(() => {
      const sidebar = document.querySelector('[data-app-shell-page-sidebar]');
      const nav = document.createElement('nav');
      nav.setAttribute('data-sidebar-navigation-root', '');
      nav.style.width = '240px';
      const heading = document.createElement('span');
      heading.className = 'text-codex-description';
      heading.textContent = 'Recent';
      nav.append(heading);
      sidebar.append(nav);
      Object.assign(document.querySelector('main').style, { left: '180px', width: 'calc(100% - 180px)' });
    })()`);
    await openWallpaper();
    await toggleFullWindow();
    await waitFor(fullWallpaper, 'light wallpaper moves to the full-window frame');
    assert.match(await cssValue('[data-prism-codex-surface="conversation"]', 'background-image'), /\/ 0\.268\d*\)/,
      'full-window light wallpaper keeps the same reading scrim');
    const sidebarTint = `getComputedStyle(document.querySelector('${wallpaper}'), '::after')`;
    const readingEdge = `document.querySelector('[data-prism-codex-surface="conversation"]').getBoundingClientRect().left -
      document.querySelector('[data-prism-wallpaper-frame]').getBoundingClientRect().left`;
    await waitFor(`parseFloat(${sidebarTint}.width) === (${readingEdge}) && (${readingEdge}) > 0`,
      'the wallpaper tint ends at the measured edge of the reading area');
    const lightSidebar = await evaluate(`(() => {
      const tint = ${sidebarTint};
      const ink = getComputedStyle(document.querySelector('[data-sidebar-navigation-root] .text-codex-description')).color;
      return [tint.backgroundColor.includes('/ 0.56'), tint.backgroundImage, tint.top, tint.bottom, tint.backdropFilter, ink];
    })()`);
    const sidebarInk = await themeAttr('data-prism-codex') === 'alabaster' ? 'rgb(63, 56, 48)' : 'rgb(51, 65, 85)';
    assert.deepEqual(lightSidebar, [true, 'none', '0px', '0px', 'none', sidebarInk],
      'the tint reaches the sidebar edge without a gradient or additional blur');
    await evaluate('Object.assign(document.querySelector("main").style, { left: "218px", width: "calc(100% - 218px)" })');
    await waitFor(`parseFloat(${sidebarTint}.width) === 218`, 'the tint follows a resized sidebar');
    assert.equal(await evaluate(`document.querySelector('[data-prism-wallpaper-frame]').style.getPropertyValue('--prism-wallpaper-tint-width')`), '');
    await evaluate('document.querySelector("[data-sidebar-navigation-root]").remove(); document.querySelector("main").style.width = "calc(100% - 220px)"');
    await waitFor(`parseFloat(${sidebarTint}.width) === 0`, 'unknown or undocked layouts do not tint the reading area');
    await evaluate('document.querySelector("main").style.removeProperty("left"); document.querySelector("main").style.removeProperty("width")');
    await toggleFullWindow();
    await waitFor(wallpaperReady('conversation'), 'light wallpaper returns to the conversation');
    for (const [setting, expected] of [[0, /\/ 0\)/], [1, / 1\)$|^color\(srgb [^/]+\)$/]]) {
      await setWallpaperSlider('conv-overlay', setting);
      await delay(50);
      assert.match(await scrim(), expected, 'the light scrim retains both slider endpoints');
    }
    await evaluate('document.documentElement.dataset.theme = "dark"');
    assert.equal(await pick('palette', 'warm'), true);
    for (const [setting, value] of [['opacity', 0.85], ['dim', 0], ['conv-overlay', 0.65]]) {
      await setWallpaperSlider(setting, value);
      await delay(40);
    }
    await closeSettings();
    await evaluate('fixture.scene("home"); window.__codexPrism.refresh()');
    await openWallpaper();
    const wallpaperPower = wallpaperSelector('enable-off');
    assert.deepEqual(await evaluate(`[(${wallpaperPower}).textContent, (${wallpaperPower}).checkVisibility()]`),
      ['关闭壁纸', true], 'active wallpaper offers an explicit, visible close action');
    await clickWallpaper('enable-off');
    await waitFor(`!document.querySelector('${wallpaper}')`, 'disable removes the layer immediately');
    await waitFor(`(${wallpaperSelector('status')}).textContent === '已关闭 · 已记住 two-color.png'`,
      'the off state identifies the saved image');
    assert.deepEqual(await evaluate(`[document.activeElement === (${wallpaperSelector('enable-on')}),
      (${wallpaperSelector('enable-on')}).textContent]`), [true, '启用背景壁纸'],
    'the same action stays focused and becomes the enable button');
    await clickWallpaper('enable-on');
    await waitFor(wallpaperReady('home'), 'enable restores the chosen file');
    const replacementPng = await evaluate(`(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#19aa63';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return canvas.toDataURL().split(',')[1];
    })()`);
    writeFileSync(wallpaperImage, Buffer.from(replacementPng, 'base64'));
    await selectWallpaper(wallpaperImage);
    await waitFor(wallpaperPending, 'an updated file with the same name is staged');
    await clickWallpaper('apply-btn');
    await waitFor(`document.querySelector('${wallpaperMedia}')?.naturalWidth === 128`,
      'the new image is rendered even when the file name matches');
    const invalidPath = join(profile, 'invalid.png');
    writeFileSync(invalidPath, 'not an image');
    await selectWallpaper(invalidPath);
    await waitFor(`Boolean(document.querySelector('.ag-prism-wp-status[data-tone="error"]'))`, 'undecodable file shows an error');
    assert.equal(await evaluate(`(${wallpaperSelector('path-input')}).value`), 'two-color.png', 'failed selection keeps the previous image');
    if (wallpaperMediaDir) {
      const player = `document.querySelector('${wallpaperMedia}')`;
      const expectVideoFrames = async detail => {
        const frames = await evaluate(`(${player}).getVideoPlaybackQuality().totalVideoFrames`);
        await waitFor(`!(${player}).paused && (${player}).getVideoPlaybackQuality().totalVideoFrames > ${frames + 2}`, detail);
      };
      for (const extension of ['mp4', 'webm']) {
        await selectWallpaper(join(wallpaperMediaDir, 'wallpaper.' + extension));
        await waitFor(wallpaperPending, extension + ' is staged');
        if (extension === 'mp4') assert.equal(await evaluate(wallpaperReady('home')), true, 'the applied wallpaper stays until confirmation');
        await clickWallpaper('apply-btn');
        await waitFor(wallpaperReady('home', 'video'), extension + ' wallpaper loads');
        await setWallpaperSlider('blur', 16);
        assert.equal(await pick('performanceMode', 'quality'), true);
        await waitFor(`getComputedStyle(document.querySelector('${topEdge}')).backdropFilter === 'blur(16px)'`,
          'quality mode keeps true edge blur during video playback');
        for (const mode of ['performance', 'balanced']) {
          assert.equal(await pick('performanceMode', mode), true);
          assert.equal(await cssValue(topEdge, 'backdrop-filter'), 'none', mode + ' avoids per-frame edge filtering');
          assert.ok(Math.abs(Number(await cssValue(topEdge, 'opacity')) - 1 / 3) < .001,
            'the slider controls the static edge tint in ' + mode);
        }
        const pauseOn = wallpaperSelector('pause-blur-on');
        const pauseOff = wallpaperSelector('pause-blur-off');
        if (await evaluate(`(${pauseOn}).getAttribute('aria-pressed') === 'false'`)) {
          await clickWallpaper('pause-blur-on');
          await waitFor(`(${pauseOn}).getAttribute('aria-pressed') === 'true'`, 'the switch turns back on');
        }
        await closeSettings();
        await evaluate("dispatchEvent(new Event('focus'))");
        await waitFor(`(${player})?.currentTime > .08 && !(${player}).paused`, extension + ' video advances when focused');
        assert.equal(await evaluate(`(${player}).muted && (${player}).loop`), true);
        if (extension === 'mp4') {
          const idleSlider = wallpaperSelector('idle-pause');
          await openWallpaper();
          assert.deepEqual(await evaluate(`[ (${idleSlider}).min, (${idleSlider}).max, (${idleSlider}).value ]`), ['1', '15', '3']);
          await evaluate(`(() => {
            const now = Date.now, timeout = window.setTimeout, clear = window.clearTimeout;
            let clock = now(), pending;
            Date.now = () => clock;
            window.setTimeout = (callback, ms, ...args) => {
              if (callback.name !== 'syncIdleTimer') return timeout(callback, ms, ...args);
              pending = { callback, at: clock + ms };
              return -41;
            };
            window.clearTimeout = id => { if (id === -41) pending = undefined; else clear(id); };
            window.wallpaperClock = {
              tick(ms) {
                clock += ms;
                if (pending?.at <= clock) {
                  const callback = pending.callback;
                  pending = undefined;
                  callback();
                }
              },
              restore() {
                Date.now = now; window.setTimeout = timeout; window.clearTimeout = clear;
                delete window.wallpaperClock;
              }
            };
          })()`);
          await setWallpaperSlider('idle-pause', 1);
          await closeSettings();
          await evaluate('fixture.sidebarRunning("two", true)');
          await delay(40);
          await evaluate('wallpaperClock.tick(120000)');
          assert.equal(await evaluate(`(${player}).paused`), false, 'a different running conversation prevents idle pause');
          await evaluate('fixture.sidebarRunning("two", false)');
          await delay(40);
          await evaluate('wallpaperClock.tick(59000)');
          assert.equal(await evaluate(`(${player}).paused`), false, 'the minute starts after the last task ends');
          await key('ArrowLeft', 37);
          await evaluate('wallpaperClock.tick(59000)');
          assert.equal(await evaluate(`(${player}).paused`), false, 'real keyboard input restarts the countdown');
          await evaluate('wallpaperClock.tick(1000)');
          await waitFor(`(${player}).paused`, 'foreground video pauses after one idle minute');
          await key('ArrowLeft', 37);
          await expectVideoFrames('interacting with Codex resumes the same player');
          await evaluate('wallpaperClock.restore()');
          await openWallpaper();
          assert.equal(await pick('typingEffects', 'glow'), true);
          await closeSettings();
          await click(`document.querySelector(${selector})`);
          await send('Input.insertText', { text: 'test' });
          await waitFor(`document.querySelectorAll('[data-prism-typing-particle="glow"]').length === 3`,
            'typing effects appear while the video plays');
          await expectVideoFrames('wallpaper playback advances with typing effects enabled');
          await openWallpaper();
          assert.equal(await pick('typingEffects', 'off'), true);
          await closeSettings();
        }
        await openSettings();
        await evaluate(interaction);
        await selectWeather('snow');
        await setScope('background');
        for (const scene of ['snow', 'rain', 'fireflies']) {
          await selectWeather(scene);
          await waitFor(`${background}?.dataset.prismWinter === '${scene}' && (${background}.getAnimations({subtree:true}).length > 0 ||
            Boolean(${background}.querySelector('[data-weather-canvas]')))`, `${scene} animates in the full background`);
          await expectVideoFrames(`wallpaper keeps playing alongside full-background ${scene}`);
          await evaluate("window.dispatchEvent(new Event('blur'))");
          assert.equal(await evaluate(`${background}.getAnimations({subtree:true}).length`), 0);
          await evaluate("window.dispatchEvent(new Event('focus'))");
        }
        await selectWeather('rain');
        await setScope('composer');
        await waitFor(`${layer}?.dataset.prismWinter === 'rain' && !${background}`, 'local rain may coexist with video');
        await selectWeather('off');
        await waitFor(`!${layer}`, 'the weather test restores the default');
        await closeSettings();
        await evaluate("dispatchEvent(new Event('blur'))");
        await waitFor(`(${player}).paused`, 'blur pauses video');
        await evaluate("dispatchEvent(new Event('focus'))");
        await waitFor(`!(${player}).paused`, 'focus resumes video');
        await openWallpaper();
        await clickWallpaper('pause-blur-off');
        await waitFor(`(${pauseOff}).getAttribute('aria-pressed') === 'true'`, 'the switch turns off');
        assert.equal(await evaluate(`(${wallpaperSelector('status')}).textContent`), '已启用动态视频壁纸。');
        await closeSettings();
        await evaluate("dispatchEvent(new Event('blur'))");
        await expectVideoFrames('turning off pause on blur lets a visible unfocused window keep playing');
        await evaluate(`Object.defineProperty(document, 'hidden', { configurable:true, value:true });
          document.dispatchEvent(new Event('visibilitychange'))`);
        await waitFor(`(${player}).paused`, 'a hidden renderer pauses even with the switch off');
        const pausedTime = await evaluate(`(${player}).currentTime`);
        await delay(260);
        assert.equal(await evaluate(`(${player}).currentTime`), pausedTime, 'hidden playback clock stays stopped');
        await evaluate(`delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))`);
        await expectVideoFrames('becoming visible resumes the same wallpaper');
        await evaluate("dispatchEvent(new Event('focus'))");
        await send('Emulation.setEmulatedMedia', { features: [{ name:'prefers-reduced-motion', value:'reduce' }] });
        await waitFor(`(${player}).paused`, 'system reduced motion pauses wallpaper video');
        await send('Emulation.setEmulatedMedia', { features: [] });
        await evaluate('fixture.scene("conversation"); window.__codexPrism.refresh()');
        await expectVideoFrames(extension + ' renders new wallpaper frames in a conversation');
        await openWallpaper();
        await evaluate(`(() => {
          const stop = document.createElement('button');
          stop.id = 'fixture-wallpaper-stop';
          stop.setAttribute('aria-label', 'Stop');
          document.querySelector('[data-composer-trailing-controls]').append(stop);
        })()`);
        await expectVideoFrames('balanced keeps wallpaper playing during an answer');
        assert.equal(await pick('performanceMode', 'performance'), true);
        await waitFor(`(${player}).paused`, 'switching to power saving pauses wallpaper during an answer');
        const frozen = await evaluate(`[${player}.currentTime, ${player}.getVideoPlaybackQuality().totalVideoFrames]`);
        await delay(500);
        assert.deepEqual(await evaluate(`[${player}.currentTime, ${player}.getVideoPlaybackQuality().totalVideoFrames]`),
          frozen, 'an active answer in power-saving mode produces no new video frames');
        assert.equal(await pick('performanceMode', 'quality'), true);
        await expectVideoFrames('switching to quality resumes while the answer is still running');
        assert.equal(await pick('performanceMode', 'performance'), true);
        await waitFor(`(${player}).paused`, 'switching back to power saving freezes the same player');
        await evaluate(`document.getElementById('fixture-wallpaper-stop').remove()`);
        await expectVideoFrames('ending an answer resumes video even in power-saving mode');
        assert.equal(await pick('performanceMode', 'balanced'), true);
        await toggleFullWindow();
        await waitFor(fullWallpaper, 'the conversation video moves to the full-window background');
        assert.equal(await cssValue(leftEdge, 'backdrop-filter'), 'none', 'the softer sidebar does not add a live video filter in balanced mode');
        assert.ok(Number(await cssValue(leftEdge, 'opacity')) > Number(await cssValue(topEdge, 'opacity')));
        assert.equal(await evaluate(`document.querySelectorAll('${wallpaper} video').length`), 1, 'the edge effect shares the active video frame');
        await closeSettings();
        await expectVideoFrames(extension + ' keeps rendering new frames in full-window mode');
        await openWallpaper();
        await toggleFullWindow();
        await waitFor(wallpaperReady('conversation', 'video'), 'the video moves back to the main area');
        await closeSettings();
        await evaluate('fixture.scene("home"); window.__codexPrism.refresh()');
        await openWallpaper();
      }
    }
    await toggleFullWindow();
    await waitFor(fullWallpaper, 'saved wallpaper uses full-window scope before restart');
    await click(wallpaperOption('useWallpaperAccent'));
    await waitFor('window.__agPrismWallpaper.bridge.getConfig().then(result => result.config?.useWallpaperAccent)',
      'the image color preference is saved');
    if (wallpaperMediaDir) assert.equal(await themeAttr('data-prism-wallpaper-accent'), null, 'video keeps the regular accent');
    if (wallpaperMediaDir) {
      await closeSettings();
      await evaluate("dispatchEvent(new Event('focus'))");
      await waitFor(`document.querySelector('${wallpaperMedia}')?.currentTime > .15`, 'video is playing before the upgrade');
      await evaluate(`(() => {
        const oldMedia = document.querySelector('${wallpaperMedia}');
        window.fixtureOldWallpaperUrl = oldMedia.src;
        window.fixtureWallpaperRevoked = false;
        const revoke = URL.revokeObjectURL;
        URL.revokeObjectURL = function (url) {
          if (url === fixtureOldWallpaperUrl) fixtureWallpaperRevoked = true;
          return revoke.call(this, url);
        };
      })()`);
      await evaluate(asset('src/compat/codex-wallpaper-swap.cjs'));
      await evaluate('window.__codexPrismWallpaperSwap.capture(); window.__codexPrism.remove()');
      assert.equal(await evaluate(`(() => {
        const cover = document.querySelector('div[data-prism-codex-wallpaper-swap] canvas');
        return !!cover && cover.checkVisibility() &&
          cover.getContext('2d').getImageData(cover.width / 2, cover.height / 2, 1, 1).data[3] === 255;
      })()`), true, 'a painted frame survives the legacy renderer teardown');
      assert.equal(await evaluate('fixtureWallpaperRevoked'), true, 'the legacy local Blob URL is revoked');
      await mountBundle();
      await waitFor(`!document.querySelector('div[data-prism-codex-wallpaper-swap]') &&
        document.querySelector('${wallpaperMedia}')?.getVideoPlaybackQuality().totalVideoFrames > 2`,
      'the snapshot is released and the replacement player renders frames');
      await openWallpaper();
    }
    await clickWallpaper('enable-off');
    await waitFor(`!document.querySelector('${wallpaper}')`, 'the wallpaper stops before restarting');
    await closeSettings();
  });
  const stopped = new Promise(resolve => browser.once('close', resolve));
  await send('Browser.close');
  await stopped;
  rmSync(marker, { force: true });
  browser = startBrowser();
  socket = await connectPage();
  await send('Page.enable');
  const startup = [settings, style, preload].join('\n;\n');
  const { identifier: startupId } = await send('Page.addScriptToEvaluateOnNewDocument', { source: startup });
  await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port + '/' });
  for (let i = 0; i < 90 && !await evaluate('window.fixture?.frames?.length > 2'); i++) await delay(20);
  assert.equal(await evaluate('fixture.frames[0].theme'), 'warm', 'a fresh browser process reads the saved palette on its first frame');
  await mountBundle();
  const rememberedName = wallpaperMediaDir ? 'wallpaper.webm' : 'two-color.png';
  await openWallpaper();
  await waitFor(`(${wallpaperSelector('status')}).textContent === '已关闭 · 已记住 ${rememberedName}'`,
    'a browser restart remembers the disabled wallpaper and its name');
  assert.equal(await evaluate(`(${wallpaperSelector('idle-pause')}).value`), wallpaperMediaDir ? '1' : '3',
    'the idle pause preference survives a browser restart');
  assert.equal(await evaluate(`Boolean(document.querySelector('${wallpaper}'))`), false,
    'restarting while disabled does not mount the wallpaper or create a video player');
  assert.equal(await evaluate(`(${wallpaperSelector('clear-btn')}).textContent`), '移除已保存壁纸');
  await clickWallpaper('enable-on');
  await closeSettings();
  await waitFor(fullWallpaper, 'full-window scope is restored after a browser restart');
  await waitFor(`Boolean(document.querySelector('${wallpaperMedia}')?.${wallpaperMediaDir ? 'videoWidth' : 'naturalWidth'})`,
    'the saved media returns after a full browser restart');
  if (wallpaperMediaDir) {
    assert.equal(await evaluate('window.__agPrismWallpaper.bridge.getConfig().then(result => result.config.pauseOnBlur)'),
      false, 'the disabled pause-on-blur preference survives a browser restart');
    await evaluate("dispatchEvent(new Event('focus'))");
    await waitFor(`document.querySelector('${wallpaperMedia}').getVideoPlaybackQuality().totalVideoFrames > 2`,
      'the restored full-window video resumes rendering after restart');
  }
  await evaluate(queueAfterRestart);
  await settleQueue();
  const [restartedRoof, restartedQueue] = await evaluate(queuePlacement);
  assert.ok(Math.abs(restartedRoof - restartedQueue) <= 1,
    `after restart the pets mount above the newly rendered queue for the active conversation (${restartedRoof} vs ${restartedQueue})`);
  for (const action of ['steer', 'delete', 'menu']) await click(`document.getElementById('fixture-attached-${action}')`);
  assert.deepEqual(await evaluate('queueActions'), ['steer', 'delete', 'menu'], 'the attached rail actions remain clickable');
  await openWallpaper();
  assert.equal(await evaluate(`(${wallpaperOption('useWallpaperAccent')}).checked && (${wallpaperOption('fullWindow')}).checked`), true,
    'both wallpaper options persist through restart');
  await clickWallpaper('clear-btn');
  await waitFor(`!document.querySelector('${wallpaper}')`, 'clearing removes the wallpaper layer');
  await waitFor(`(${wallpaperSelector('path-input')}).value === '' && (${wallpaperSelector('clear-btn')}).disabled`,
    'removing the wallpaper clears the remembered file');
  assert.equal(await evaluate(fullWindow), true, 'clearing the wallpaper keeps the full-window appearance');
  assert.match(await cssValue('[data-prism-wallpaper-frame]', 'background-image'), /radial-gradient/);
  assert.equal(await themeAttr('data-prism-wallpaper-accent'), null);
  await toggleFullWindow();
  await waitFor(`!${fullWindow}`, 'full-window appearance stays independently reversible');
  await evaluate(`(${dialog}).querySelector('[data-ag-cs-cfg-action="reset"]').click()`);
  await waitFor(`${fullWindow} && (${wallpaperDefaults}).then(values => values.join(',') === '0.48,3,0.15,0.35,true,true')`,
    'reset restores the wallpaper sliders and both default switches');
  assert.equal(await evaluate(`(${wallpaperSelector('idle-pause')}).value`), '3');
  await closeSettings();
  await evaluate('localStorage.setItem("prism-for-codex.settings", "bad-json"); localStorage.setItem("prism-for-codex.palette", "alabaster")');
  await send('Page.reload');
  for (let i = 0; i < 90 && !await evaluate('window.fixture?.frames?.length > 2'); i++) await delay(20);
  await evaluate('document.documentElement.setAttribute("data-theme", "light")');
  assert.equal(await themeAttr('data-prism-codex'), 'alabaster', 'invalid configuration falls back to the existing legacy palette');

  if (settingsComparisonPath) {
    const origin = 'http://127.0.0.1:' + server.address().port;
    const evidencePrefix = settingsComparisonPath.replace(/\.json$/, '');
    const captureSettings = async (label, selector) => {
      const clip = await evaluate(`(() => {
        const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
        return { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(r.width, innerWidth - r.left),
          height: Math.min(r.height, innerHeight - r.top), scale: 1 };
      })()`);
      const shot = await send('Page.captureScreenshot', { format: 'png', clip });
      writeFileSync(evidencePrefix + '-' + label + '.png', Buffer.from(shot.data, 'base64'));
    };
    const inventory = `(() => {
      const section = document.getElementById('ag-cs-settings-sec');
      if (!section) return null;
      section.querySelector('[data-ag-cs-subtab="all"]').click();
      const rows = {};
      for (const row of section.querySelectorAll('[data-ag-cs-row]')) {
        const options = [...row.querySelectorAll('button[data-ag-cs-val],button[data-ag-cs-ext-val],button[data-ag-cs-ext-perf]')];
        rows[row.dataset.agCsRow] = options.map(option => ({
          value: option.dataset.agCsVal ?? option.dataset.agCsExtVal ?? JSON.stringify(option.dataset.agCsExtPerf),
          enabled: !option.disabled, defaultSelected: option.getAttribute('aria-pressed') === 'true',
        }));
      }
      return { tabs: [...section.querySelectorAll('[data-ag-cs-subtab]')].map(tab => tab.dataset.agCsSubtab), rows };
    })()`;
    await send('Page.navigate', { url: origin + '/' });
    for (let i = 0; i < 40 && !await evaluate('Boolean(window.fixture)'); i++) await delay(25);
    await mountBundle();
    await openSettings();
    await evaluate(`(${dialog}).querySelector('[data-ag-cs-cfg-action="reset"]').click()`);
    await evaluate(`(${dialog}).querySelector('[data-ag-cs-subtab="appearance"]').click()`);
    await delay(200);
    await captureSettings('codex', '#prism-codex-settings');
    const codexOptions = await evaluate(inventory);
    assert.equal(codexOptions.tabs.length, 7);
    const keys = Object.keys(codexOptions.rows).filter(name => codexOptions.rows[name].some(option => option.enabled));
    const exercise = async (rows, host) => {
      const results = {};
      for (const name of keys) {
        results[name] = [];
        for (const { value } of (rows[name] || []).filter(option => option.enabled)) {
          results[name].push({ value, ...await evaluate(`(() => {
            const row = document.querySelector('[data-ag-cs-row=' + JSON.stringify(${JSON.stringify(name)}) + ']');
            const selector = 'button[data-ag-cs-val],button[data-ag-cs-ext-val],button[data-ag-cs-ext-perf]';
            const asValue = el => el.dataset.agCsVal ?? el.dataset.agCsExtVal ?? JSON.stringify(el.dataset.agCsExtPerf);
            const button = [...row.querySelectorAll(selector)].find(el => asValue(el) === ${JSON.stringify(value)});
            if (!button || button.disabled) return { activated:false };
            button.click();
            const currentRow = document.querySelector('[data-ag-cs-row=' + JSON.stringify(${JSON.stringify(name)}) + ']');
            const active = [...currentRow.querySelectorAll(selector)].find(el => el.matches('[aria-pressed=true],[data-pressed]'));
            return { activated:true, selected:active ? asValue(active) : null,
              color:active ? getComputedStyle(active).backgroundColor : null };
          })()`) });
        }
      }
      assert.ok(Object.values(results).flat().length > 70, host + ' covers the selectable menu choices');
      return results;
    };
    const codexClicks = await exercise(codexOptions.rows, 'Codex');
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: startupId });
    await send('Page.navigate', { url: origin + '/reference-settings' });
    for (let i = 0; i < 40 && !await evaluate('Boolean(document.querySelector("#ag-cs-settings-sec button[data-ag-cs-subtab]"))'); i++) await delay(25);
    await evaluate(`document.querySelector('[data-ag-cs-subtab="appearance"]').click()`);
    await captureSettings('upstream', '#ag-cs-settings-sec');
    const upstreamOptions = await evaluate(inventory);
    assert.equal(await themeAttr('data-ag-cs-theme'), 'dark');
    assert.equal(await evaluate('Boolean(window.__codexPrismPaint)'), false);
    assert.ok(upstreamOptions, 'the exact upstream settings section renders against the safe fixture');
    assert.deepEqual(codexOptions.tabs, upstreamOptions.tabs);
    const upstreamClicks = await exercise(upstreamOptions.rows, 'Antigravity reference');
    const activated = results => Object.fromEntries(Object.entries(results).map(([key, entries]) => [key,
      entries.map(({ value, activated, selected }) => ({ value, activated, selected }))]));
    assert.deepEqual(activated(codexClicks), activated(upstreamClicks), 'shared settings expose identical selectable values');
    writeFileSync(settingsComparisonPath, JSON.stringify({
      upstreamRevision, upstream: { ...upstreamOptions, clicks: upstreamClicks },
      codex: { ...codexOptions, clicks: codexClicks },
    }, null, 2) + '\n');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: startup });
  }

  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  for (const [light, maximized] of [[false, false], [true, false], [false, true]]) {
    let baseline;
    for (const prism of [false, true]) {
      await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/native-frame?light=${Number(light)}&max=${Number(maximized)}&prism=${Number(prism)}` });
      for (let i = 0; i < 40 && !await evaluate('Boolean(window.nativeFrameFirstPaint)'); i++) await delay(25);
      const style = await evaluate('window.nativeFrameFirstPaint');
      const pixel = await pixels(1, 1, 1, 1);
      const fill = await pixels(35, 20, 1, 1);
      if (!prism) baseline = { style, pixel, fill };
      else {
        assert.deepEqual({ style, pixel, fill }, baseline, 'Prism preserves the native frame fill and corner from the first frame');
        assert.notDeepEqual(await pixels(110, 95, 1, 1), fill, 'the inset content still has Prism styling');
      }
    }
    assert.equal(baseline.style.radius, maximized ? '0px' : '14px');
    assert.equal(baseline.pixel[3], maximized ? baseline.fill[3] : 0, 'rendered corners follow the host shape');
  }
  for (const width of [1160, 390]) {
    const height = 720;
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor:1, mobile:false });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port + '/' });
    for (let i = 0; i < 40 && !await evaluate('Boolean(window.fixture)'); i++) await delay(25);
    await evaluate(`(() => {
      const html = document.documentElement;
      html.dataset.codexOs = 'darwin';
      html.dataset.codexWindowChrome = 'native';
      const frame = document.createElement('div');
      frame.setAttribute('data-app-shell-frame', '');
      frame.style.cssText = 'position:absolute;inset:0;border-radius:14px;overflow:hidden;background:#1e1f22cc';
      frame.append(document.querySelector('aside'), document.querySelector('main'));
      document.body.prepend(frame);
    })()`);
    await mountBundle();
    const corners = async () => {
      const results = [];
      for (const [x,y] of [[0,0],[width-1,0],[0,height-1],[width-1,height-1]]) results.push(await pixels(x,y,1,1));
      return results;
    };
    const before = await corners();
    assert.ok(before.every(pixel => pixel[3] === 0));
    const inside = await pixels(6, 590, 1, 1);
    await openSettings();
    await delay(190);
    assert.equal(await evaluate(`(${dialog}).open`), true);
    assert.equal(await evaluate("document.documentElement.hasAttribute('data-prism-settings-framed')"), true);
    assert.deepEqual(await corners(), before, 'the full runtime settings backdrop leaves all native window corners transparent');
    assert.notDeepEqual(await pixels(6, 590, 1, 1), inside, 'the modal still dims the painted interior');
    assert.equal(await evaluate(`document.elementFromPoint(6, 600) === (${dialog})`), true, 'the native modal still intercepts its backdrop');
    await closeSettings();
    await waitFor("!document.documentElement.hasAttribute('data-prism-settings-framed')", 'close clears the native frame backdrop');
    assert.deepEqual(await corners(), before);
  }

  await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port + '/' });
  for (let i=0;i<40 && !await evaluate('Boolean(window.fixture)');i++) await delay(25);
  await mountBundle();
  await openSettings();
  for (const [setting,value] of [['motionLevel','off'], ['homeGlow',false],
    ['ambientIntensity','0'], ['homeRipple',false], ['convRipple','off'], ['mascot','off']]) {
    assert.equal(await pick(setting,value), true);
  }
  await closeSettings();
  const composerCapture = `(() => {
    const shell = document.querySelector('[data-composer-surface-overflow]');
    const body = shell.querySelector('[data-composer-body]');
    const detail = el => {
      const cs = getComputedStyle(el);
      return { radius:cs.borderRadius, color:cs.backgroundColor, image:cs.backgroundImage, overflow:cs.overflow };
    };
    const b = body.getBoundingClientRect();
    return { bounds:[Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)],
      shell:detail(shell), body:detail(body) };
  })()`;
  const compositionFrames = [];
  for (const [sceneName, theme, width, hostRadius] of [
    ['home','light',1160,'22px'], ['waiting','dark',480,'17px'],
    ['conversation','dark',480,'17px'], ['conversation','dark',1024,'22px'],
  ]) {
    await send('Emulation.setDeviceMetricsOverride', { width,height:680,deviceScaleFactor:1,mobile:false });
    await evaluate(`(() => {
      document.documentElement.dataset.theme = '${theme}';
      if (fixture.frames.at(-1)?.phase !== '${sceneName}' || !document.querySelector('[data-composer-surface-overflow]')) {
        fixture.scene('${sceneName}');
      }
      document.querySelector('[data-composer-surface-overflow]').style.setProperty('--composer-border-radius', '${hostRadius}');
      window.__codexPrism.refresh();
    })()`);
    let nativeSample;
    for (const enabled of [false,true]) {
      await openSettings();
      assert.equal(await pick('composerRestyle', enabled), true);
      await closeSettings();
      await delay(70);
      const sample = await evaluate(composerCapture);
      const [x,y,w,h] = sample.bounds;
      const offsets = [[1,1],[w-2,1],[1,h-2],[w-2,h-2],[30,h-4],[Math.floor(w/2),h-4],[w-31,h-4]];
      const rgba = [];
      for (const [dx,dy] of offsets) rgba.push(await pixels(x+dx,y+dy,1,1));
      compositionFrames.push({sceneName,theme,width,enabled,...sample,rgba});
      if (!enabled) {
        nativeSample = sample;
        assert.equal((sceneName === 'home' ? sample.body : sample.shell).radius, hostRadius);
      } else {
        assert.deepEqual(sample.bounds, nativeSample.bounds);
        assert.equal(sample.body.radius, hostRadius, 'balanced follows the host token on each composer');
        if (sceneName !== 'home') assert.equal(sample.shell.radius, hostRadius, 'the outer shell retains the host curve');
        assert.equal(sample.shell.color, 'rgba(0, 0, 0, 0)', 'Prism has only one surface paint');
        assert.equal(sample.shell.image, 'none');
        assert.match(sample.body.image, /^linear-gradient/);
        assert.equal(sample.shell.overflow, 'visible', 'native popovers and attached pets are not clipped');
      }
      const lowerFill = rgba[5];
      assert.deepEqual(rgba.slice(4), [lowerFill, lowerFill, lowerFill], 'bottom edge has uniform surface color');
      assert.ok(rgba.slice(0,4).every(color => color.join('/') !== lowerFill.join('/')), 'four exterior corners remain outside the painted surface');
      if (process.env.PRISM_TEST_COMPOSER_PREFIX) {
        const shot = await send('Page.captureScreenshot', { format:'png',clip:{ x,y:y-8,width:w,height:h+14,scale:1 } });
        writeFileSync(process.env.PRISM_TEST_COMPOSER_PREFIX + '-' + sceneName + '-' + width + '-' + enabled + '.png', Buffer.from(shot.data,'base64'));
      }
    }
  }
  t.diagnostic('Composer shape samples ' + JSON.stringify(compositionFrames.map(({ sceneName,width,enabled,body,shell,rgba }) =>
    ({ sceneName,width,enabled,radius:enabled||sceneName==='home'?body.radius:shell.radius,corners:rgba.slice(0,4),bottom:rgba[5] }))));
  await evaluate(`document.querySelector('[data-composer-surface-overflow]').setAttribute('data-composer-drag-active','')`);
  assert.equal((await evaluate(composerCapture)).shell.color,'rgb(39, 107, 229)');
  assert.equal((await evaluate(composerCapture)).body.image,'none');

  await evaluate(`(() => {
    const shell = document.querySelector('[data-composer-surface-overflow]');
    shell.removeAttribute('data-composer-drag-active');
    const editor = shell.querySelector('[contenteditable=true]');
    const scroll = editor.closest('[data-composer-input-layout]');
    Object.assign(scroll.style, { overflowY: 'auto', height:'36px' });
    Object.assign(editor.style, { height:'auto', whiteSpace:'pre' });
    editor.textContent = Array.from({length:12}, (_, i) => 'Fixture line ' + i).join('\\n');
    const stored = JSON.parse(localStorage.getItem('prism-for-codex.settings'));
    stored.cornerStyle = 'sharp';
    const value = JSON.stringify(stored);
    localStorage.setItem('prism-for-codex.settings', value);
    dispatchEvent(new StorageEvent('storage',{key:'prism-for-codex.settings',newValue:value}));
  })()`);
  assert.equal((await evaluate(composerCapture)).body.radius, '22px', 'a legacy sharp preset cannot replace the host curve');
  const scroller = '[data-composer-input-layout]';
  assert.equal(await cssValue(scroller, 'scrollbar-width'), 'none');
  assert.equal(await cssValue('[data-composer-input]', 'scrollbar-width'), 'none');
  const cursor = await evaluate(`(() => {
    const scroller = document.querySelector('${scroller}');
    const r = scroller.getBoundingClientRect();
    return { x:r.left+40, y:r.top+12, scrollable:scroller.scrollHeight>scroller.clientHeight };
  })()`);
  assert.equal(cursor.scrollable, true);
  const { x, y } = cursor;
  await send('Input.dispatchMouseEvent', { type:'mouseWheel',x,y,deltaX:0,deltaY:80 });
  for (let i=0;i<12 && !await evaluate(`document.querySelector('${scroller}').scrollTop > 0`);i++) await delay(20);
  assert.ok(await evaluate(`document.querySelector('${scroller}').scrollTop > 0`), 'wheel scroll still reaches the editor');

});
