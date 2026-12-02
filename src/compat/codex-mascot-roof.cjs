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

  function observeMascotRoof(stage, getConversationId, onHeightChange) {
    const composer = stage.parentElement;
    const scope = composer?.closest(rootSelector);
    if (!scope) return;

    let observed = new Set();
    let offset;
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
      const next = Math.max(0, Math.ceil(distance));
      if (next === offset) return;
      const previous = offset;
      offset = next;
      if (offset) stage.style.setProperty(offsetProperty, `${offset}px`);
      else stage.style.removeProperty(offsetProperty);
      if (previous !== undefined && (Boolean(previous) !== Boolean(next) || Math.abs(next - previous) >= 12)) {
        onHeightChange?.(next - previous);
      }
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
  }

  globalThis.__codexPrismCreateMascots = ({ get, getHost, getModel, isStreaming, getYield, motionReduced }) => {
    const anchorAttribute = 'data-prism-codex-mascot-anchor';
    let stage;
    let rig;
    let roof;
    const hop = () => globalThis.__agPrismMascotHop;
    const motionOptions = () => ({ stageEl: stage, motionLevel: get('motionLevel'), reducedMotion: motionReduced() });
    const modelState = () => {
      const { label, tier } = getModel();
      return { camp: /\bgpt\b/i.test(label) ? 'gpt' : 'gemini', streamTier: tier === 'high' || tier === 'xhigh' ? 3 : 2 };
    };

    function release() {
      if (!stage) return;
      hop()?.cancelForStage(stage);
      roof?.dispose();
      rig?.dispose();
      stage.parentElement?.removeAttribute(anchorAttribute);
      stage.remove();
      roof = rig = stage = null;
    }

    function anchor(composer) {
      roof?.dispose();
      stage.parentElement?.removeAttribute(anchorAttribute);
      composer.setAttribute(anchorAttribute, '');
      composer.append(stage);
      roof = observeMascotRoof(stage, () => getHost()?.id, delta => {
        hop()?.runVerticalRoofTransition({
          ...motionOptions(), deltaPx: Math.abs(delta), direction: delta > 0 ? 'hop-up' : 'gravity-land',
          onComplete: () => { if (delta < 0) rig?.notify('roof-land'); },
        });
      });
      rig?.syncPowerState();
      return true;
    }

    function move(composer) {
      const fromAnchor = stage.parentElement;
      if (fromAnchor === composer && hop()?.getTransitionState().phase !== 'dive-flip-out') return;
      if (motionReduced()) hop()?.cancelForStage(stage);
      const transition = hop()?.runMascotHopTransition({
        ...motionOptions(), fromAnchor, toAnchor: composer,
        onCommitAnchor: () => getHost()?.composer === composer && composer.isConnected && anchor(composer),
      });
      if (!transition?.animated && fromAnchor !== composer) anchor(composer);
    }

    function mount() {
      const composer = getHost()?.composer;
      const factory = globalThis.__agDualMascotRig;
      if (!composer || get('mascot') === 'off' || !factory) return;
      const liveState = { streaming: isStreaming(), yieldMode: getYield() };
      if (rig) {
        move(composer);
        rig.setState(liveState);
        return;
      }
      stage = document.createElement('div');
      stage.className = 'ag-cs-crab ag-cs-dual-stage';
      stage.setAttribute('data-prism-codex-pets', '');
      stage.setAttribute('data-mascot-stage', 'true');
      anchor(composer);
      rig = factory.mountDualMascotStage(stage, {
        ...liveState, ...modelState(), mascot: get('mascot'), reducedMotion: motionReduced(),
      });
    }

    return {
      get stage() { return stage; },
      get rig() { return rig; },
      mount, release,
      syncRoof() { roof?.sync(); },
      syncModel() { rig?.setState(modelState()); },
      syncPreferences() {
        if (get('mascot') === 'off') return release();
        if (stage && motionReduced()) hop()?.cancelForStage(stage);
        mount();
        rig?.setState({ mascot: get('mascot'), reducedMotion: motionReduced() });
      },
      destroy() {
        release();
        hop()?.dispose(document);
      },
    };
  };
})();
