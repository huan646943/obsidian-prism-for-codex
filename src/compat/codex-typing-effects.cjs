/* SPDX-License-Identifier: GPL-3.0-only */
(() => {
  const labels = {
    en: ['Typing effects', 'Show short particles by the caret while typing.', 'Off', 'Glow', 'Rainbow', 'Stars', 'Fireworks'],
    'zh-CN': ['打字动效', '输入文字时，在光标旁短暂显示粒子。', '关闭', '微光', '彩虹', '星光', '烟花'],
    'zh-TW': ['打字動效', '輸入文字時，在游標旁短暫顯示粒子。', '關閉', '微光', '彩虹', '星光', '煙花'],
    ja: ['入力エフェクト', '入力時にカーソルのそばに粒子を表示します。', 'オフ', '微光', '虹', '星', '花火'],
    ko: ['입력 효과', '입력할 때 커서 옆에 작은 입자를 잠깐 표시합니다.', '끔', '미광', '무지개', '별빛', '불꽃놀이'],
    es: ['Efectos de escritura', 'Muestra partículas breves junto al cursor al escribir.', 'Desactivado', 'Brillo', 'Arcoíris', 'Estrellas', 'Fuegos artificiales'],
    fr: ['Effets de frappe', 'Affiche brièvement des particules près du curseur pendant la saisie.', 'Désactivé', 'Lueur', 'Arc-en-ciel', 'Étoiles', 'Feux d’artifice'],
    de: ['Tippeffekte', 'Zeigt beim Tippen kurz Partikel am Cursor an.', 'Aus', 'Schimmer', 'Regenbogen', 'Sterne', 'Feuerwerk'],
    tr: ['Yazma efektleri', 'Yazarken imlecin yanında kısa süreli parçacıklar gösterir.', 'Kapalı', 'Işıltı', 'Gökkuşağı', 'Yıldızlar', 'Havai fişek'],
  };
  const rainbow = ['#ff5c94', '#ffb84d', '#f9e76c', '#62eeb2', '#57ccff', '#b99aff'];
  const lightRainbow = ['#d42e69', '#b85e00', '#8a7000', '#007f58', '#006db8', '#7042cb'];
  const starlight = ['#fff1ac', '#ffbd5e', '#fff8db'];
  const star = 'polygon(50% 0, 63% 37%, 100% 50%, 63% 63%, 50% 100%, 37% 63%, 0 50%, 37% 37%)';
  const presets = {
    glow: { count: 3, duration: 310 },
    rainbow: { count: 8, duration: 420, colors: rainbow, lightColors: lightRainbow },
    stars: { count: 7, duration: 450, colors: starlight, lightColors: ['#a65a00', '#c57800', '#87610b'] },
    fireworks: { count: 12, duration: 560, colors: rainbow, lightColors: lightRainbow },
  };
  const modes = ['off', ...Object.keys(presets)];
  const poolSize = 24;

  function create({ editorSelector, blocked, reducedMotion, economical }) {
    const active = new Map();
    let mode = 'off';
    let listeners;
    let composing;
    let commit;
    let burstFrame;
    let lastBurst = -Infinity;
    let hue = 0;
    let layer;
    const editorFor = event => event.target.closest?.(editorSelector);

    // Codex restyles the whole page whenever an element is inserted or removed,
    // so particles are pooled once and only toggled while typing.
    function ensureLayer() {
      if (!layer) {
        layer = document.createElement('div');
        layer.dataset.prismTypingLayer = '';
        layer.setAttribute('aria-hidden', 'true');
        for (let index = 0; index < poolSize; index++) layer.append(document.createElement('span'));
      }
      if (!layer.isConnected) document.body.append(layer);
      return layer;
    }

    function release(particle) {
      active.delete(particle);
      delete particle.dataset.prismTypingParticle;
    }

    function clear() {
      if (burstFrame !== undefined) cancelAnimationFrame(burstFrame);
      burstFrame = composing = commit = undefined;
      for (const [particle, animation] of active) {
        animation.cancel();
        release(particle);
      }
      lastBurst = -Infinity;
    }

    function burst(editor) {
      if (!editor.isConnected || !editor.contains(document.activeElement) || document.hidden || !document.hasFocus() ||
          reducedMotion.matches || composing?.editor === editor) return;
      const now = performance.now();
      const lowPower = economical();
      const maxParticles = lowPower ? 12 : 24;
      if (now - lastBurst < 45 || active.size >= maxParticles || blocked(editor)) return;
      const selection = document.getSelection();
      if (!selection?.isCollapsed || !selection.rangeCount || !editor.contains(selection.anchorNode)) return;
      const rect = selection.getRangeAt(0).getClientRects()[0];
      if (!rect?.height || rect.left < 0 || rect.left >= innerWidth || rect.top >= innerHeight || rect.bottom <= 0) return;
      lastBurst = now;

      const preset = presets[mode];
      const colors = document.documentElement.dataset.agCsTheme === 'light' ? preset.lightColors : preset.colors;
      const burstLimit = lowPower ? (mode === 'glow' ? 2 : 4) : preset.count;
      const count = Math.min(burstLimit, maxParticles - active.size);
      const particles = [...ensureLayer().children].filter(node => !active.has(node)).slice(0, count);
      for (const node of particles) {
        node.dataset.prismTypingParticle = mode;
        Object.assign(node.style, {
          left: rect.left + 'px', top: (rect.top + rect.height * .55) + 'px',
          backgroundColor: colors ? colors[hue++ % colors.length] : 'var(--prism-accent, #6495ed)',
          clipPath: mode === 'stars' ? star : '',
        });
      }
      for (const [index, node] of particles.entries()) {
        let keyframes;
        if (mode === 'glow') {
          const dx = (index - (count - 1) / 2) * 14;
          const dy = -19 - Math.random() * 9;
          keyframes = [
            { transform: 'translate(-50%, -50%) scale(.8)', opacity: .95 },
            { offset: .34, transform: `translate(${dx * .63}px, ${dy * .63}px) scale(1)`, opacity: .92 },
            { transform: `translate(${dx}px, ${dy}px) scale(.25)`, opacity: 0 },
          ];
        } else if (mode === 'fireworks') {
          const angle = .25 + index * 2 * Math.PI / count;
          const distance = 36 + Math.random() * 23;
          const dx = Math.cos(angle) * distance;
          const dy = Math.sin(angle) * distance;
          keyframes = [
            { transform: `translate(-50%, -50%) rotate(${angle}rad) scale(.85)`, opacity: 1 },
            { offset: .36, transform: `translate(${dx * .69}px, ${dy * .69}px) rotate(${angle}rad) scale(1)`, opacity: 1 },
            { transform: `translate(${dx}px, ${dy + 18}px) rotate(${angle + .45}rad) scale(.28)`, opacity: 0 },
          ];
        } else {
          const angle = Math.PI * (.09 + .82 * index / Math.max(1, count - 1));
          const distance = 26 + Math.random() * 17;
          const dx = Math.cos(angle) * distance;
          const dy = -Math.sin(angle) * distance - 6;
          keyframes = [
            { transform: 'translate(-50%, -50%) scale(.7)', opacity: .95 },
            { offset: .42, transform: `translate(${dx * .71}px, ${dy * .75}px) scale(1)`, opacity: .95 },
            { transform: `translate(${dx}px, ${dy}px) scale(.36)`, opacity: 0 },
          ];
        }
        const animation = node.animate(keyframes, { duration: preset.duration, easing: 'ease-out' });
        active.set(node, animation);
        const done = () => { if (active.get(node) === animation) release(node); };
        void animation.finished.then(done, done);
      }
    }

    function queueBurst(editor) {
      if (burstFrame !== undefined) return;
      const fire = () => {
        if (globalThis.__codexPrismInputHot?.hot()) {
          burstFrame = requestAnimationFrame(fire);
          return;
        }
        burstFrame = commit = undefined;
        burst(editor);
      };
      // Let the first edit after focus paint before measuring and animating particles.
      burstFrame = lastBurst === -Infinity
        ? requestAnimationFrame(() => { burstFrame = requestAnimationFrame(fire); })
        : requestAnimationFrame(fire);
    }

    function removeLayer() {
      layer?.remove();
      layer = undefined;
    }

    function sync() {
      if (mode === 'off' || reducedMotion.matches) {
        listeners?.abort();
        listeners = undefined;
        clear();
        removeLayer();
        return;
      }
      if (listeners) return;
      listeners = new AbortController();
      requestIdleCallback(() => { if (listeners) ensureLayer(); });
      const capture = { capture: true, passive: true, signal: listeners.signal };
      document.addEventListener('input', event => {
        if (!event.isTrusted || !event.data) return;
        const editor = editorFor(event);
        if (!editor) return;
        if (composing?.editor === editor) {
          if (event.inputType === 'insertCompositionText') composing.data = event.data;
          return;
        }
        if (event.inputType !== 'insertText' || event.isComposing || (commit?.editor === editor && commit.data === event.data)) return;
        queueBurst(editor);
      }, capture);
      document.addEventListener('compositionstart', event => {
        const editor = editorFor(event);
        if (event.isTrusted && editor) composing = { editor };
      }, capture);
      document.addEventListener('compositionend', event => {
        const editor = editorFor(event);
        if (!editor || composing?.editor !== editor) return;
        if (!event.data) {
          composing = undefined;
          return;
        }
        // Chromium can deliver an untrusted end event for a trusted IME commit.
        if (!event.isTrusted && (!composing.data || composing.data !== event.data)) return;
        composing = undefined;
        commit = { editor, data: event.data };
        queueBurst(editor);
      }, capture);
      document.addEventListener('focusout', event => { if (editorFor(event)) clear(); }, capture);
      document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); }, capture);
      globalThis.addEventListener('blur', clear, capture);
      globalThis.addEventListener('resize', clear, capture);
    }
    reducedMotion.addEventListener('change', sync);
    return {
      mountSetting(container, lang, value, save) {
        const anchor = container.querySelector('[data-ag-cs-group="interaction"] [data-ag-cs-row="smoothCaret"]');
        if (!anchor) return;
        let row = anchor.nextElementSibling;
        if (row?.dataset.agCsRow !== 'typingEffects') {
          const title = document.createElement('span');
          const detail = document.createElement('span');
          const titleLine = document.createElement('div');
          title.dataset.k = 't';
          detail.dataset.k = 'd';
          titleLine.className = 'ag-cs-settings-title-line';
          titleLine.append(title);
          const copy = document.createElement('div');
          copy.className = 'flex-1';
          copy.append(titleLine, detail);
          const options = document.createElement('div');
          options.className = 'ag-cs-seg-group';
          options.setAttribute('role', 'group');
          for (const option of modes) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'ag-cs-seg-btn';
            button.dataset.agCsKey = 'typingEffects';
            button.dataset.agCsVal = JSON.stringify(option);
            button.addEventListener('click', () => save(option));
            options.append(button);
          }
          const action = document.createElement('div');
          action.className = 'shrink-0';
          action.append(options);
          const layout = document.createElement('div');
          layout.className = 'py-2';
          layout.append(copy, action);
          row = document.createElement('div');
          row.dataset.agCsRow = 'typingEffects';
          row.append(layout);
          anchor.after(row);
        }
        const [heading, description, ...choices] = labels[lang] ?? labels.en;
        row.querySelector('[data-k="t"]').textContent = heading;
        row.querySelector('[data-k="d"]').textContent = description;
        row.querySelector('[role="group"]').setAttribute('aria-label', heading);
        for (const [index, button] of Array.from(row.querySelectorAll('button')).entries()) {
          const selected = modes[index] === value;
          button.textContent = choices[index];
          button.setAttribute('aria-pressed', String(selected));
          button.toggleAttribute('data-pressed', selected);
        }
      },
      setMode(next) {
        if (mode === next) return;
        mode = next;
        clear();
        sync();
      },
      destroy() {
        listeners?.abort();
        reducedMotion.removeEventListener('change', sync);
        clear();
        removeLayer();
      },
    };
  }
  globalThis.__codexPrismTypingEffects = { create, modes };
})();
