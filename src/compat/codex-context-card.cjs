// SPDX-License-Identifier: GPL-3.0-only
(() => {
  globalThis.__codexPrismCreateContextCard = ({
    contextButton, permissionsControl, nativePopoverObserver,
    getTelemetry, getComposer, getCardBounds, hasPermissionWarning, setSuspendedStatistics,
  }) => {
    const statisticsButton = 'button[data-card]';
    let placementFrame = 0;
    const cardResizeObserver = new ResizeObserver(scheduleStatisticsPlacement);
    const contextSkin = `
      :host([hidden]) { display: none !important; }
      #context-card[popover] {
        /* A discrete display transition can keep drawing the card after it leaves the top layer. */
        transition: none !important;
        animation: none !important;
      }
      #context-card[popover]:not(:popover-open) {
        display: none !important;
      }
      #context-card:popover-open {
        position: fixed; inset: auto; left: var(--prism-card-left); bottom: var(--prism-card-bottom);
        margin: 0; width: var(--prism-card-width); box-sizing: border-box; overflow: visible;
        transform: none !important;
      }
      :host-context(html:is([data-prism-codex="crystal"], [data-prism-codex="alabaster"])) #context-card:popover-open {
        background: var(--prism-menu-sheen) var(--prism-menu-bg) !important;
        box-shadow: var(--prism-menu-shadow) !important;
      }
      :host-context(html:is([data-prism-codex="crystal"], [data-prism-codex="alabaster"])) #context-card .pv-well {
        background: transparent !important; border-color: transparent !important; box-shadow: none !important;
      }
      :host([data-prism-codex-context]) .bar > :is([data-card="five"], [data-card="week"], [data-card="speed"]) {
        display: none !important;
      }
      :host([data-prism-codex-context]) .bar > button[data-card="cache"] {
        flex: none !important; max-width: none !important; opacity: 1 !important; transform: none !important;
        padding: 0 4px !important; gap: 4px !important; margin-inline-start: 0 !important; pointer-events: auto !important;
      }
      :host([data-prism-codex-context]) .bar > button[data-card="cache"]::before { content: none !important; }
      :host([data-prism-codex-context]) .bar > button[data-card="context"] {
        display: inline-flex !important; justify-content: center !important; gap: 4px !important;
        width: 47px !important; min-width: 47px !important; max-width: 47px !important;
        box-sizing: border-box; border-radius: 6px !important; padding: 0 3px !important;
        margin-inline-start: 0 !important;
      }
      :host([data-prism-codex-context]) .bar > button[data-card="context"] >
        :is(.chip-minibar, .pv-cb, .context-label) { display: none !important; }
      :host([data-prism-codex-context]) .bar > button[data-card="context"] > #context-ring {
        display: inline-block !important; transform: none !important;
        mask-image: radial-gradient(circle closest-side, transparent calc(100% - 2.25px), #000 calc(100% - 1.75px));
      }
      :host([data-prism-codex-context]) .bar > button[data-card="context"] > #context-ring::after {
        content: none;
      }
      :host([data-prism-codex-context]) .bar > button[data-card="context"] > #context-percent {
        min-width: 4ch; max-width: none !important; flex: none !important;
        opacity: 1 !important; transform: none !important; text-align: start;
      }
      :host([data-prism-codex-context]) .bar > button:is([data-card="cache"], [data-card="context"]):focus-visible {
        outline: 1px solid var(--prism-accent, #3186ff); outline-offset: 2px;
      }
    `;

    function prepareContextButton(bar) {
      const shadow = bar.shadowRoot;
      const button = shadow?.querySelector(contextButton);
      if (!button || bar.hasAttribute('data-prism-codex-context')) return;
      const card = shadow.getElementById('context-card');
      if (typeof card.showPopover === 'function' && typeof card.hidePopover === 'function') {
        card.setAttribute('popover', 'manual');
      }
      nativePopoverObserver.observe(card, { attributes: true, attributeFilter: ['hidden', 'inert'] });
      const ring = button.querySelector('#context-ring');
      ring.setAttribute('aria-hidden', 'true');
      ring.style.setProperty('--used-angle', '0deg');
      const label = button.querySelector('.context-label');
      label.id = 'prism-codex-context-label';
      label.textContent = shadow.querySelector('[data-fb-i18n="ctxHeading"]').textContent;
      label.setAttribute('data-fb-i18n', 'ctxHeading');
      button.setAttribute('aria-labelledby', label.id + ' context-percent');
      for (const trigger of shadow.querySelectorAll(statisticsButton)) {
        trigger.setAttribute('aria-controls', 'context-card');
      }
      shadow.getElementById('context-percent').textContent = '\u2014';
      const style = document.createElement('style');
      style.textContent = contextSkin;
      shadow.append(style);
      bar.setAttribute('data-prism-codex-context', '');
      shadow.addEventListener('click', event => {
        const trigger = event.target.closest?.(statisticsButton);
        const previous = shadow.querySelector(statisticsButton + '[aria-expanded="true"]');
        if (!trigger || !previous || trigger === previous || card.hidden) return;
        event.stopImmediatePropagation();
        previous.setAttribute('aria-expanded', 'false');
        trigger.setAttribute('aria-expanded', 'true');
      }, true);
      for (const type of ['keydown', 'keyup']) {
        shadow.addEventListener(type, event => {
          const trigger = event.target.closest?.(statisticsButton);
          if (!trigger || (event.key !== 'Enter' && event.key !== ' ')) return;
          event.preventDefault();
          event.stopPropagation();
          if ((event.key === 'Enter' && type === 'keydown' && !event.repeat) ||
              (event.key === ' ' && type === 'keyup')) trigger.click();
        });
      }
    }

    const contextLabels = {
      en: ['Configured window', 'Configured auto-compaction', 'Model default'],
      'zh-CN': ['配置窗口', '配置的自动压缩阈值', '跟随模型默认'],
      'zh-TW': ['設定視窗', '設定的自動壓縮門檻', '依模型預設'],
      ja: ['設定ウィンドウ', '設定した自動圧縮しきい値', 'モデルの既定値'],
      ko: ['설정된 창', '설정된 자동 압축 임계값', '모델 기본값'],
      es: ['Ventana configurada', 'Umbral de compactación configurado', 'Predeterminado del modelo'],
      fr: ['Fenêtre configurée', 'Seuil de compactage configuré', 'Valeur par défaut du modèle'],
      de: ['Konfiguriertes Fenster', 'Konfigurierte Komprimierungsschwelle', 'Modellstandard'],
      tr: ['Yapılandırılan pencere', 'Yapılandırılan sıkıştırma eşiği', 'Model varsayılanı'],
    };

    function renderConfigurationNote(host, overrides) {
      const note = host.shadowRoot?.getElementById('context-note');
      if (!note || !overrides) return;
      const language = document.documentElement.getAttribute('data-ag-cs-lang');
      const labels = contextLabels[language] ?? contextLabels[navigator.language] ?? contextLabels.en;
      const format = new Intl.NumberFormat(contextLabels[language] ? language : navigator.language);
      const fields = [];
      if (Number.isFinite(overrides.model_context_window)) {
        fields.push(labels[0] + ' ' + format.format(overrides.model_context_window));
      }
      const limit = overrides.model_auto_compact_token_limit;
      fields.push(labels[1] + ' ' + (Number.isFinite(limit) ? format.format(limit) : labels[2]));
      note.textContent = fields.join(' · ');
      note.hidden = false;
    }

    function watchStatisticsRender(getSnapshot) {
      const previous = window.__agPulseExternalBridge;
      function onRender(event) {
        if (event?.event === 'render' && event.data && event.data === getSnapshot()) {
          event.host.hidden = false;
          renderConfigurationNote(event.host, event.data.contextOverrides);
        }
        previous?.(event);
      }
      window.__agPulseExternalBridge = onRender;
      return () => {
        if (window.__agPulseExternalBridge !== onRender) return;
        if (previous) window.__agPulseExternalBridge = previous;
        else delete window.__agPulseExternalBridge;
      };
    }

    function activeStatistics() {
      const bar = getTelemetry()?.getPrimaryBar();
      const button = bar?.shadowRoot?.querySelector(statisticsButton + '[aria-expanded="true"]');
      return button ? { bar, button } : null;
    }

    function syncStatisticsPlacement() {
      const bar = getTelemetry()?.getPrimaryBar();
      const card = bar?.shadowRoot?.getElementById('context-card');
      if (!card?.hasAttribute('popover')) return;
      const open = card.matches(':popover-open');
      if (card.hidden || card.inert) {
        if (open) {
          clearStatisticsPlacement();
          card.hidePopover();
        }
        return;
      }
      const bounds = getCardBounds();
      const anchor = bar.getBoundingClientRect();
      const left = Math.max(8, bounds.left + 8);
      const right = Math.min(innerWidth - 8, bounds.right - 8);
      const width = Math.min(304, Math.max(0, right - left));
      card.style.setProperty('--prism-card-left', `${Math.max(left, Math.min(right - width, anchor.right - width))}px`);
      card.style.setProperty('--prism-card-bottom', `${innerHeight - anchor.top + 10}px`);
      card.style.setProperty('--prism-card-width', `${width}px`);
      if (!open) {
        card.showPopover();
        cardResizeObserver.observe(getComposer());
        cardResizeObserver.observe(bar);
      }
    }

    function scheduleStatisticsPlacement() {
      if (placementFrame) return;
      const card = getTelemetry()?.getPrimaryBar()?.shadowRoot?.getElementById('context-card');
      if (!card?.hasAttribute('popover') || !card.matches(':popover-open')) return;
      placementFrame = requestAnimationFrame(() => {
        placementFrame = 0;
        syncStatisticsPlacement();
      });
    }

    function clearStatisticsPlacement() {
      cardResizeObserver.disconnect();
      if (placementFrame) cancelAnimationFrame(placementFrame);
      placementFrame = 0;
    }
    function closeStatistics() {
      const active = activeStatistics();
      if (!active) return;
      const { bar, button } = active;
      getTelemetry().dismissCards();
      if (document.activeElement === bar) {
        const trigger = !button.hidden && button.offsetWidth ? button : bar.shadowRoot.querySelector(contextButton);
        trigger?.focus({ preventScroll: true });
      }
    }

    function onStatisticsKey(event) {
      if (hasPermissionWarning() || event.key !== 'Escape') return;
      const active = activeStatistics();
      if (!active) return;
      if (event.composedPath().includes(active.bar)) {
        event.preventDefault();
        event.stopPropagation();
      }
      closeStatistics();
    }
    function onStatisticsOutside(event) {
      if (event.type === 'click' && event.detail !== 0) return;
      const active = activeStatistics();
      const path = event.composedPath();
      if (!active || path.includes(active.bar)) return;
      const selectingPermissions = path.some(node => node.matches?.(permissionsControl));
      setSuspendedStatistics(hasPermissionWarning() || selectingPermissions ? active.button : null);
      getTelemetry().dismissCards();
    }

    function parkStatisticsCard(bar, parked) {
      const card = bar?.shadowRoot?.getElementById('context-card');
      if (!card) return;
      card.inert = parked;
      if (parked) card.style.setProperty('visibility', 'hidden', 'important');
      else card.style.removeProperty('visibility');
    }
    return { prepareContextButton, activeStatistics, closeStatistics, onStatisticsKey, onStatisticsOutside,
      parkStatisticsCard, syncStatisticsPlacement, scheduleStatisticsPlacement, clearStatisticsPlacement, watchStatisticsRender };
  };
})();
