/* SPDX-License-Identifier: GPL-3.0-only */
(() => {
  const portalAttribute = 'data-above-composer-conversation-id';
  const selectedAttribute = 'data-app-action-sidebar-thread-selected';
  const threadAttribute = 'data-app-action-sidebar-thread-id';
  // The shell can prefix a local UUID with a device scope.
  const localThreadPattern = /^(?:local:(?:[^:\s]+:)?)?([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;
  const localThreadId = value => localThreadPattern.exec(value)?.[1].toLowerCase() ?? null;
  globalThis.__codexPrismLocalThreadId = localThreadId;
  const identityAttributes = new Set([portalAttribute, selectedAttribute, threadAttribute]);

  globalThis.__codexPrismObserveHost = ({ getHost, hostAnchors, threadSelector, refresh }) => {
    let frame = 0;
    let candidate = null;
    let deferred;

    const hostChanged = records => records.some(record => {
      if (record.type === 'attributes') {
        if (record.attributeName === 'aria-selected' || record.attributeName === 'data-tab-id') {
          return getHost()?.composer.closest('[data-app-shell-tab-panel-controller="right"], [data-app-shell-focus-area="right-panel"]') &&
            record.target.closest('[data-app-shell-tab-strip-controller="right"], [data-app-shell-tab-panel-controller="right"]');
        }
        return record.attributeName !== 'data-app-action-sidebar-thread-id' || record.target.matches(threadSelector);
      }
      return record.target.closest?.('[data-app-navigation-rail]') ||
        [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === Node.ELEMENT_NODE &&
          (node.matches(hostAnchors) || node.querySelector(hostAnchors)));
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
          'data-reduced-motion', 'data-app-shell-sidebar-open', 'aria-selected', 'data-tab-id',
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
        observer.disconnect();
        beginRefresh();
      },
    };
  };
})();
