/* SPDX-License-Identifier: GPL-3.0-only */
(() => {
  // @host-compat The page-sidebar marker can identify the entire shell.
  const pageSidebar = '[data-app-shell-page-sidebar]';
  const leftPanel = '[data-app-shell-left-panel-appearance]';
  const sidebarNavigation = '[data-sidebar-navigation-root]';
  const usageTrack = 'path[stroke="var(--color-usage-meter-track)"]';
  const usageLabels = ['Usage', '用量', 'Utilisation'];
  const profileMenu = '.sidebar-item button[aria-haspopup="menu"]';
  globalThis.__codexPrismSidebar = {
    navigation: sidebarNavigation,
    switchTarget: '[data-app-action-sidebar-thread-row], [data-sidebar-destination]',
    findUsage(scope) {
      return scope?.querySelector(usageTrack)?.closest('button[aria-haspopup="menu"]') ??
        [...scope?.querySelectorAll('button[aria-haspopup="menu"][aria-label]') || []]
          .find(control => usageLabels.includes(control.getAttribute('aria-label')));
    },
    findProfileToolbar(navigation) {
      return navigation?.querySelector('.h-toolbar ' + profileMenu)?.closest('.h-toolbar');
    },
    tintWidth(frame, tintSurface) {
      const nav = frame.querySelector(`${sidebarNavigation}, ${leftPanel}`);
      const bounds = frame.getBoundingClientRect();
      const seam = Math.min(tintSurface?.getBoundingClientRect().left, nav?.getBoundingClientRect().right) - bounds.left;
      return nav?.checkVisibility() && seam > 0 && seam < bounds.width ? Math.round(seam) : 0;
    },
    findPanel(scope) {
      const shell = scope?.matches?.(pageSidebar) ? scope : scope?.querySelector(pageSidebar);
      if (!shell) return null;
      return shell.querySelector(leftPanel)
        ?? (shell.matches('[data-app-shell-frame]') ? shell.querySelector(sidebarNavigation) : shell);
    },
  };
  const portalAttribute = 'data-above-composer-conversation-id';
  const selectedAttribute = 'data-app-action-sidebar-thread-selected';
  const threadAttribute = 'data-app-action-sidebar-thread-id';
  // The shell can prefix a local UUID with a device scope.
  const localThreadPattern = /^(?:local:(?:[^:\s]+:)?)?([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;
  const localThreadId = value => localThreadPattern.exec(value)?.[1].toLowerCase() ?? null;
  globalThis.__codexPrismLocalThreadId = localThreadId;
  const identityAttributes = new Set([portalAttribute, selectedAttribute, threadAttribute]);
  let composingEditor = null;
  let until = 0;
  const inputHot = {
    hot() { return composingEditor?.isConnected === true || performance.now() < until; },
    poke(ms = 48) {
      const next = performance.now() + ms;
      if (next > until) until = next;
    },
    whenCool(run) {
      if (!this.hot()) run();
      else requestAnimationFrame(() => this.whenCool(run));
    },
  };
  globalThis.__codexPrismInputHot = inputHot;

  globalThis.__codexPrismObserveHost = ({ getHost, hostAnchors, threadSelector, editorSelector, refresh }) => {
    const sidebarRoots = `${hostAnchors}, ${leftPanel}, ${sidebarNavigation}`;
    const sidebarDockAnchors = `${sidebarRoots}, ${usageTrack}, .h-toolbar`;
    let frame = 0;
    let candidate = null;
    let deferred;
    const editorTarget = target => {
      const element = target?.nodeType === 1 ? target : target?.parentElement;
      return Boolean(element?.closest?.(editorSelector));
    };
    const listeners = new AbortController();
    const capture = { capture: true, signal: listeners.signal };
    document.addEventListener('compositionstart', event => {
      if (editorTarget(event.target)) composingEditor = event.target;
    }, capture);
    function finishComposition(event) {
      if (event.target !== composingEditor) return;
      composingEditor = null;
      inputHot.poke();
    }
    document.addEventListener('compositionend', finishComposition, capture);
    document.addEventListener('focusout', finishComposition, capture);

    const hostChanged = records => records.some(record => {
      if (editorTarget(record.target) && (record.type !== 'attributes' || !identityAttributes.has(record.attributeName))) return false;
      if (record.type === 'attributes') {
        if (record.attributeName === 'aria-selected' || record.attributeName === 'data-tab-id') {
          return getHost()?.composer.closest('[data-app-shell-tab-panel-controller="right"], [data-app-shell-focus-area="right-panel"]') &&
            record.target.closest('[data-app-shell-tab-strip-controller="right"], [data-app-shell-tab-panel-controller="right"]');
        }
        return record.attributeName !== 'data-app-action-sidebar-thread-id' || record.target.matches(threadSelector);
      }
      if (record.target.closest?.('[data-app-navigation-rail]')) return true;
      const insideSidebar = record.target.closest?.(sidebarNavigation);
      return [...record.addedNodes, ...record.removedNodes].some(node => {
        if (node.nodeType !== Node.ELEMENT_NODE) return false;
        const anchors = insideSidebar ? sidebarDockAnchors : sidebarRoots;
        return node.matches(anchors) || node.querySelector(anchors);
      });
    });

    function identifySwitch(records) {
      const host = getHost();
      if (host?.view !== 'conversation' || !host.composer.isConnected) return null;
      const composerRoot = host.composer.closest('[data-codex-composer-root]');
      let marker;
      for (const record of records) {
        if (!identityAttributes.has(record.attributeName)) return null;
        if (record.attributeName !== portalAttribute) continue;
        if ((marker && marker !== record.target) || record.target.closest('[data-codex-composer-root]') !== composerRoot) return null;
        marker = record.target;
      }
      const id = localThreadId(marker?.getAttribute(portalAttribute));
      if (!id) return null;
      const selected = localThreadId(document.querySelector(threadSelector)?.getAttribute(threadAttribute));
      return id === selected ? id : null;
    }

    function observeChanges(records) {
      if ((frame && candidate === null) || !hostChanged(records)) return;
      candidate = identifySwitch(records);
      frame ||= requestAnimationFrame(refresh);
    }
    const observer = new MutationObserver(observeChanges);

    function beginRefresh() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      candidate = null;
      observer.takeRecords();
      const pending = deferred;
      deferred = undefined;
      return pending;
    }

    return {
      schedule() {
        candidate = null;
        frame ||= requestAnimationFrame(refresh);
      },
      observe(target) {
        observer.observe(target, { childList: true, subtree: true, attributeFilter: [
          ...identityAttributes, 'data-thread-find-composer', 'data-thread-composer-backdrop',
          'data-reduced-motion', 'data-app-shell-sidebar-open', 'data-app-shell-active-page', 'aria-selected', 'data-tab-id',
        ] });
      },
      currentConversation() {
        observeChanges(observer.takeRecords());
        if (getHost()?.composer.isConnected === false || (frame && candidate === null)) return refresh();
        return candidate ?? getHost()?.id ?? null;
      },
      deferUsage(id, current) { deferred = { id, current }; },
      beginRefresh,
      disconnect() {
        listeners.abort();
        composingEditor = null;
        until = 0;
        observer.disconnect();
        beginRefresh();
        for (const attr of ['data-prism-codex-surface', 'data-prism-codex-aura-view']) {
          for (const node of document.querySelectorAll(`[${attr}]`)) node.removeAttribute(attr);
        }
      },
    };
  };
})();
