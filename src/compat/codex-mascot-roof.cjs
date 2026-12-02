/* SPDX-License-Identifier: GPL-3.0-only
 * Added for Prism for Codex on 2026-12-01.
 */
(() => {
  const portalSelector = '[data-above-composer-portal]';
  const rootSelector = '[data-codex-composer-root]';
  const railSelector = '[data-composer-rail-item]:not([data-composer-rail-placement="below"])';
  const roofSelector = `${portalSelector}, ${railSelector}`;
  const hostSelector = `${portalSelector}, [data-above-composer-attached-portal], [data-composer-rail-item]`;
  const portalId = 'data-above-composer-conversation-id';
  const anchorAttributes = [portalId, 'data-above-composer-portal', 'data-above-composer-attached-portal',
    'data-composer-rail-item', 'data-composer-rail-placement'];
  const offsetProperty = '--prism-codex-pet-roof-offset';

  function observeMascotRoof(stage, getConversationId, onHeightChange) {
    const composer = stage.parentElement;
    const scope = composer?.closest(rootSelector);
    if (!scope) return;

    let observed = new Set();
    let anchorsDirty = true;
    let offset;
    let frame = 0;
    function schedule() {
      if (frame) return;
      const run = () => {
        frame = 0;
        const gate = globalThis.__codexPrismInputHot;
        if (gate?.hot()) {
          frame = requestAnimationFrame(run);
          return;
        }
        sync();
      };
      frame = requestAnimationFrame(run);
    }
    const resize = new ResizeObserver(schedule);
    const mutations = new MutationObserver(records => {
      const anchorsChanged = records.some(record => {
        if (record.type === 'attributes') {
          return anchorAttributes.includes(record.attributeName);
        }
        return [...record.addedNodes, ...record.removedNodes].some(node =>
          node.matches?.(hostSelector) || node.querySelector?.(hostSelector));
      });
      anchorsDirty ||= anchorsChanged;
      if (frame || (!anchorsChanged && !records.some(record => record.target.matches?.(hostSelector) ||
        [...observed].some(node => node.contains(record.target) ||
          (record.type === 'attributes' && record.target.contains(node)))))) return;
      schedule();
    });

    function discoverAnchors() {
      anchorsDirty = false;
      const candidates = [...scope.querySelectorAll(roofSelector)].filter(node => node.closest(rootSelector) === scope);
      const portals = candidates.filter(node => node.matches(portalSelector));
      const conversationId = getConversationId();
      const portal = (conversationId && portals.find(candidate => globalThis.__codexPrismLocalThreadId(candidate.getAttribute(portalId)) === conversationId))
        || portals.find(candidate => !candidate.hasAttribute(portalId));
      // Native queues can render as rail items in the attached portal while the identity portal stays empty.
      const roofs = new Set(candidates.filter(node => node.matches(railSelector)));
      if (portal) roofs.add(portal);
      for (const node of observed) if (!roofs.has(node)) resize.unobserve(node);
      for (const node of roofs) if (!observed.has(node)) resize.observe(node);
      observed = roofs;
    }

    function sync() {
      if (anchorsDirty) discoverAnchors();
      const box = composer.getBoundingClientRect();
      let top = box.top;
      for (const node of observed) {
        if (node.closest('[hidden], [inert], [aria-hidden="true"]')) continue;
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
      attributeFilter: ['hidden', 'aria-hidden', 'inert', ...anchorAttributes] });
    schedule();
    function dispose() {
      resize.disconnect();
      mutations.disconnect();
      if (frame) cancelAnimationFrame(frame);
      stage.style.removeProperty(offsetProperty);
    }
    return { sync() { anchorsDirty = true; schedule(); }, dispose };
  }

  globalThis.__codexPrismCreateMascots = ({ get, editorSelector, getHost, getModel, isStreaming, getYield, motionReduced }) => {
    const anchorAttribute = 'data-prism-codex-mascot-anchor';
    let stage;
    let rig;
    let roof;
    let inputFrame = 0, pendingTail;
    const hop = () => globalThis.__agPrismMascotHop;
    const motionOptions = () => ({ stageEl: stage, motionLevel: get('motionLevel'), reducedMotion: motionReduced() });
    const modelState = () => {
      const { label, tier } = getModel();
      return { camp: /\bgpt\b/i.test(label) ? 'gpt' : 'gemini', streamTier: tier === 'high' || tier === 'xhigh' ? 3 : 2 };
    };

    function release() {
      if (!stage) return;
      if (inputFrame) cancelAnimationFrame(inputFrame);
      inputFrame = 0;
      pendingTail = undefined;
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
      hop()?.cancelForStage(stage);
      if (fromAnchor !== composer) anchor(composer);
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

    function onInput(event) {
      if (!rig || motionReduced() || event.isComposing || !event.inputType?.startsWith('insert')) return;
      const editor = event.target?.closest?.(editorSelector);
      const owner = stage.parentElement;
      if (!editor || !owner?.contains(editor)) return;
      pendingTail = event.data?.slice(-4);
      if (inputFrame) return;
      inputFrame = requestAnimationFrame(() => {
        inputFrame = 0;
        const tail = pendingTail;
        pendingTail = undefined;
        const draw = () => {
          if (owner === stage?.parentElement && editor.contains(document.activeElement) && !motionReduced()) rig?.onUserType(tail);
        };
        const gate = globalThis.__codexPrismInputHot;
        if (gate?.hot()) gate.whenCool(draw);
        else draw();
      });
    }

    return {
      onInput,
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
