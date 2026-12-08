/* SPDX-License-Identifier: GPL-3.0-only
 * Modified for Prism for Codex by huan646943 on 2026-12-01.
 */
(() => {
  const root = globalThis;
  if (root.__codexPrismSettings) return;
  const updateCommands = [];
  let updateState;
  const updateText = {
    en: {
      title: 'Prism updates', current: 'Current version', latest: 'Latest version', check: 'Check for updates',
      install: 'Download and install', retry: 'Retry installation', automatic: 'Automatic updates', notes: 'Release notes',
      automaticHint: 'Checks for updates automatically and installs them without closing Codex.',
      unavailable: 'Waiting for the local update service.',
      idle: '', checking: 'Checking for updates…', available: 'An update is available.',
      downloading: 'Downloading and verifying the update…', staged: 'Update ready. It installs automatically.',
      'staged-paused': 'Update downloaded. Choose Download and install to install it.',
      offline: 'Could not reach GitHub. Try checking again.', currentResult: 'You’re up to date.',
      'verification-failed': 'The update could not be downloaded or verified. Your current version is still installed.',
      'apply-failed': 'The update could not be installed. Try again or use the GitHub release page.',
    },
    zh: {
      title: 'Prism 更新', current: '当前版本', latest: '最新版本', check: '检查更新',
      install: '下载并安装', retry: '重试安装', automatic: '自动更新', notes: '更新说明',
      automaticHint: '自动检查更新，不退出 Codex 就能安装。',
      unavailable: '等待本机更新服务连接。',
      idle: '', checking: '正在检查更新…', available: '有新版本可用。',
      downloading: '正在下载并验证更新…', staged: '更新已就绪，将自动安装。',
      'staged-paused': '更新已下载。点击「下载并安装」即可安装。',
      offline: '暂时无法连接 GitHub，请重试。', currentResult: '已是最新版本。',
      'verification-failed': '无法下载或验证更新包，当前版本仍可使用。',
      'apply-failed': '更新安装失败，可以重试或前往 GitHub 发布页。',
    },
  };
  function paintUpdateSwitch(button, on) {
    button.setAttribute('aria-checked', String(on));
    button.parentElement.dataset.switchOn = on ? '1' : '0';
  }
  function showUpdate(about) {
    const card = about?.querySelector('[data-prism-codex-update]');
    if (!card) return;
    const strings = updateText[card.dataset.language];
    const { current = root.__codexPrismVersion, latest, notes, phase = 'unavailable', automatic = false, willApply = automatic } = updateState ?? {};
    card.querySelector('[data-update-version]').textContent = [
      current && strings.current + ' ' + current, latest && strings.latest + ' ' + latest,
    ].filter(Boolean).join(' · ');
    const status = card.querySelector('[role="status"]');
    status.textContent = strings[phase === 'current' ? 'currentResult' : phase === 'staged' && !willApply ? 'staged-paused' : phase] ?? '';
    status.hidden = !status.textContent;
    card.querySelector('pre').textContent = notes ?? '';
    card.querySelector('details').hidden = !notes;
    const auto = card.querySelector('[role="switch"]');
    auto.disabled = !updateState;
    paintUpdateSwitch(auto, automatic);
    const busy = phase === 'checking' || phase === 'downloading';
    card.querySelector('[data-update-action="check"]').disabled = !updateState || busy || phase === 'staged';
    const install = card.querySelector('[data-update-action="install"]');
    install.hidden = phase === 'staged' ? willApply : !latest && phase !== 'apply-failed';
    install.disabled = busy;
    install.textContent = phase === 'apply-failed' ? strings.retry : strings.install;
  }
  root.__codexPrismUpdate = {
    takeCommands: () => updateCommands.splice(0),
    show(state) {
      const unchanged = updateState && Object.keys(state).every(key => state[key] === updateState[key])
        && Object.keys(state).length === Object.keys(updateState).length;
      if (unchanged) return;
      updateState = state;
      showUpdate(document.querySelector('#prism-codex-settings [data-ag-cs-about]'));
    },
  };
  function mountUpdate(about, lang) {
    if (!about) return;
    const language = lang.startsWith('zh') ? 'zh' : 'en';
    let card = about.querySelector('[data-prism-codex-update]');
    if (card?.dataset.language === language) { showUpdate(about); return; }
    card?.remove();
    const strings = updateText[language];
    card = document.createElement('section');
    card.dataset.prismCodexUpdate = '';
    card.dataset.language = language;
    card.className = 'ag-cs-about-box';
    const title = document.createElement('strong');
    title.textContent = strings.title;
    const version = document.createElement('p');
    version.dataset.updateVersion = '';
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    const header = document.createElement('div');
    header.className = 'ag-cs-about-repo-row';
    const actions = document.createElement('div');
    actions.className = 'ag-cs-about-repo-info';
    for (const action of ['check', 'install']) {
      const control = document.createElement('button');
      control.type = 'button';
      control.className = 'ag-cs-cfg-btn';
      if (action === 'install') {
        control.classList.add('ag-cs-preset-btn');
        control.dataset.active = '1';
      }
      control.dataset.updateAction = action;
      control.textContent = strings[action];
      control.addEventListener('click', () => {
        if (updateCommands.length < 8 && !updateCommands.includes(action)) updateCommands.push(action);
      });
      actions.append(control);
    }
    header.append(version, actions);
    const automatic = document.createElement('div');
    automatic.className = 'ag-cs-about-repo-row';
    const label = document.createElement('span');
    label.textContent = strings.automatic;
    const track = document.createElement('span');
    track.setAttribute('role', 'group');
    track.dataset.uiKind = 'switch';
    const thumb = document.createElement('span');
    thumb.className = 'ag-cs-switch-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('aria-label', strings.automatic);
    toggle.addEventListener('click', () => {
      if (updateCommands.length >= 8) return;
      const on = toggle.getAttribute('aria-checked') !== 'true';
      updateCommands.push(on ? 'auto-on' : 'auto-off');
      paintUpdateSwitch(toggle, on);
    });
    track.append(thumb, toggle);
    automatic.append(label, track);
    const hint = document.createElement('p');
    hint.className = 'ag-cs-thought-hint';
    hint.id = 'prism-codex-auto-update-hint';
    hint.textContent = strings.automaticHint;
    toggle.setAttribute('aria-describedby', hint.id);
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = strings.notes;
    const notes = document.createElement('pre');
    notes.className = 'ag-cs-license-pre';
    details.append(summary, notes);
    card.append(title, header, status, automatic, hint, details);
    about.append(card);
    showUpdate(about);
  }
  const key = 'prism-for-codex.settings';
  const legacyKey = 'prism-for-codex.palette';
  const appearance = {
    palette: ['obsidian', 'host', 'warm'],
    lightPreset: ['crystal', 'alabaster'],
    darkAuraStyle: ['prism', 'neon'],
    darkAura: ['balanced', 'subtle', 'vivid'],
    accentTone: ['follow', 'cobalt', 'iris', 'amber', 'mono'],
    ambientIntensity: ['100', '0', '35', '70'],
    motionLevel: ['ultra', 'off', 'subtle', 'standard'],
    performanceMode: ['balanced', 'performance', 'quality'],
    sidebarRestyle: [true, false],
    sidebarCompact: [false, true],
    composerRestyle: [true, false],
    smoothCaret: [true, false],
    homeGlow: [true, false],
    homeLayout: ['studio', 'classic', 'off'],
    effortSliderModule: ['auto', 'on', 'off'],
  };
  const supported = new Set([
    ...Object.keys(appearance), 'targetFps', 'homeRipple', 'convRipple', 'sidebarNavFold',
    'language', 'mascot', 'logoInk', 'placeholderStyle', 'scrollBottomMotion', 'typingEffects',
    'telemetryModule', 'telemetryQuotaMode',
    'codeFont', 'codeFontCustom', 'chatFont', 'chatFontCustom', 'codeLigatures',
  ]);
  const includeSetting = name => supported.has(name);
  const visibleSetting = name => name === 'fullWindow' || name === 'winterScene' || (includeSetting(name) && name !== 'telemetryQuotaMode');
  // @host-compat Codex navigation rail, separate from the project and chat list.
  const navigationRail = '[data-app-navigation-rail]';
  const settingsTrigger = '[data-prism-codex-settings-trigger]';
  const usageTrack = 'path[stroke="var(--color-usage-meter-track)"]';
  const usageLabels = ['Usage', '用量', 'Utilisation'];
  const extraNavigation = '[data-app-navigation-rail] :is([data-sidebar-destination="builtin:automations"],[data-sidebar-destination="builtin:customize"],[data-sidebar-destination="builtin:sites"],[data-sidebar-destination="builtin:pull-requests"])';
  const read = name => { try { return localStorage.getItem(name); } catch { return null; } };
  let stored;
  function reload() {
    const legacy = read(legacyKey);
    const initial = {};
    if (legacy === 'warm' || legacy === 'obsidian') initial.palette = legacy;
    if (legacy === 'alabaster' || legacy === 'crystal') initial.lightPreset = legacy;
    try {
      const config = JSON.parse(read(key));
      stored = { ...initial, ...config };
    } catch { stored = initial; }
  }
  reload();
  const getAppearance = name => {
    const choices = appearance[name];
    return choices.includes(stored[name]) ? stored[name] : choices[0];
  };
  const attrs = {
    'data-ag-cs-ambient': 'ambientIntensity',
    'data-ag-cs-dark-aura': 'darkAura',
    'data-ag-cs-dark-aura-style': 'darkAuraStyle',
    'data-ag-cs-accent-tone': 'accentTone',
    'data-prism-codex-caret-tint': 'smoothCaret',
    'data-ag-cs-motion': 'motionLevel',
    'data-ag-cs-perf-mode': 'performanceMode',
    'data-prism-codex-sidebar': 'sidebarRestyle',
    'data-prism-codex-sidebar-compact': 'sidebarCompact',
    'data-prism-codex-composer-style': 'composerRestyle',
    'data-prism-codex-home-glow': 'homeGlow',
    'data-prism-codex-home-layout': 'homeLayout',
    'data-prism-codex-effort-module': 'effortSliderModule',
  };
  const fixedAttrs = ['data-ag-cs-theme', 'data-ag-cs-palette', 'data-ag-cs-light-preset'];
  const applyAppearance = (html, dark) => {
    const lightPreset = getAppearance('lightPreset');
    const choice = getAppearance('palette');
    const palette = dark ? choice === 'warm' ? 'warm' : 'obsidian' : choice === 'warm' ? 'alabaster' : lightPreset;
    const next = {
      'data-prism-codex': palette,
      'data-ag-cs-theme': dark ? 'dark' : 'light',
      'data-ag-cs-palette': choice,
      'data-ag-cs-light-preset': lightPreset,
    };
    for (const [attr, name] of Object.entries(attrs)) next[attr] = String(getAppearance(name));
    const intensity = getAppearance('ambientIntensity') + '%';
    if (html.style.getPropertyValue('--prism-ambient-intensity') !== intensity) {
      html.style.setProperty('--prism-ambient-intensity', intensity);
    }
    for (const [attr, value] of Object.entries(next)) {
      if (html.getAttribute(attr) !== value) html.setAttribute(attr, value);
    }
    return palette;
  };
  const clearAppearance = html => {
    for (const attr of ['data-prism-codex', ...fixedAttrs, ...Object.keys(attrs)]) html?.removeAttribute(attr);
    html?.style.removeProperty('--prism-ambient-intensity');
  };
  function validated(patch) {
    const panel = root.__agPrismSettingsPanel;
    for (const name of Object.keys(patch)) if (!includeSetting(name)) delete patch[name];
    const typingEffects = patch.typingEffects;
    delete patch.typingEffects;
    const result = panel.validateImportedConfigJson(JSON.stringify(patch));
    const settings = result.ok ? result.settings : {};
    if (root.__codexPrismTypingEffects.modes.includes(typingEffects)) settings.typingEffects = typingEffects;
    return settings;
  }
  function create({ onChange, onOpen, isWarning, editorSelector }) {
    const panel = root.__agPrismSettingsPanel;
    const wallpaper = root.__codexPrismWallpaper.create();
    const defaults = { ...panel.getDefaultSettingsPatch(), targetFps: '120', typingEffects: 'rainbow' };
    const i18n = root.__agCsI18nCore;
    let config = { ...defaults, ...validated({ ...stored }) };
    const get = name => config[name];
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let composingEditor = null;
    let windowFocused = document.hasFocus();
    const caretEnabled = () => windowFocused && !composingEditor?.isConnected && get('composerRestyle') && get('smoothCaret') && get('motionLevel') !== 'off' && !reducedMotion.matches && !isWarning();
    const completionAttributes = ['data-cumberbatch', 'data-ghost-text', 'data-inline-completion'];
    const inlineCompletion = completionAttributes.map(attr => '[' + attr + ']').join(',');
    const usesNativeCaret = editor => {
      if (editor.querySelector(inlineCompletion) || editor.getAttribute('aria-activedescendant')) return true;
      const popup = editor.getAttribute('aria-controls');
      return editor.getAttribute('aria-expanded') === 'true' && popup && document.getElementById(popup)?.getAttribute('role') === 'listbox';
    };
    const caret = root.__agPrismSmoothCaret.createSmoothCaretController({
      limitBlockHeight: true, focusedEditorOnly: true, usesNativeCaret, editorSelector, isDestroyed: () => false, isEnabled: caretEnabled,
      setAttrIfChanged: (element, attr, value) => {
        if (element.getAttribute(attr) !== value) element.setAttribute(attr, value);
      },
      runGuardedMut: fn => fn(),
    });
    const typingEffects = root.__codexPrismTypingEffects.create({
      editorSelector, reducedMotion, blocked: editor => isWarning() || usesNativeCaret(editor),
      economical: () => get('performanceMode') === 'performance',
    });
    const listeners = new AbortController();
    const capture = { capture: true, passive: true, signal: listeners.signal };
    let observedEditor, nativeMode;
    const editorObserver = new MutationObserver(() => {
      if (!observedEditor) return;
      const useNative = Boolean(usesNativeCaret(observedEditor));
      if (useNative === nativeMode) return;
      nativeMode = useNative;
      caret.invalidateSelection();
      caret.queue(false, true);
    });
    function observeEditor(editor) {
      if (editor === observedEditor) return;
      editorObserver.disconnect();
      observedEditor = editor;
      if (!editor) return;
      nativeMode = Boolean(usesNativeCaret(editor));
      editorObserver.observe(editor, { childList: true, subtree: true, attributes: true,
        attributeFilter: [...completionAttributes, 'aria-activedescendant', 'aria-controls', 'aria-expanded'],
      });
    }
    function refreshCaret() {
      if (caretEnabled()) {
        observeEditor(document.activeElement?.closest?.(editorSelector));
        caret.queue(false, false, true);
      } else {
        observeEditor(null);
        caret.teardown();
      }
    }
    root.addEventListener('focus', () => {
      windowFocused = true;
      refreshCaret();
    }, { signal: listeners.signal });
    root.addEventListener('blur', () => {
      windowFocused = false;
      refreshCaret();
    }, { signal: listeners.signal });
    document.addEventListener('compositionstart', event => {
      const editor = event.target.closest?.(editorSelector);
      if (editor) {
        composingEditor = editor;
        caret.suspend();
      }
    }, capture);
    document.addEventListener('compositionend', event => {
      if (!composingEditor || event.target.closest?.(editorSelector) !== composingEditor) return;
      composingEditor = null;
      caret.queue(false, false, true);
    }, capture);
    document.addEventListener('focusout', event => {
      const editor = event.target.closest?.(editorSelector);
      if (!editor) return;
      if (composingEditor === editor) composingEditor = null;
      observeEditor(null);
      caret.teardown();
    }, capture);
    document.addEventListener('focusin', event => {
      const editor = event.target.closest?.(editorSelector);
      if (!editor || !caretEnabled()) return;
      observeEditor(editor);
      caret.queue(false, false, true);
    }, capture);
    document.addEventListener('input', event => {
      if (observedEditor?.contains(event.target) && caretEnabled()) caret.queue(true);
    }, capture);
    document.addEventListener('selectionchange', () => {
      if (!observedEditor?.contains(document.activeElement) || !caretEnabled()) return;
      caret.invalidateSelection();
      caret.queue(false);
    }, capture);
    document.addEventListener('scroll', event => {
      if (observedEditor && (event.target.contains?.(observedEditor) || observedEditor.contains(event.target)) && caretEnabled()) {
        caret.queue(false, false, false, true);
      }
    }, capture);
    document.addEventListener('click', event => {
      if (get('scrollBottomMotion') !== 'instant' && !reducedMotion.matches && get('motionLevel') !== 'off') return;
      const button = event.target.closest?.('button[class~="group/scroll-to-bottom"]');
      if (!button || button.disabled || button.getAttribute('aria-hidden') === 'true') return;
      const scroller = button.closest('[data-app-action-timeline-scroll]');
      scroller?.scrollTo({ top: scroller.scrollHeight, behavior: 'instant' });
    }, { capture: true, passive: true, signal: listeners.signal });
    const getLang = () => i18n.normalizeLanguage(get('language') === 'auto' ? navigator.language : get('language'), 'en');
    const quotaLabels = {
      en: 'Codex quota', 'zh-CN': 'Codex 额度', 'zh-TW': 'Codex 額度',
      ja: 'Codex の利用枠', ko: 'Codex 사용 한도', es: 'Cuota de Codex',
      fr: 'Quota Codex', de: 'Codex-Kontingent', tr: 'Codex kotası',
    };
    const aboutLabels = {
      en: 'About', 'zh-CN': '关于', 'zh-TW': '關於',
      ja: '情報', ko: '정보', es: 'Acerca de', fr: 'À propos', de: 'Info', tr: 'Hakkında',
    };
    const wallpaperLabels = {
      en: 'Wallpaper', 'zh-CN': '壁纸', 'zh-TW': '桌布',
      ja: '壁紙', ko: '배경화면', es: 'Fondo de pantalla', fr: 'Fond d’écran', de: 'Hintergrundbild', tr: 'Duvar kâğıdı',
    };
    const caretLabels = {
      'zh-CN': ['主题光标', '输入框聚焦时使用 2 px 光标。输入法和补全沿用 Codex 原生光标。'],
      'zh-TW': ['主題游標', '輸入框取得焦點時使用 2 px 游標。輸入法和補全沿用 Codex 原生游標。'],
      ja: ['テーマカーソル', '通常は 2 px、入力方式や補完では Codex 標準のカーソルを使います。'],
      ko: ['테마 커서', '일반 입력에는 2 px 커서를, 입력기와 자동 완성에는 Codex 기본 커서를 사용합니다.'],
      es: ['Cursor del tema', 'Usa un cursor de 2 px al editar y el de Codex al componer o completar.'],
      fr: ['Curseur du thème', 'Utilise un curseur de 2 px en édition et celui de Codex pour la composition et la complétion.'],
      de: ['Design-Cursor', 'Verwendet 2 px beim Schreiben und den Codex-Cursor bei Eingabemethoden und Ergänzungen.'],
      tr: ['Tema imleci', 'Düzenlemede 2 px, giriş yöntemi ve tamamlamada Codex imleci kullanır.'],
    };
    const uiText = lang => {
      const [setSmoothCaretTitle, setSmoothCaretDesc] = caretLabels[lang] ||
        ['Theme caret', 'Use a 2 px caret in the focused editor. Codex draws its own caret during composition and completions.'];
      return { ...root.__agCsLocales.getUiStrings(lang), subTabAbout: aboutLabels[lang] ?? aboutLabels.en,
        subTabBeta: wallpaperLabels[lang] ?? wallpaperLabels.en, setSmoothCaretTitle, setSmoothCaretDesc,
        ...(lang === 'zh-CN' && { setTelemetryTitle: '底栏缓存与上下文', setTelemetryDesc: '在输入框底栏显示缓存命中率和上下文占用。关闭后恢复 Codex 原生显示。', setEffortSliderTitle: '模型推理滑块样式', setEffortSliderDesc: '美化模型菜单里的原生推理等级滑块，关闭后恢复原生样式。' }),
        ...(lang === 'en' && { setTelemetryTitle: 'Composer Cache & Context', setTelemetryDesc: 'Show the cache hit rate and context usage beside the model picker.', setEffortSliderTitle: 'Reasoning Slider Style', setEffortSliderDesc: 'Style the native reasoning effort slider inside the model menu.' }) };
    };
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('data-prism-codex-settings-trigger', '');
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', 'prism-codex-settings');
    const icon = document.createElement('img');
    icon.setAttribute('data-prism-codex-settings-icon', '');
    icon.setAttribute('aria-hidden', 'true');
    icon.alt = '';
    icon.draggable = false;
    icon.src = root.__codexPrismIconUrl;
    button.append(icon);
    const more = document.createElement('button');
    more.type = 'button';
    more.setAttribute('data-prism-codex-nav-toggle', '');
    more.textContent = '⋯';
    let rail = null;
    let expanded = false;
    function syncNavigation(sidebar) {
      const extra = sidebar?.querySelector(extraNavigation);
      const next = extra?.closest('[data-app-navigation-rail]') ?? null;
      if (rail !== next) {
        rail?.removeAttribute('data-prism-codex-nav-collapsed');
        rail = next;
      }
      if (!get('sidebarRestyle') || get('sidebarNavFold') !== 'on' || !extra) {
        rail?.removeAttribute('data-prism-codex-nav-collapsed');
        if (document.activeElement === more) button.focus({ preventScroll: true });
        more.remove();
        expanded = false;
        return;
      }
      if (more.parentElement !== extra.parentElement) {
        rail.querySelector('[data-prism-codex-nav-toggle]')?.remove();
        extra.before(more);
      }
      rail.toggleAttribute('data-prism-codex-nav-collapsed', !expanded);
      const label = uiText(getLang()).sidebarMoreLabel || 'More';
      if (more.title !== label) {
        more.setAttribute('aria-label', label);
        more.title = label;
      }
      const state = String(expanded);
      if (more.getAttribute('aria-expanded') !== state) more.setAttribute('aria-expanded', state);
    }
    more.addEventListener('click', () => {
      expanded = !expanded;
      syncNavigation(more.closest('[data-app-shell-page-sidebar]'));
    });
    const dialog = document.createElement('dialog');
    dialog.id = 'prism-codex-settings';
    dialog.setAttribute('aria-labelledby', 'prism-codex-settings-title');
    const title = document.createElement('h2');
    title.id = 'prism-codex-settings-title';
    const version = root.__codexPrismVersion || 'dev';
    const versionBadge = document.createElement('span');
    versionBadge.textContent = version === 'dev' ? version : 'v' + version;
    const titleLine = document.createElement('div');
    titleLine.className = 'prism-codex-settings-title-line';
    titleLine.append(title, versionBadge);
    const summary = document.createElement('p');
    const heading = document.createElement('div');
    heading.append(titleLine, summary);
    const close = document.createElement('button');
    close.type = 'button';
    close.autofocus = true;
    close.textContent = '×';
    const header = document.createElement('header');
    header.append(heading, close);
    const mountPoint = document.createElement('div');
    mountPoint.__agPrismIncludeSetting = visibleSetting;
    dialog.append(header, mountPoint);
    const labels = {
      'zh-CN': ['Prism 设置', '关闭'],
      'zh-TW': ['Prism 設定', '關閉'],
      ja: ['Prism 設定', '閉じる'],
      ko: ['Prism 설정', '닫기'],
      es: ['Ajustes de Prism', 'Cerrar'],
      fr: ['Paramètres Prism', 'Fermer'],
      de: ['Prism-Einstellungen', 'Schließen'],
      tr: ['Prism Ayarları', 'Kapat'],
      en: ['Prism Settings', 'Close'],
    };
    const translate = () => labels[getLang()] || labels.en;
    const formatSettingsSummary = (_, ui) => [
      { host: ui.optHost, warm: ui.optWarm, obsidian: ui.optObsidian }[get('palette')],
      get('lightPreset') === 'alabaster' ? ui.optLightAlabaster : ui.optLightCrystal,
      { off: ui.optMotionOff, subtle: ui.optMotionSubtle, standard: ui.optMotionStandard, ultra: ui.optMotionUltra }[get('motionLevel')],
    ].filter(Boolean).join(' · ');
    const localize = () => {
      const [label, closeLabel] = translate();
      if (button.title !== label) {
        title.textContent = label;
        button.title = label;
        button.setAttribute('aria-label', label);
      }
      close.setAttribute('aria-label', closeLabel);
    };
    function applyBatch(patch) {
      reload();
      config = { ...defaults, ...validated({ ...stored }), ...validated({ ...patch }) };
      stored = Object.fromEntries([...supported].map(name => [name, get(name)]));
      try { localStorage.setItem(key, JSON.stringify(stored)); }
      catch {
        if (dialog.open) render();
        return false;
      }
      onChange();
      render();
      return true;
    }
    let movingPill;
    function glide(group, previous, next, before, after) {
      const last = movingPill?.parentElement === group ? movingPill.getBoundingClientRect() : before;
      movingPill?.remove();
      const tier = get('motionLevel');
      const engine = root.__agMotionEngine;
      if (!engine || reducedMotion.matches || !['standard', 'ultra'].includes(tier) || !last?.width || !after?.width) return;
      const groupRect = group.getBoundingClientRect();
      const pill = document.createElement('span');
      pill.className = 'ag-cs-pill-glide';
      pill.setAttribute('aria-hidden', 'true');
      Object.assign(pill.style, {
        left: (after.left - groupRect.left - group.clientLeft) + 'px',
        top: (after.top - groupRect.top - group.clientTop) + 'px',
        width: after.width + 'px', height: after.height + 'px',
      });
      group.append(pill);
      movingPill = pill;
      void engine.glideIndicator(pill, last, after, { durationMs: 220, motionTier: tier }).finished.then(() => {
        pill.remove();
        if (movingPill === pill) movingPill = null;
      });
    }
    function arrangeSettings() {
      if (mountPoint.querySelector('.ag-cs-settings-scroll-body')) return;
      const groups = mountPoint.querySelector('.ag-cs-settings-groups');
      const footer = mountPoint.querySelector('[data-ag-cs-cfg-footer]');
      const tablist = mountPoint.querySelector('[role="tablist"]');
      if (!groups || !footer || !tablist) return;
      const body = document.createElement('div');
      body.className = 'ag-cs-settings-scroll-body';
      body.tabIndex = 0;
      groups.before(body);
      body.append(groups, footer);
      const allTab = tablist.querySelector('[data-ag-cs-subtab="all"]');
      if (allTab) tablist.prepend(allTab);
      const tabs = [...tablist.querySelectorAll('[role="tab"]')];
      function syncTabStops() {
        for (const tab of tabs) tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1;
      }
      syncTabStops();
      tablist.addEventListener('click', event => {
        if (!event.target.closest('[role="tab"]')) return;
        queueMicrotask(() => {
          syncTabStops();
          body.scrollTop = 0;
        });
      }, true);
      tablist.addEventListener('keydown', event => {
        const current = tabs.indexOf(event.target);
        if (current < 0) return;
        const last = tabs.length - 1;
        const next = {
          ArrowLeft: (current + last) % tabs.length,
          ArrowRight: (current + 1) % tabs.length,
          Home: 0,
          End: last,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        tabs[next].click();
        tabs[next].focus();
      });
    }
    function pruneHostSettings() {
      for (const row of mountPoint.querySelectorAll('[data-ag-cs-row]')) {
        if (!visibleSetting(row.dataset.agCsRow)) row.remove();
      }
      for (const [name, group] of [['telemetryModule', 'appearance'], ['effortSliderModule', 'interaction']]) {
        const row = mountPoint.querySelector(`[data-ag-cs-group="modules"] [data-ag-cs-row="${name}"]`);
        if (row) mountPoint.querySelector(`[data-ag-cs-group="${group}"] .ag-cs-settings-card`)?.append(row);
      }
      mountPoint.querySelector('[data-testid="prism-suggester-slot"]')?.remove();
      const wallpaperGroup = mountPoint.querySelector('[data-ag-cs-group="beta"]');
      wallpaperGroup?.querySelector('.ag-cs-settings-subhead')?.remove();
      wallpaperGroup?.querySelector('[data-testid="prism-beta-notice"]')?.remove();
      for (const card of mountPoint.querySelectorAll('.ag-cs-settings-card:empty')) card.remove();
      const about = mountPoint.querySelector('[data-ag-cs-about]');
      for (const child of about?.children ? [...about.children] : []) {
        if (!child.matches('.ag-cs-about-project, .ag-cs-about-license, [data-prism-codex-update]')) child.remove();
      }
      if (about && !about.querySelector('.ag-cs-about-project')) {
        const project = document.createElement('a');
        project.className = 'ag-cs-about-project';
        project.textContent = 'obsidian-prism-for-codex';
        project.href = 'https://github.com/huan646943/obsidian-prism-for-codex';
        project.target = '_blank';
        project.rel = 'noopener noreferrer';
        about.prepend(project);
        const summary = about.querySelector('.ag-cs-about-license summary');
        summary?.append(' · Obsidian Prism / RMvdesi');
      }
      mountUpdate(about, getLang());
      for (const group of mountPoint.querySelectorAll('[data-ag-cs-group]')) {
        if (group.querySelector('[data-ag-cs-row], [data-testid="prism-wallpaper-slot"], [data-ag-cs-about]')) continue;
        const tab = mountPoint.querySelector(`[data-ag-cs-subtab="${group.dataset.agCsGroup}"]`);
        if (tab?.getAttribute('aria-selected') === 'true') mountPoint.querySelector('[data-ag-cs-subtab="appearance"]').click();
        tab?.remove();
        group.remove();
      }
    }
    function render() {
      localize();
      if (!dialog.open) return;
      const lang = getLang();
      const status = formatSettingsSummary(lang, uiText(lang));
      if (summary.textContent !== status) summary.textContent = status;
      const focused = document.activeElement;
      const before = focused?.dataset?.agCsKey === 'language' ? focused.dataset.agCsVal : null;
      panel.mountOrSyncSettingsSection({
        mountPoint, includeSetting: visibleSetting, lazyFold: false, version,
        getLang, uiText, i18nCore: i18n, isZh: lang => lang.startsWith('zh'),
        getConfig: () => config,
        resolveSettingRowActiveValue: (name, lang) => name === 'language' ? lang : get(name),
        isSettingButtonMatch: (_key, json, value) => JSON.stringify(value) === json,
        formatSettingsSummary,
        getThoughtTranslateMode: () => 'off',
        saveSetting: (name, value) => applyBatch({ [name]: value }),
        saveSettingsBatch: applyBatch,
        handledGroupClicks: new WeakSet(),
        runSettingsGroupGlide: glide,
        runGuardedMut: fn => fn(),
      });
      pruneHostSettings();
      wallpaper.mountOptions(mountPoint, lang);
      typingEffects.mountSetting(mountPoint, lang, get('typingEffects'), value => applyBatch({ typingEffects: value }));
      arrangeSettings();
      if (before && !focused.isConnected) {
        [...mountPoint.querySelectorAll('[data-ag-cs-key="language"]')]
          .find(option => option.dataset.agCsVal === before)?.focus();
      }
    }
    function syncSettingsEntry(sidebar) {
      if (!sidebar) return;
      const candidate = sidebar.querySelector(navigationRail);
      const rail = candidate?.checkVisibility({ visibilityProperty: true }) ? candidate : null;
      // A localized title and a native usage-ring track both exist on the app rail.
      const quota = rail?.querySelector(usageTrack)?.closest('button[aria-haspopup="menu"]') ??
        [...rail?.querySelectorAll('button[aria-haspopup="menu"][aria-label]') || []]
          .find(control => usageLabels.includes(control.getAttribute('aria-label')));
      const parent = quota?.parentElement || rail || sidebar;
      const focused = document.activeElement === button;
      if (button.parentElement !== parent || (quota && button.nextElementSibling !== quota)) {
        for (const clone of sidebar.querySelectorAll(settingsTrigger)) if (clone !== button) clone.remove();
        parent.insertBefore(button, quota || null);
        if (focused && !button.disabled) button.focus({ preventScroll: true });
      }
      button.toggleAttribute('data-prism-codex-settings-docked', Boolean(rail));
    }
    const sidebarRunning = root.__codexPrismCreateSidebarRunning(wallpaper.setBackgroundTask);
    function sync() {
      const sidebar = document.querySelector('[data-app-shell-page-sidebar]');
      sidebarRunning.sync(sidebar);
      syncSettingsEntry(sidebar);
      if (sidebar && !dialog.isConnected) document.body?.append(dialog);
      syncNavigation(sidebar);
      const warning = isWarning();
      if (warning !== button.disabled) {
        button.disabled = warning;
        refreshCaret();
      }
      if (warning && dialog.open) dialog.close();
    }
    button.addEventListener('click', () => {
      if (dialog.open || isWarning()) return;
      onOpen();
      if (!dialog.isConnected) document.body.append(dialog);
      dialog.showModal();
      render();
    });
    close.addEventListener('click', () => dialog.close());
    mountPoint.addEventListener('click', event => {
      if (!event.target.closest('[data-ag-cs-cfg-action="reset"]')) return;
      queueMicrotask(() => {
        void wallpaper.reset();
        const { targetFps, typingEffects } = defaults;
        if (get('targetFps') !== targetFps || get('typingEffects') !== typingEffects) {
          applyBatch({ targetFps, typingEffects });
        }
      });
    }, true);
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      movingPill?.remove();
      movingPill = null;
      mountPoint.querySelector('#ag-cs-settings-sec')?.__agMascotStageApi?.close?.();
      if (!button.disabled) button.focus({ preventScroll: true });
    });
    const storage = event => {
      if (![key, legacyKey, null].includes(event.key)) return;
      reload();
      config = { ...defaults, ...validated({ ...stored }) };
      onChange();
      render();
    };
    root.addEventListener('storage', storage);
    const settingsThemeObserver = new MutationObserver(() => {
      if (dialog.open) render();
    });
    settingsThemeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ag-cs-theme'] });
    localize();
    return {
      get, getLang, sync, render,
      getQuotaLabel: () => quotaLabels[getLang()] ?? quotaLabels.en,
      syncWallpaperSurface: wallpaper.setSurface,
      syncWallpaperWorkspace: wallpaper.syncWorkspace,
      syncWallpaperAnswering: wallpaper.setAnswering,
      applyPresentation() {
        syncNavigation(button.closest('[data-app-shell-page-sidebar]'));
        refreshCaret();
        typingEffects.setMode(get('motionLevel') === 'off' ? 'off' : get('typingEffects'));
        const html = document.documentElement;
        html.dataset.prismCodexLogoInk = get('logoInk');
        if (get('placeholderStyle') === 'studio' && get('composerRestyle')) {
          html.style.setProperty('--prism-studio-placeholder', JSON.stringify(uiText(getLang()).studioPlaceholder));
        } else html.style.removeProperty('--prism-studio-placeholder');
        const fonts = root.__agPrismFontCustomizer;
        const style = document.getElementById('prism-codex-custom-fonts') || document.createElement('style');
        const css = fonts.buildCustomFontsCss(config)
          .replaceAll('html[data-ag-cs-style]', 'html[data-prism-codex]')
          .replaceAll('[data-testid="planner-response-text"]', '[data-turn-response]')
          .replaceAll('[data-testid="user-message"]', '[data-user-message-bubble]')
          .replaceAll('[data-testid="agent-input-box"]', '[data-composer-body]');
        if (!css) { style.remove(); return; }
        style.id = 'prism-codex-custom-fonts';
        if (style.textContent !== css) style.textContent = css;
        if (!style.isConnected) document.head.append(style);
      },
      remove() {
        mountPoint.querySelector('[data-testid="prism-wallpaper-slot"]')?.__agPrismWpUiHandle?.destroy();
        wallpaper.destroy();
        root.removeEventListener('storage', storage);
        settingsThemeObserver.disconnect();
        sidebarRunning.sync(null);
        listeners.abort();
        typingEffects.destroy();
        observeEditor(null);
        caret.teardown();
        delete document.documentElement.dataset.prismCodexLogoInk;
        document.documentElement.style.removeProperty('--prism-studio-placeholder');
        mountPoint.querySelector('#ag-cs-settings-sec')?.__agMascotStageApi?.dispose?.();
        dialog.remove();
        button.remove();
        more.remove();
        rail?.removeAttribute('data-prism-codex-nav-collapsed');
        for (const id of ['ag-prism-settings-v101-css', 'ag-prism-settings-ext-beta4-css', 'prism-codex-custom-fonts']) document.getElementById(id)?.remove();
      },
    };
  }
  function inspectLayout({ state, threadSelector, telemetry, contextButton, nativeContextIndicator }) {
    const surface = state?.surface.getBoundingClientRect();
    if (!surface) return null;
    const footerPaint = [];
    for (const element of document.querySelectorAll('div, section, footer, main, form')) {
      const rect = element.getBoundingClientRect();
      if (rect.width < surface.width / 2 || !rect.height || rect.bottom < surface.bottom - 90 ||
          rect.top > surface.bottom || rect.right <= surface.left || rect.left >= surface.right) continue;
      for (const pseudo of [null, '::before', '::after']) {
        const css = getComputedStyle(element, pseudo);
        if (css.visibility !== 'visible' || css.display === 'none' || css.opacity === '0' ||
            (pseudo && css.content === 'none') ||
            (css.backgroundColor === 'rgba(0, 0, 0, 0)' && css.backgroundImage === 'none')) continue;
        footerPaint.push({
          className: element.className.slice(0, 260), pseudo,
          top: Math.round(rect.top), bottom: Math.round(rect.bottom),
          background: css.backgroundColor, image: css.backgroundImage,
          position: css.position, inset: css.inset, height: css.height, z: css.zIndex,
        });
      }
      if (footerPaint.length >= 24) break;
    }
    const selected = document.querySelector(threadSelector);
    const shadow = telemetry?.getPrimaryBar()?.shadowRoot;
    const context = shadow?.querySelector(contextButton);
    const ring = shadow?.getElementById('context-ring');
    const pets = state.composer.querySelector('[data-prism-codex-pets]');
    const lift = pets?.style.getPropertyValue('--prism-codex-pet-roof-offset');
    return {
      footerPaint,
      surfaceBottom: Math.round(surface.bottom),
      viewportBottom: innerHeight,
      mascotLift: Number.parseFloat(lift) || 0,
      sidebarIndicator: selected ? getComputedStyle(selected, '::after').content : null,
      contextControl: context ? {
        width: Math.round(context.getBoundingClientRect().width),
        ring: Boolean(ring?.getClientRects().length),
        nativeVisible: [...(state.trailing?.querySelectorAll(nativeContextIndicator) || [])].some(node => node.getClientRects().length > 0),
        expanded: context.getAttribute('aria-expanded') === 'true',
      } : null,
      effort: state.model?.getAttribute('data-selected-reasoning-effort') ?? null,
      chipHits: [...(shadow?.querySelectorAll('button[data-card]') || [])].map(chip => {
        const rect = chip.getBoundingClientRect();
        const hit = chip.getRootNode().elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return [chip.dataset.card, rect.width > 0 && chip.contains(hit)];
      }),
    };
  }
  root.__codexPrismSettings = { applyAppearance, clearAppearance, create, inspectLayout };
})();
