/* SPDX-License-Identifier: GPL-3.0-only
 * Modified for Prism for Codex by huan646943 on 2026-12-01.
 * Codex host adapter added to the Obsidian Prism fork.
 */
// Registers the palette before Codex parses or mounts its first controls.
(() => {
  const root = globalThis;
  const css = root.__codexPrismStyle;
  delete root.__codexPrismStyle;
  if (root.__codexPrismPaint?.style.textContent === css) return;
  root.__codexPrismPaint?.remove();

  const settingsApi = root.__codexPrismSettings;
  const darkMode = matchMedia('(prefers-color-scheme: dark)');
  const style = document.createElement('style');
  style.id = 'prism-codex-style';
  style.textContent = css;
  const observer = new MutationObserver(update);
  let html;
  let appliedAt;

  function update() {
    if (!html) {
      html = document.documentElement;
      if (!html) return '';
      observer.disconnect();
      observer.observe(html, { attributes: true, attributeFilter: ['data-theme'] });
    }
    const hostTheme = html.getAttribute('data-theme');
    const next = settingsApi.applyAppearance(html, hostTheme === 'dark' || (hostTheme !== 'light' && darkMode.matches));
    if (!style.isConnected) {
      (document.head || html).append(style);
      appliedAt ??= performance.now();
    }
    return next;
  }

  root.__codexPrismPaint = {
    style, update,
    get appliedAt() { return appliedAt; },
    remove() {
      observer.disconnect();
      darkMode.removeEventListener('change', update);
      style.remove();
      settingsApi.clearAppearance(html);
      delete root.__codexPrismPaint;
    },
  };
  if (!update()) observer.observe(document, { childList: true });
  darkMode.addEventListener('change', update);
})();

// Full renderer adapter.
(() => {
  'use strict';
  const root = globalThis;
  if (root.__codexPrism) return;
  const telemetryModule = root.__agPrismTelemetry;
  const html = document.documentElement;
  const editorSelector = '[data-composer-body] [contenteditable="true"][role="textbox"]';
  const threadComposerSelector = '[data-thread-find-composer], [data-thread-composer-backdrop]';
  const threadSelector = '[data-app-action-sidebar-thread-selected="true"][data-app-action-sidebar-thread-id]';
  const modelButtonSelector = 'button[data-selected-reasoning-effort]';
  const conversationMarker = '[data-above-composer-conversation-id]';
  const modelPickerSelector = '[data-model-picker-view]';
  const effortSliderSelector = '[data-model-picker-power-slider]';
  const nativeContextIndicator = 'span[role="img"][aria-label].icon-xs.text-codex-description';
  const warningLink = 'a[href="https://learn.chatgpt.com/docs/sandboxing?surface=app"]';
  const warningClearance = 'data-prism-codex-warning-visible';
  const permissionsControl = '[data-composer-navigation-target="permissions"]';
  const effortStarPeriods = new Map(Object.entries({
    minimal: 8.6, low: 7.2, medium: 5.6, high: 3.4, xhigh: 2.25,
    max: 1.8, ultra: 1.5, persistent: 1.25,
  }));
  const expandedNativePopover = '[aria-expanded="true"]:is([aria-haspopup]:not([aria-haspopup="false"]), [data-selected-reasoning-effort])';
  const modelMenuAttribute = 'data-prism-codex-model-menu';
  const localThreadId = root.__codexPrismLocalThreadId;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const fiveHours = 300;
  const week = 10080;
  const minimumFullCardWidth = 416;
  const homeSessionLimit = 16;
  const paint = root.__codexPrismPaint;

  let state = null;
  let usage = null;
  let snapshot = null;
  let destroyed = false;
  let palette = '';
  const settings = root.__codexPrismSettings.create({
    onChange: applyPreferences, onOpen: () => closeStatistics(), isWarning: () => permissionWarning, editorSelector,
  });
  const get = settings.get;
  const motionOff = () => reducedMotion.matches || get('motionLevel') === 'off';
  let telemetry;
  let pulse;
  let unwatchStatistics;
  let lastMascotActivity = -Infinity;
  let modelLabel = '';
  let effortTier = '';
  let stopButton = null;
  const stopSquare = document.createElement('span');
  stopSquare.setAttribute('data-prism-codex-stop-square', '');
  stopSquare.setAttribute('aria-hidden', 'true');
  let renderedRunning = false;
  const homeCacheKey = 'prism-for-codex.home';
  let homeRecords = '';
  let homeReady = false;
  let permissionWarning = false, suspendedStatistics = null;
  let composerFrame = 0;
  const hostAnchors = [
    '[data-codex-composer-root]', '[data-composer-body]', '[data-composer-trailing-controls]',
    threadComposerSelector, '[data-app-shell-main-surface]', conversationMarker, editorSelector,
    modelButtonSelector, effortSliderSelector, '.Range-CJS9gM', warningLink, '[data-app-shell-page-sidebar], [data-app-navigation-rail], [data-app-navigation-rail] :is(button[aria-haspopup="menu"],svg)',
    '[data-app-shell-tab-panel-controller="right"], [data-app-shell-tab-strip-controller="right"], [data-new-tab-scroll-root]',
  ].join(',');
  const hostChanges = root.__codexPrismObserveHost({
    getHost: () => state, hostAnchors, threadSelector, editorSelector, refresh,
  });
  function setAttr(el, name, value) {
    if (el && el.getAttribute(name) !== value) el.setAttribute(name, value);
  }
  function onHostFocus(event) {
    if (event.target?.matches?.(editorSelector)) {
      if (event.target.closest('[data-composer-body]') !== state?.composer) hostChanges.schedule();
      return;
    }
    const menu = event.target?.closest?.('[role="menu"]');
    if (!menu?.querySelector(modelPickerSelector)) return;
    setAttr(menu, modelMenuAttribute, '');
    telemetry?.dismissCards();
    syncEffortAnimation();
  }
  function onNativeComposerControl(event) {
    const control = event.target?.closest?.('button, [role="button"]');
    if (!control || !state?.composer.contains(control) || event.composedPath().includes(telemetry?.getPrimaryBar())) return;
    const previewOnly = event.type === 'pointerover';
    if (previewOnly && control.contains(event.relatedTarget)) return;
    telemetry?.dismissCards(previewOnly);
  }
  const mascotYield = (card = telemetry?.getPrimaryBar()?.shadowRoot?.getElementById('context-card')) =>
    card && !card.hidden && !card.inert ? 'peek' : 'none';
  const pets = root.__codexPrismCreateMascots({
    get, editorSelector, getHost: () => state, getModel: () => ({ label: modelLabel, tier: effortTier }),
    isStreaming: () => isStreaming(), getYield: mascotYield, motionReduced: motionOff,
  });
  const nativePopoverObserver = new MutationObserver(records => {
    if (records.some(record => record.target.matches(expandedNativePopover))) telemetry?.dismissCards();
    const cardChange = records.find(record => record.target.id === 'context-card');
    if (cardChange) {
      syncStatisticsPlacement();
      pets.rig?.setState({ yieldMode: mascotYield(cardChange.target) });
    }
  });
  function resolveHost() {
    const selectedId = localThreadId(document.querySelector(threadSelector)?.getAttribute('data-app-action-sidebar-thread-id'));
    const editors = [...document.querySelectorAll(editorSelector)].filter(el =>
      !el.closest('[hidden], [inert], [aria-hidden="true"], [data-app-shell-active-page="false"]') && el.getBoundingClientRect().height > 0);
    const focusedComposer = document.activeElement?.closest('[data-composer-body]');
    const editor = editors.find(el => el.closest('[data-composer-body]') === focusedComposer)
      || (selectedId && editors.find(el => {
        const marker = el.closest('[data-codex-composer-root]')?.querySelector(conversationMarker);
        return localThreadId(marker?.getAttribute('data-above-composer-conversation-id')) === selectedId;
      }))
      || editors.find(el => el.closest('[data-composer-body]') === state?.composer)
      || editors[0];
    if (!editor) return null;
    const composer = editor.closest('[data-composer-body]');
    const composerRoot = composer.closest('[data-codex-composer-root]');
    const shell = composer.parentElement?.closest('[data-composer-surface-overflow], [data-composer-overflow]');
    const surface = editor.closest('[data-includes-composer], [data-app-shell-main-surface]');
    if (!composerRoot || !surface) return null;
    const isThreadComposer = Boolean(composer.closest(threadComposerSelector));
    const sidebarId = isThreadComposer ? selectedId : null;
    const portalIds = Array.from(composerRoot.querySelectorAll(conversationMarker),
      marker => localThreadId(marker.getAttribute('data-above-composer-conversation-id')));
    const threadId = (sidebarId && portalIds.includes(sidebarId) && sidebarId) || portalIds.find(Boolean) || sidebarId;
    // Dot is a conversation without a local rollout or a home dashboard.
    const dot = composerRoot.hasAttribute('data-dot-composer');
    const view = isThreadComposer || threadId || dot ? 'conversation' : 'home';
    const trailing = composer.querySelector('[data-composer-trailing-controls]');
    const model = trailing?.querySelector(modelButtonSelector);
    const row = trailing?.firstElementChild;
    const modelGroup = childContaining(row, model);
    const modelParent = model?.parentElement;
    const modelLayout = modelParent && getComputedStyle(modelParent).display;
    const inlineModel = modelLayout === 'flex' || modelLayout === 'inline-flex' || modelLayout === 'contents';
    const toolbar = inlineModel ? modelParent : modelGroup && (modelGroup === model ? row : modelGroup);
    const greeting = view === 'home' ? surface.querySelector('[class*="Greeting-"] [data-feature="game-source"]') : null;
    const hero = greeting?.closest('[class*="Greeting-"]');
    const auraView = view === 'home' ? childContaining(surface, composer) :
      surface.querySelector(':scope > :not(.ag-cs-conv-aura-host, .ag-cs-ripple-host, #ag-prism-wallpaper-root)');
    return { composer, shell, surface, dot, greeting, hero, auraView, trailing, toolbar, model, id: threadId, view };
  }
  function childContaining(parent, node) {
    return node && parent && [...parent.children].find(child => child.contains(node));
  }
  const isDark = () => palette === 'obsidian' || palette === 'warm';
  const isStreaming = () => Boolean(stopButton) || usage?.streaming === true;
  const set = (el, key, value) => setAttr(el, key, String(value));
  const runningOptics = {
    isDestroyed: () => destroyed,
    isDarkTheme: isDark,
    getMinFrameGapMs: () => ({ native: 0, 60: 15.2, 120: 7.5 })[get('targetFps')] ?? 4.8,
    getAmbientIntensity: () => Number(get('ambientIntensity')) / 100,
    setAttrIfChanged: set,
    onFirstPaint: host => requestAnimationFrame(() => {
      if (host.isConnected) setAttr(host, 'data-prism-codex-painted', '');
    }),
    runGuardedMut: fn => fn(),
  };

  const ripple = root.__agPrismHomeRippleHost.createHomeRippleController({
    ...runningOptics,
    rippleCore: root.__agCsRippleCore,
    isAllowed: () => get('homeRipple') && get('homeLayout') !== 'off' && !motionOff(),
    isGlowAllowed: () => get('homeGlow') && get('homeLayout') !== 'off',
    getConvLevel: () => motionOff() ? 'off' : get('convRipple'),
    isConvRunning: isStreaming,
    motionReduced: motionOff,
    getHostTarget: () => {
      if (state?.view === 'home') return get('homeLayout') === 'off' ? null : { mode: 'home', root: state.surface, level: 'off',
        wf: get('homeRipple') && !motionOff(), wg: get('homeGlow') };
      const level = motionOff() ? 'off' : get('convRipple');
      return state?.view === 'conversation' && level !== 'off'
        ? { mode: 'conv', root: state.surface, level, wf: true, wg: false } : null;
    },
  });

  const aura = root.__agPrismConvAura.createConvAuraController({
    ...runningOptics,
    rippleCore: root.__agCsRippleCore,
    isHomeRippleEnabled: () => state?.view === 'conversation',
    isMotionStandardOrUltra: () => !motionOff() && get('motionLevel') !== 'subtle',
    isWindowFocused: () => document.hasFocus(),
    getHostTarget: () => state?.view === 'conversation' ? state.auraView : null,
    getSpectrumMode: () => get('accentTone') !== 'follow' ? get('accentTone') : palette === 'warm' || palette === 'alabaster' ? 'warm' : 'default',
    isHostRunning: isStreaming,
  });

  let runningVisual = 0;
  let motionHolds = 0;
  let motionReleaseFrame = 0;
  let switchHoldTimer = 0;
  function holdMotion() {
    motionHolds += 1;
    if (motionHolds !== 1) return;
    if (motionReleaseFrame) { cancelAnimationFrame(motionReleaseFrame); motionReleaseFrame = 0; }
    pets.rig?.holdMotion?.();
    aura.holdMotion?.();
    rim.cancelPendingRaf?.();
  }
  function releaseMotion() {
    if (!motionHolds) return;
    motionHolds -= 1;
    if (motionHolds || motionReleaseFrame) return;
    motionReleaseFrame = requestAnimationFrame(() => {
      motionReleaseFrame = requestAnimationFrame(() => {
        motionReleaseFrame = 0;
        if (motionHolds || destroyed) return;
        pets.rig?.releaseMotion?.();
        aura.releaseMotion?.();
      });
    });
  }
  function armSwitchHold() {
    if (switchHoldTimer) clearTimeout(switchHoldTimer);
    else holdMotion();
    switchHoldTimer = setTimeout(() => { switchHoldTimer = 0; releaseMotion(); }, 480);
  }
  function finishSwitchHold() {
    if (!switchHoldTimer) return;
    clearTimeout(switchHoldTimer);
    switchHoldTimer = 0;
    releaseMotion();
  }
  function onSwitchPointerDown(event) {
    if (event.button !== 0) return;
    const row = event.target?.closest?.(root.__codexPrismSidebar.switchTarget);
    if (!row || row.hasAttribute('data-selected') || row.getAttribute('data-app-action-sidebar-thread-selected') === 'true') return;
    armSwitchHold();
  }
  function syncRunning() {
    const next = state?.trailing?.querySelector('button:is([aria-label="Stop"], [aria-label="停止"], [aria-label="停止生成"])') || null;
    if (next !== stopButton) {
      stopButton?.removeAttribute('data-prism-codex-stop');
      stopSquare.remove();
      stopButton = next;
      setAttr(stopButton, 'data-prism-codex-stop', '');
    }
    if (stopButton && stopSquare.parentElement !== stopButton) stopButton.append(stopSquare);
    const running = isStreaming();
    settings.syncWallpaperAnswering(running);
    if (running === renderedRunning) return;
    renderedRunning = running;
    const token = ++runningVisual;
    holdMotion();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      try {
        if (token !== runningVisual || destroyed || isStreaming() !== running) return;
        pets.rig?.setState({ streaming: running });
        pets.rig?.notify?.(running ? 'send' : 'aura-complete');
        aura.sync();
      } finally {
        releaseMotion();
      }
    }));
  }

  function syncModelAction() {
    const model = state?.trailing?.querySelector(modelButtonSelector);
    if (!model) return;
    const previousTier = effortTier;
    const previousLabel = modelLabel;
    effortTier = model.getAttribute('data-selected-reasoning-effort');
    modelLabel = model.textContent.trim();
    state.model = model;
    if (previousTier !== effortTier || previousLabel !== modelLabel) pets.syncModel();
    const bar = telemetry?.getPrimaryBar();
    if (bar && bar.parentElement === state.toolbar) insertBar(state.toolbar, bar);
    if (previousTier !== effortTier) syncEffortAnimation();
    if (previousTier && previousTier !== effortTier) {
      pets.rig?.notify?.('effort-tier', { tier: effortTier });
    } else if (previousLabel && previousLabel !== modelLabel) {
      pets.rig?.notify?.('model-shift');
    }
  }

  function syncEffortAnimation(model = state?.model) {
    const tier = model?.getAttribute('data-selected-reasoning-effort') || 'medium';
    const period = effortStarPeriods.get(tier) ?? effortStarPeriods.get('medium');
    for (const slider of document.querySelectorAll(effortSliderSelector)) {
      if (get('effortSliderModule') === 'off') slider.removeAttribute('data-prism-codex-effort');
      else setAttr(slider, 'data-prism-codex-effort', tier);
      const track = slider.querySelector('.Range-CJS9gM');
      const animation = track?.getAnimations({ subtree: true })
        .find(item => item.animationName === 'prism-effort-stars');
      if (animation) {
        const rate = animation.effect.getTiming().duration / (period * 1000);
        if (animation.playbackRate !== rate) animation.updatePlaybackRate(rate);
      }
    }
  }
  const onReducedMotionChange = () => applyPreferences();
  function flushComposer() {
    composerFrame = 0;
    if (root.__codexPrismInputHot?.hot()) {
      composerFrame = requestAnimationFrame(flushComposer);
      return;
    }
    syncRunning();
    syncModelAction();
  }
  const composerObserver = new MutationObserver(records => {
    if (composerFrame || records.every(record => record.type === 'childList' &&
      [...record.addedNodes, ...record.removedNodes].every(node => node === stopSquare))) return;
    composerFrame = requestAnimationFrame(flushComposer);
  });

  const rim = root.__agPrismRimCanvas.createPrismRimCanvasController({
    ...runningOptics,
    motionReduced: motionOff,
    getAccentTone: () => get('accentTone'),
    canMountRealCanvas: () => get('composerRestyle'),
    onPointerActivity: now => {
      if (now - lastMascotActivity < 2500) return;
      lastMascotActivity = now;
      pets.rig?.notify?.('activity');
    },
    onComposerRimUpdate: info => pets.rig?.setRimLight?.(info),
  });
  const rimPointerOptions = { capture: true, passive: true };

  const homeStudio = root.__agPrismHomeStudioPanel.createHomeStudioPanelController({
    ...runningOptics,
    usageCore: root.__agCsUsageCore,
    getHomeLayout: () => get('homeLayout'),
    getHostGreeting: () => state?.greeting,
    getLang: settings.getLang,
    uiText: (language) => ({
      ...root.__agCsLocales.getUiStrings(language),
      refreshBtnTitle: language.startsWith('zh') ? '刷新本机统计' : 'Refresh local statistics',
      quotaPoolsTitle: language.startsWith('zh') ? '最近记录的配额' : 'Latest recorded quotas',
      quotaLoading: language.startsWith('zh') ? '正在读取本机记录…' : 'Reading local records…',
      quotaEmptyHint: language.startsWith('zh') ? '本机近期会话暂无配额记录。' : 'No quotas recorded in recent local conversations.',
      homeLocalScopeNote: language.startsWith('zh')
        ? '最多统计此设备最近 16 个本地会话的记录'
        : 'Records from up to 16 recent local conversations on this device',
    }),
  });

  function applyTheme(force = false) {
    const next = paint.update();
    if (!force && next === palette) return;
    palette = next;
    // A parked panel keeps swatch colours painted for the previous palette.
    if (!homeStudio.hasConnectedPanel()) homeStudio.unmountPanelSeat();
    ripple.refreshTheme();
    aura.refreshTheme();
    rim.invalidateMetrics();
    pulse?.sync();
    settings.render();
  }
  function applyPreferences() {
    applyTheme(true);
    settings.applyPresentation();
    for (const [attribute, value] of [
      ['data-ag-cs-code-font', get('codeFont')], ['data-ag-cs-chat-font', get('chatFont')],
      ['data-ag-cs-ligatures', get('codeLigatures') ? '1' : '0'],
      ['data-prism-codex-stats', get('telemetryModule')],
    ]) setAttr(html, attribute, value);
    syncComposerStyle();
    syncEffortAnimation();
    syncTelemetryPreferences();
    pets.syncPreferences();
    ripple.sync();
    rim.rescanNow();
    homeRecords = '';
    if (get('homeLayout') !== 'studio') homeStudio.unmountPanelSeat();
  }
  function syncComposerStyle() {
    if (!state) return;
    state.composer.toggleAttribute('data-prism-codex-composer', get('composerRestyle'));
    if (get('composerRestyle')) setAttr(state.composer, 'data-ag-cs-prism-box', '1');
    else state.composer.removeAttribute('data-ag-cs-prism-box');
    state.composer.classList.toggle('surface-composer-card', get('composerRestyle'));
  }
  function quotaGroups(limits) {
    const windows = {};
    for (const limit of limits ?? []) {
      const entry = { remainingFraction: Math.max(0, Math.min(1, 1 - limit.usedPercent / 100)), resetAt: limit.resetsAt };
      if (limit.minutes === fiveHours) windows['5h'] = entry;
      if (limit.minutes === week) windows.weekly = entry;
    }
    return Object.keys(windows).length ? [{ id: 'codex', get name() { return settings.getQuotaLabel(); }, windows }] : [];
  }

  function makeSnapshot(current) {
    const currentModel = state.model?.querySelector('[class*="ModelPickerTriggerModelText-"]')?.textContent.trim();
    const modelKey = currentModel?.toLowerCase().replace(/\s+/g, '-');
    const label = modelKey === current.model ? currentModel : current.model;
    return {
      connection: 'codex-rollout',
      contextOverrides: current.contextOverrides,
      speed: {
        model: label,
        cacheHitRate: current.cachePercent == null ? null : current.cachePercent / 100,
        context: { model: label, maxTokens: current.window, usedTokens: current.used, usedFraction: current.fill },
      },
      groups: quotaGroups(current.limits),
    };
  }
  function insertBar(toolbar, bar) {
    const modelGroup = childContaining(toolbar, state?.model);
    if (!toolbar?.isConnected || !modelGroup) return false;
    setAttr(bar, 'data-cascade-id', state.id ?? '');
    if (!bar.hasAttribute('data-prism-codex-context')) bar.hidden = true;
    prepareContextButton(bar);
    if (bar.parentElement !== toolbar || bar.nextElementSibling !== modelGroup) toolbar.insertBefore(bar, modelGroup);
    if (permissionWarning) parkStatisticsCard(bar, true);
    setAttr(state.trailing, 'data-prism-codex-telemetry-row', '');
    return true;
  }

  const contextButton = 'button[data-card="context"]';
  const { prepareContextButton, activeStatistics, closeStatistics, onStatisticsKey, onStatisticsOutside,
    parkStatisticsCard, syncStatisticsPlacement, scheduleStatisticsPlacement, clearStatisticsPlacement, watchStatisticsRender } =
    root.__codexPrismCreateContextCard({
      contextButton, permissionsControl, nativePopoverObserver, getTelemetry: () => telemetry,
      getComposer: () => state.composer,
      getCardBounds: cardBounds,
      hasPermissionWarning: () => permissionWarning, setSuspendedStatistics: button => { suspendedStatistics = button; },
    });
  function syncPermissionWarning() {
    const scope = state.surface.closest('[data-app-shell-main-surface]') || state.surface;
    const visible = [...scope.querySelectorAll(warningLink)].some(link =>
      link.closest('[role="status"]')?.checkVisibility({ visibilityProperty: true }));
    pets.syncWarning(visible);
    if (visible === permissionWarning) return;
    state.composer.toggleAttribute(warningClearance, visible);
    state.shell?.toggleAttribute(warningClearance, visible);
    parkStatisticsCard(telemetry?.getPrimaryBar(), visible);
    if (!visible) {
      const button = suspendedStatistics;
      suspendedStatistics = null;
      if (button?.isConnected && !activeStatistics()) {
        (button.offsetWidth ? button : telemetry?.getPrimaryBar()?.shadowRoot?.querySelector(contextButton))?.click();
      }
    }
    permissionWarning = visible;
    settings.sync();
  }

  function cardBounds() {
    const bounds = state.composer.getBoundingClientRect();
    const right = bounds.right - Math.min(200, bounds.width * .35) - 8;
    if (!pets.stage || right - bounds.left < minimumFullCardWidth) return bounds;
    return { left: bounds.left, right, width: right - bounds.left };
  }

  function syncTelemetryPreferences() {
    if (get('telemetryModule') === 'off') closeStatistics();
    telemetry?.sync({ telemetryModule: get('telemetryModule'), telemetryQuotaMode: get('telemetryQuotaMode'), __fallbackDelayMs: 0 });
  }
  function attachTelemetry() {
    if (state?.view !== 'conversation' || (state.dot && !state.id) || !state.toolbar) return;
    telemetry = telemetryModule.createTelemetryController({
      window,
      document,
      isConversation: () => state?.view === 'conversation',
      getConversationId: () => state?.id,
      readSnapshot: id => id === state?.id ? snapshot : null,
      getAnchors: () => state?.toolbar?.isConnected ? [state.toolbar] : [],
      insertBar,
      getCardBounds: cardBounds,
      ownsContextLayout: card => card.hasAttribute('popover'),
      canPreviewCard: () => false,
      matchPreviewToClick: true,
      bubbleChipClicks: true,
      speedCard: false,
      onContextCardOpen: () => {
        if (!permissionWarning && !motionOff() && get('motionLevel') === 'ultra') pets.rig?.notify?.('vial-opened');
      },
      measureToolbar: () => state?.composer.getBoundingClientRect().width,
    });
    root.__agPrismTelemetry = telemetry;
    unwatchStatistics = watchStatisticsRender(() => snapshot);
    syncTelemetryPreferences();
    pulse = root.__agCsPulseVialBridge.mountPulseVialBridge({
      win: window, doc: document,
    });
  }

  function releaseVisuals() {
    composerObserver.disconnect();
    if (composerFrame) cancelAnimationFrame(composerFrame);
    composerFrame = 0;
    nativePopoverObserver.disconnect();
    clearStatisticsPlacement();
    state?.composer.removeEventListener('pointerover', onNativeComposerControl, true);
    state?.composer.removeEventListener('pointerdown', onNativeComposerControl, true);
    stopButton?.removeAttribute('data-prism-codex-stop');
    stopSquare.remove();
    stopButton = null;
    renderedRunning = false;
    modelLabel = effortTier = '';
    lastMascotActivity = -Infinity;
    pulse?.destroy();
    pulse = null;
    unwatchStatistics?.();
    unwatchStatistics = null;
    telemetry?.destroy();
    if (root.__agPrismTelemetry === telemetry) root.__agPrismTelemetry = telemetryModule;
    telemetry = null;
    // Preserve the inherited colors on cached pages to avoid restyling entire transcripts.
    if (state?.view !== 'conversation' || !state.surface.closest('[data-app-shell-active-page="false"]')) {
      state?.surface.removeAttribute('data-prism-codex-surface');
      state?.auraView?.removeAttribute('data-prism-codex-aura-view');
    }
    state?.greeting?.removeAttribute('data-prism-codex-greeting');
    state?.greeting?.parentElement?.removeAttribute('data-prism-codex-intro');
    state?.hero?.removeAttribute('data-prism-codex-hero');
    state?.composer.removeAttribute('data-prism-codex-composer');
    state?.composer.removeAttribute(warningClearance);
    state?.shell?.removeAttribute(warningClearance);
    permissionWarning = false;
    suspendedStatistics = null;
    state?.composer.removeAttribute('data-ag-cs-prism-box');
    state?.composer.classList.remove('surface-composer-card');
    state?.shell?.removeAttribute('data-prism-codex-composer-shell');
    state?.trailing?.removeAttribute('data-prism-codex-telemetry-row');
    homeStudio.parkPanelSeat();
    homeRecords = '';
  }

  function refresh() {
    if (destroyed) return null;
    const deferred = hostChanges.beginRefresh();
    const id = reconcileHost();
    if (deferred && deferred.id === id) applyUsage(deferred.current);
    return id;
  }

  function reconcileHost() {
    applyTheme();
    settings.sync();
    settings.syncWallpaperWorkspace();
    const next = resolveHost();
    if (next?.model?.getAttribute('aria-expanded') === 'true') {
      const panel = document.querySelector(modelPickerSelector);
      setAttr(panel?.closest('[role="menu"]'), modelMenuAttribute, '');
    }
    syncEffortAnimation(next?.model);
    const changed = next?.composer !== state?.composer || next?.toolbar !== state?.toolbar ||
      next?.surface !== state?.surface || next?.shell !== state?.shell || next?.trailing !== state?.trailing ||
      next?.view !== state?.view || next?.dot !== state?.dot || next?.greeting !== state?.greeting;
    if (!changed) {
      if (state && state.id !== next.id) {
        if (state.id) closeStatistics();
        suspendedStatistics = null;
        state.id = next.id;
        pets.syncRoof();
        const bar = telemetry?.getPrimaryBar();
        if (bar) bar.hidden = true;
        setAttr(bar, 'data-cascade-id', state.id ?? '');
        usage = snapshot = null;
        syncRunning();
        void telemetry?.refresh({ immediate: true });
      }
      if (pets.rig && !pets.stage?.isConnected) {
        pets.release();
        pets.mount();
      }
      if (homeRecords && !homeStudio.hasConnectedPanel()) homeRecords = '';
      if (state?.view === 'conversation' && aura.getInstance()?.host.isConnected === false) aura.sync();
      if (state && state.auraView !== next.auraView) {
        state.auraView?.removeAttribute('data-prism-codex-aura-view');
        state.auraView = next.auraView;
        setAttr(state.auraView, 'data-prism-codex-aura-view', '');
        if (state.view === 'conversation') aura.sync();
      }
      if (state?.view === 'home' && ripple.getMount()?.host.isConnected === false) ripple.sync();
      if (state) syncPermissionWarning();
      return state?.id ?? null;
    }
    if (!next) pets.release();
    const sameThread = next?.view === 'conversation' && next.id && next.id === state?.id;
    releaseVisuals();
    state = next;
    if (!sameThread) usage = snapshot = null;
    setAttr(state?.surface, 'data-prism-codex-surface', state?.view);
    settings.syncWallpaperSurface(state?.surface, state?.composer);
    if (!state?.trailing) syncRunning();
    if (state) {
      setAttr(state.auraView, 'data-prism-codex-aura-view', '');
      setAttr(state.greeting, 'data-prism-codex-greeting', '');
      setAttr(state.greeting?.parentElement, 'data-prism-codex-intro', '');
      setAttr(state.hero, 'data-prism-codex-hero', '');
      // The watcher delivers fresh rollups on its next poll; show the last ones until then.
      if (homeReady && state.greeting) homeStudio.renderHomePanel();
      syncComposerStyle();
      setAttr(state.shell, 'data-prism-codex-composer-shell', '');
      state.composer.addEventListener('pointerover', onNativeComposerControl, true);
      state.composer.addEventListener('pointerdown', onNativeComposerControl, true);
      nativePopoverObserver.observe(state.composer, { subtree: true, attributes: true, attributeFilter: ['aria-expanded'] });
      if (state.trailing) {
        composerObserver.observe(state.trailing, {
          childList: true, characterData: true, subtree: true, attributes: true,
          attributeFilter: ['aria-label', 'data-selected-reasoning-effort'],
        });
        syncRunning();
        syncModelAction();
      }
      // Pending sends keep their toolbar when Codex assigns an ID in place.
      if (usage || !state.id) attachTelemetry();
      pets.mount();
      syncPermissionWarning();
    }
    ripple.sync();
    aura.sync();
    rim.rescanNow();
    finishSwitchHold();
    return state?.id ?? null;
  }

  function status(withLayout = false) {
    const host = telemetry?.getPrimaryBar();
    const shadow = host?.shadowRoot;
    const card = shadow?.getElementById('context-card');
    return {
      mounted: Boolean(state?.composer.isConnected),
      revision: root.__codexPrismRevision ?? null,
      view: state?.view ?? 'home',
      palette,
      ripple: Boolean(ripple.getMount()?.host.isConnected),
      homeStudio: homeStudio.hasConnectedPanel(),
      aura: Boolean(aura.getInstance()?.host.isConnected),
      mascots: Boolean(pets.rig && pets.stage?.isConnected),
      originalBar: Boolean(state?.toolbar?.contains(host)),
      originalCard: Boolean(card && !card.hidden),
      originalVial: Boolean(card?.querySelector('canvas')),
      threadHasUsage: usage !== null,
      percent: usage ? Math.round(usage.fill * 100) : null,
      ...(withLayout ? {
        layout: root.__codexPrismSettings.inspectLayout({ state, threadSelector, telemetry, contextButton, nativeContextIndicator }),
        startupPaint: {
          paletteAt: paint.appliedAt,
          firstPaintAt: performance.getEntriesByName('first-paint', 'paint')[0]?.startTime ?? null,
        },
      } : {}),
    };
  }
  function currentConversation() {
    return destroyed ? null : hostChanges.currentConversation();
  }
  function applyUsage(current) {
    if (!Number.isFinite(current?.used) || !Number.isFinite(current.window) || current.window <= 0) current = null;
    if (JSON.stringify(current) === JSON.stringify(usage)) return true;
    usage = current;
    snapshot = current && makeSnapshot(current);
    // A switched conversation can defer the shadow toolbar until the first snapshot.
    if (snapshot && !telemetry) attachTelemetry();
    if (!snapshot) {
      closeStatistics();
      suspendedStatistics = null;
      const bar = telemetry?.getPrimaryBar();
      if (bar) bar.hidden = true;
    }
    syncRunning();
    void telemetry?.refresh({ immediate: true });
    return true;
  }
  root.__codexPrism = {
    refresh,
    currentConversation,
    status,
    wantsMascots: () => Boolean(state && get('mascot') !== 'off' && (!pets.rig || !root.__agPrismMascotHop)),
    mountMascots: pets.mount,
    homeSessionIds() {
      if (get('homeLayout') !== 'studio' || !state?.greeting?.isConnected) return null;
      const rows = document.querySelectorAll('[data-app-action-sidebar-thread-id^="local:"]');
      const ids = Array.from(rows, row => localThreadId(row.getAttribute('data-app-action-sidebar-thread-id')));
      return [...new Set(ids.filter(Boolean))].slice(0, homeSessionLimit);
    },
    homeRefreshId: homeStudio.getHostRefreshId,
    updateHome(data, refreshId) {
      if (currentConversation() || get('homeLayout') !== 'studio' || !state?.greeting?.isConnected) return false;
      homeStudio.completeHostRefresh(refreshId);
      const serialized = JSON.stringify(data);
      if (homeRecords === serialized) return true;
      homeRecords = serialized;
      homeReady = true;
      try { localStorage.setItem(homeCacheKey, serialized); } catch {}
      homeStudio.updateHostRollups(data.records, { groups: quotaGroups(data.limits) });
      return true;
    },
    update(id, current) {
      if (id !== currentConversation()) return false;
      if (id !== (state?.id ?? null)) {
        hostChanges.deferUsage(id, current);
        return true;
      }
      return applyUsage(current);
    },
    remove() {
      if (destroyed) return;
      destroyed = true;
      hostChanges.disconnect();
      root.removeEventListener('pointermove', rim.onPointerMove, rimPointerOptions);
      document.removeEventListener('focusin', onHostFocus);
      document.removeEventListener('input', pets.onInput);
      document.removeEventListener('keydown', onStatisticsKey, true);
      document.removeEventListener('pointerdown', onStatisticsOutside, true);
      document.removeEventListener('pointerdown', onSwitchPointerDown, true);
      if (switchHoldTimer) clearTimeout(switchHoldTimer);
      document.removeEventListener('click', onStatisticsOutside, true);
      document.removeEventListener('scroll', scheduleStatisticsPlacement, true);
      window.removeEventListener('resize', scheduleStatisticsPlacement);
      reducedMotion.removeEventListener('change', onReducedMotionChange);
      for (const menu of document.querySelectorAll(`[${modelMenuAttribute}]`)) menu.removeAttribute(modelMenuAttribute);
      for (const slider of document.querySelectorAll(effortSliderSelector)) slider.removeAttribute('data-prism-codex-effort');
      releaseVisuals();
      pets.destroy();
      ripple.unmount();
      aura.unmount();
      root.__agPrismRippleWorker?.disposeAll();
      rim.teardown();
      homeStudio.dispose();
      document.getElementById('ag-prism-studio-v101-css')?.remove();
      settings.remove();
      paint.remove();
      delete root.__codexPrismSettings;
      for (const key of ['data-ag-cs-chat-font', 'data-ag-cs-code-font', 'data-ag-cs-ligatures', 'data-prism-codex-stats']) html.removeAttribute(key);
      delete root.__codexPrism;
      delete root.__codexPrismRevision;
    },
  };
  document.addEventListener('focusin', onHostFocus);
  document.addEventListener('input', pets.onInput);
  document.addEventListener('keydown', onStatisticsKey, true);
  document.addEventListener('pointerdown', onStatisticsOutside, true);
  document.addEventListener('pointerdown', onSwitchPointerDown, true);
  document.addEventListener('click', onStatisticsOutside, true);
  document.addEventListener('scroll', scheduleStatisticsPlacement, { capture: true, passive: true });
  window.addEventListener('resize', scheduleStatisticsPlacement, { passive: true });
  reducedMotion.addEventListener('change', onReducedMotionChange);
  root.addEventListener('pointermove', rim.onPointerMove, rimPointerOptions);
  applyPreferences();
  try {
    const cached = JSON.parse(localStorage.getItem(homeCacheKey));
    if (cached) {
      homeStudio.updateHostRollups(cached.records, { groups: quotaGroups(cached.limits) });
      homeReady = true;
    }
  } catch {}
  refresh();
  hostChanges.observe(document.body || html);
})();
