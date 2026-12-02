/* SPDX-License-Identifier: GPL-3.0-only */
(() => {
  const selectedAttribute = 'data-app-action-sidebar-thread-selected';
  const runningAttribute = 'data-prism-codex-selected-running';
  const workingIndicator = '[role="status"] [data-loading-indicator]';

  globalThis.__codexPrismCreateSidebarRunning = () => {
    let sidebar = null;
    let selectedRow;

    function syncSelectedRow() {
      const next = sidebar?.querySelector(`[${selectedAttribute}="true"]`);
      if (selectedRow !== next) selectedRow?.removeAttribute(runningAttribute);
      selectedRow = next;
      next?.toggleAttribute(runningAttribute, Boolean(next.querySelector(workingIndicator)));
    }

    const observer = new MutationObserver(records => {
      if (!selectedRow?.isConnected || records.some(record =>
        record.attributeName === selectedAttribute || selectedRow.contains(record.target))) syncSelectedRow();
    });

    return {
      sync(next) {
        if (sidebar === next) return;
        observer.disconnect();
        sidebar = next;
        syncSelectedRow();
        if (sidebar) observer.observe(sidebar, {
          subtree: true, childList: true, attributeFilter: [selectedAttribute, 'role', 'data-loading-indicator'],
        });
      },
    };
  };
})();
