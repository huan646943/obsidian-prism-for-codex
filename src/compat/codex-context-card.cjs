// SPDX-License-Identifier: GPL-3.0-only
(() => {
  globalThis.__codexPrismCreateContextCard = ({
    contextButton, permissionsControl, nativePopoverObserver,
    getTelemetry, getCardBounds, hasPermissionWarning, setSuspendedStatistics,
  }) => {
    const statisticsButton = 'button[data-card]';
    const contextSkin = `
      #context-card:popover-open {
        position: fixed; inset: auto; left: var(--prism-card-left); bottom: var(--prism-card-bottom);
        margin: 0; width: var(--prism-card-width); overflow: visible;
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
      nativePopoverObserver.observe(shadow.getElementById('context-card'), { attributes: true, attributeFilter: ['hidden', 'inert'] });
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
        if (!trigger || !previous || trigger === previous || shadow.getElementById('context-card').hidden) return;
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

    function activeStatistics() {
      const bar = getTelemetry()?.getPrimaryBar();
      const button = bar?.shadowRoot?.querySelector(statisticsButton + '[aria-expanded="true"]');
      return button ? { bar, button } : null;
    }

    function syncStatisticsPlacement() {
      const bar = getTelemetry()?.getPrimaryBar();
      const card = bar?.shadowRoot?.getElementById('context-card');
      if (!card?.showPopover) return;
      const open = card.matches(':popover-open');
      if (card.hidden || card.inert) {
        if (open) card.hidePopover();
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
        card.setAttribute('popover', 'manual');
        card.showPopover();
      }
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
      parkStatisticsCard, syncStatisticsPlacement };
  };
})();
