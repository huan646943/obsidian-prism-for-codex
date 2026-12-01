/* SPDX-License-Identifier: GPL-3.0-only
 * Added for Prism for Codex on 2026-12-01.
 */
(() => {
  const portalSelector = '[data-above-composer-portal]';
  const rootSelector = '[data-codex-composer-root]';
  const railSelector = '[data-composer-rail-item]:not([data-composer-rail-placement="below"])';
  const hostSelector = `${portalSelector}, [data-above-composer-attached-portal], ${railSelector}`;
  const portalId = 'data-above-composer-conversation-id';
  const offsetProperty = '--prism-codex-pet-roof-offset';

  globalThis.__codexPrismObserveMascotRoof = (stage, getConversationId) => {
    const composer = stage.parentElement;
    const scope = composer?.closest(rootSelector);
    if (!scope) return;

    let observed = new Set();
    let offset = '';
    let frame = 0;
    const resize = new ResizeObserver(sync);
    const mutations = new MutationObserver(records => {
      if (frame || !records.some(record => record.target.matches?.(hostSelector) ||
        [...observed].some(node => node.contains(record.target) || (record.type === 'attributes' && record.target.contains(node))) ||
        [...record.addedNodes, ...record.removedNodes].some(node =>
          node.matches?.(hostSelector) || node.querySelector?.(hostSelector)))) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        sync();
      });
    });

    function sync() {
      const roofNodes = selector => [...scope.querySelectorAll(selector)].filter(node => node.closest(rootSelector) === scope);
      const portals = roofNodes(portalSelector);
      const conversationId = getConversationId();
      const portal = (conversationId && portals.find(candidate => candidate.getAttribute(portalId)?.replace(/^local:/, '').toLowerCase() === conversationId))
        || portals.find(candidate => !candidate.hasAttribute(portalId));
      // Native queues can render as rail items in the attached portal while the identity portal stays empty.
      const roofs = new Set(roofNodes(railSelector));
      if (portal) roofs.add(portal);
      for (const node of observed) if (!roofs.has(node)) resize.unobserve(node);
      for (const node of roofs) if (!observed.has(node)) resize.observe(node);
      observed = roofs;
      const box = composer.getBoundingClientRect();
      let top = box.top;
      for (const node of roofs) {
        if (!node.checkVisibility({ visibilityProperty: true }) || node.closest('[hidden], [inert], [aria-hidden="true"]')) continue;
        const rect = node.getBoundingClientRect();
        if (rect.height > 0 && rect.right > box.left && rect.left < box.right) top = Math.min(top, rect.top);
      }
      const distance = box.top - top;
      const next = distance > 0 ? `${Math.ceil(distance)}px` : '';
      if (next === offset) return;
      offset = next;
      if (offset) stage.style.setProperty(offsetProperty, offset);
      else stage.style.removeProperty(offsetProperty);
    }

    resize.observe(composer);
    mutations.observe(scope, { subtree: true, childList: true, attributes: true,
      attributeFilter: ['hidden', 'aria-hidden', 'inert', portalId, 'data-composer-rail-placement'] });
    sync();
    function dispose() {
      resize.disconnect();
      mutations.disconnect();
      if (frame) cancelAnimationFrame(frame);
      stage.style.removeProperty(offsetProperty);
    }
    return { sync, dispose };
  };
})();
