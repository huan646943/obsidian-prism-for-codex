// SPDX-License-Identifier: GPL-3.0-only
(() => {
  const scenes = ['off', 'snow', 'rain', 'fireflies'];
  const copy = {
    en: ['Atmosphere', 'A gentle effect above the message box.', 'Off', 'Snow', 'Light rain', 'Fireflies'],
    'zh-CN': ['氛围场景', '在消息输入框上方显示轻柔动效。', '关闭', '飘雪', '细雨', '萤火'],
    'zh-TW': ['氛圍場景', '在訊息輸入框上方顯示柔和動效。', '關閉', '飄雪', '細雨', '螢火'],
    ja: ['雰囲気', '入力欄の上に穏やかな演出を表示します。', 'オフ', '雪', '小雨', 'ホタル'],
    ko: ['분위기', '입력창 위에 잔잔한 효과를 표시합니다.', '끄기', '눈', '가랑비', '반딧불이'],
    es: ['Ambiente', 'Un efecto suave sobre el cuadro de mensaje.', 'Desactivado', 'Nieve', 'Lluvia fina', 'Luciérnagas'],
    fr: ['Ambiance', 'Un effet discret au-dessus de la zone de saisie.', 'Désactivé', 'Neige', 'Pluie fine', 'Lucioles'],
    de: ['Atmosphäre', 'Ein dezenter Effekt über dem Eingabefeld.', 'Aus', 'Schnee', 'Leichter Regen', 'Glühwürmchen'],
    tr: ['Atmosfer', 'Mesaj kutusunun üzerinde hafif bir efekt.', 'Kapalı', 'Kar', 'Hafif yağmur', 'Ateş böcekleri'],
  };
  function scene(config) {
    const value = config?.weatherScene ?? (config?.winterScene === true ? 'snow' : 'off');
    return scenes.includes(value) ? value : 'off';
  }
  const height = 138;
  const css = `
    [data-prism-winter] {
      position: absolute; z-index: 8; overflow: hidden; pointer-events: none;
      --snow-color: #e7f5ff; --snow-shadow: #7099c6;
      --rain-color: #a5cbe5; --rain-glint: #e3f6ff; --firefly-color: #ffd680;
    }
    html[data-ag-cs-theme="light"] [data-prism-winter] {
      --snow-color: #719fcd; --snow-shadow: #486f9f;
      --rain-color: #4f81b1; --rain-glint: #a8cce8; --firefly-color: #a16b13;
    }
    [data-prism-winter][hidden] { display: none; }
    [data-prism-winter="snow"]::before, [data-prism-winter="snow"]::after {
      position: absolute; inset: -92px 0 23px;
      mask-image: linear-gradient(transparent 40%, #000 71%, #000 94%, transparent);
      background:
        radial-gradient(circle at 16px 21px, var(--snow-color) 1px, transparent 1.9px),
        radial-gradient(circle at 68px 67px, var(--snow-color) 1.2px, transparent 2.1px),
        radial-gradient(circle at 125px 41px, var(--snow-color) .7px, transparent 1.7px),
        radial-gradient(circle at 149px 9px, var(--snow-shadow) .6px, transparent 1.6px);
      background-size: 181px 92px;
    }
    [data-prism-winter="snow"]::after { background-position: 81px 29px; }
    html:not([data-ag-cs-motion="off"], [data-ag-cs-perf-mode="performance"]) [data-prism-winter="snow"][data-active]::before {
      content: ""; animation: prism-winter-fall 5s linear infinite; opacity: .62;
    }
    html:not([data-ag-cs-motion="off"], [data-ag-cs-perf-mode="performance"]) [data-prism-winter="snow"][data-active]::after {
      content: ""; animation: prism-winter-fall 8s linear -4s infinite; opacity: .34;
    }
    [data-weather-drop], [data-weather-firefly] { position: absolute; left: var(--x); }
    [data-weather-drop] { bottom: 1px; width: 1px; height: 1px; }
    [data-weather-drop]:first-child, [data-weather-drop]:last-child { bottom: 7px; }
    [data-weather-drop]::before, [data-weather-drop]::after, [data-weather-firefly]::before {
      position: absolute;
      animation-duration: var(--period);
      animation-delay: var(--delay);
      animation-iteration-count: infinite;
    }
    [data-weather-drop]::before {
      bottom: 0; width: 2px; height: var(--distance);
      border-radius: 50%;
      background:
        radial-gradient(ellipse .65px 2.2px at 57% calc(100% - 2.4px), var(--rain-glint) 35%, transparent),
        linear-gradient(transparent 10%, color-mix(in srgb, var(--rain-color) 34%, transparent) 58%,
          var(--rain-color) 97%, transparent);
      transform-origin: bottom center;
      animation-name: prism-weather-rain;
      animation-timing-function: linear;
    }
    [data-weather-drop]::after {
      bottom: 0; left: -11px; width: 22px; height: 11px;
      transform-origin: center bottom;
      background:
        radial-gradient(circle at 13% 35%, var(--rain-color) .6px, transparent 1.5px),
        radial-gradient(circle at 35% 9%, var(--rain-color) .75px, transparent 1.6px),
        radial-gradient(circle at 69% 26%, var(--rain-color) .7px, transparent 1.55px),
        radial-gradient(circle at 88% 46%, var(--rain-color) .6px, transparent 1.45px),
        radial-gradient(ellipse 8px 1px at 50% 95%, var(--rain-color), transparent);
      animation-name: prism-weather-splash;
      animation-timing-function: ease-out;
    }
    [data-weather-firefly] { top: var(--y); }
    [data-weather-firefly]::before {
      inset: -6px auto auto -6px; width: 12px; height: 12px;
      background: radial-gradient(circle, var(--firefly-color) 0 1px,
        color-mix(in srgb, var(--firefly-color) 58%, transparent) 2px, transparent 6px);
      animation-name: prism-weather-fireflies;
      animation-timing-function: ease-in-out;
    }
    @media (prefers-reduced-motion: no-preference) {
      html:not([data-ag-cs-motion="off"], [data-ag-cs-perf-mode="performance"])
          [data-prism-winter][data-active] :is([data-weather-drop], [data-weather-firefly])::before,
      html:not([data-ag-cs-motion="off"], [data-ag-cs-perf-mode="performance"])
          [data-prism-winter][data-active] [data-weather-drop]::after { content: ""; }
    }
    [data-prism-winter] [data-snow-dust] {
      position: absolute; bottom: 10px; left: 9%; width: 56%; height: 36px; opacity: 0;
      background:
        radial-gradient(circle at 12% 60%, var(--snow-color) 1.5px, transparent 2.5px),
        radial-gradient(circle at 28% 51%, var(--snow-color) 1px, transparent 2px),
        radial-gradient(circle at 43% 80%, var(--snow-shadow) 1px, transparent 2px),
        radial-gradient(circle at 60% 57%, var(--snow-color) 1.4px, transparent 2.4px),
        radial-gradient(circle at 82% 69%, var(--snow-color) 1px, transparent 2px);
    }
    @media (prefers-reduced-motion: reduce) {
      [data-prism-winter][data-active]::before, [data-prism-winter][data-active]::after { display: none; }
    }
    @keyframes prism-winter-fall { to { transform: translate(8px, 92px); } }
    @keyframes prism-weather-rain {
      0%, 17% { opacity: 0; transform: translate(22px, -126px) skewX(-10deg); }
      29% { opacity: var(--intensity); }
      67% { opacity: var(--intensity); transform: translate(0, 0) skewX(-10deg); }
      68%, 100% { opacity: 0; transform: translate(0, 0) skewX(-10deg); }
    }
    @keyframes prism-weather-splash {
      0%, 67% { opacity: 0; transform: scale(.1, .2); }
      70% { opacity: var(--intensity); }
      76% { transform: translateY(-1px) scale(.65, .78); }
      87%, 100% { opacity: 0; transform: scale(1.05, .28); }
    }
    @keyframes prism-weather-fireflies {
      0%, 100% { transform: translate(-5px, 7px) scale(.6); opacity: 0; }
      22% { opacity: calc(var(--intensity) * .55); }
      42% { transform: translate(var(--distance), -14px) scale(1); opacity: var(--intensity); }
      61% { opacity: .12; }
      74% { opacity: calc(var(--intensity) * .7); }
    }
  `;
  // Positions, speeds and phases are fixed for the lifetime of the layer.
  const rainDrops = [
    [4, 0, 1370, 276, 14, .79], [13, 0, 1040, 655, 19, .62], [22, 0, 1670, 830, 11, .74],
    [33, 0, 1210, 1031, 22, .9], [43, 0, 1440, 51, 14, .75], [54, 0, 1090, 508, 17, .88],
    [65, 0, 1490, 1028, 12, .69], [74, 0, 1280, 382, 20, .86], [85, 0, 1720, 613, 13, .68],
    [94, 0, 1190, 919, 16, .81],
  ];
  const fireflies = [
    [9, 64, 8200, 1320, 18, .82], [23, 37, 11000, 7820, -15, .64],
    [31, 52, 10400, 4580, 16, .69], [37, 79, 9500, 5120, 13, .72],
    [53, 48, 7600, 3040, -20, .86], [66, 68, 12000, 6740, 21, .72],
    [73, 43, 9900, 5720, -16, .67], [81, 35, 8900, 2400, 14, .69],
    [93, 60, 10200, 8190, -19, .8],
  ];
  function addParticles(layer, mode) {
    const rain = mode === 'rain';
    for (const [x, y, period, delay, distance, intensity] of rain ? rainDrops : fireflies) {
      const node = document.createElement('span');
      node.setAttribute(rain ? 'data-weather-drop' : 'data-weather-firefly', '');
      node.style.setProperty('--x', x + '%');
      node.style.setProperty('--y', y + '%');
      node.style.setProperty('--period', period + 'ms');
      node.style.setProperty('--delay', -delay + 'ms');
      node.style.setProperty('--distance', distance + 'px');
      node.style.setProperty('--intensity', intensity);
      layer.append(node);
    }
  }
  globalThis.__codexPrismWinter = {
    scene,
    create() {
      let host, layer, dust, style, events, observer, positionFrame, dustFrame, animation;
      let scene = 'off';
      let control;
      let lastDust = -Infinity;
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

      function syncMotion(active = !document.hidden && document.hasFocus()) {
        layer?.toggleAttribute('data-active', active);
        if (!active) animation?.cancel();
      }

      function position() {
        positionFrame = undefined;
        if (!host?.isConnected || !layer) return;
        const rect = host.getBoundingClientRect();
        const left = Math.max(0, rect.left);
        const width = Math.min(innerWidth, rect.right) - left;
        const visible = width > 1 && rect.height > 1 && rect.top > 6 && rect.top < innerHeight;
        layer.hidden = !visible;
        if (!visible) return;
        const origin = layer.offsetParent;
        if (!origin) return;
        const parent = origin.getBoundingClientRect();
        const x = left - parent.left - origin.clientLeft + origin.scrollLeft;
        const y = rect.top - height + 1 - parent.top - origin.clientTop + origin.scrollTop;
        Object.assign(layer.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
      }

      function schedulePosition() {
        if (positionFrame === undefined) positionFrame = requestAnimationFrame(position);
      }

      function onScroll(event) {
        if (event.target.contains?.(host)) schedulePosition();
      }

      function onInput(event) {
        if (!event.isTrusted || event.isComposing || event.inputType !== 'insertText' || !host?.contains(event.target) ||
            !layer?.hasAttribute('data-active') || reducedMotion.matches || dustFrame !== undefined) return;
        const now = performance.now();
        if (now - lastDust < 140) return;
        dustFrame = requestAnimationFrame(() => {
          dustFrame = undefined;
          if (!layer?.hasAttribute('data-active') ||
              document.documentElement.matches('[data-ag-cs-motion="off"], [data-ag-cs-perf-mode="performance"]')) return;
          lastDust = now;
          animation?.cancel();
          animation = dust.animate([
            { opacity: 0, transform: 'translateY(-4px)' },
            { opacity: .85, transform: 'translateY(-12px)', offset: .18 },
            { opacity: 0, transform: 'translate(8px, 12px)' },
          ], { duration: 570, easing: 'ease-out' });
        });
      }

      function mount() {
        observer?.disconnect();
        const scope = host?.closest('[data-codex-composer-root]');
        if (scene === 'off' || !scope?.isConnected) {
          layer?.remove();
          return;
        }
        // Use the pets' composer root, above the clipping shell and below the pet stage.
        scope.append(layer);
        observer.observe(host);
        observer.observe(scope);
        schedulePosition();
        syncMotion();
      }

      function setScene(next) {
        if (control) syncControl(next);
        if (next === scene) return;
        if (scene !== 'off') {
          events.abort();
          syncMotion(false);
          cancelAnimationFrame(positionFrame);
          cancelAnimationFrame(dustFrame);
          positionFrame = dustFrame = undefined;
          observer.disconnect();
          layer.remove();
          style.remove();
          layer = dust = style = events = observer = animation = undefined;
        }
        scene = next;
        if (scene !== 'off') {
          style = document.createElement('style');
          style.textContent = css;
          document.head.append(style);
          layer = document.createElement('div');
          layer.dataset.prismWinter = scene;
          layer.setAttribute('aria-hidden', 'true');
          layer.hidden = true;
          observer = new ResizeObserver(schedulePosition);
          events = new AbortController();
          const options = { signal: events.signal };
          window.addEventListener('focus', () => syncMotion(), options);
          window.addEventListener('blur', () => syncMotion(false), options);
          window.addEventListener('resize', schedulePosition, options);
          document.addEventListener('scroll', onScroll, { ...options, capture: true, passive: true });
          document.addEventListener('visibilitychange', () => syncMotion(), options);
          if (scene === 'snow') {
            dust = document.createElement('span');
            dust.setAttribute('data-snow-dust', '');
            layer.append(dust);
            document.addEventListener('input', onInput, { ...options, passive: true });
          } else addParticles(layer, scene);
          mount();
        }
      }
      function syncControl(value) {
        for (const [index, button] of control.buttons.entries()) {
          const selected = scenes[index] === value;
          button.setAttribute('aria-pressed', String(selected));
          button.toggleAttribute('data-pressed', selected);
        }
      }
      function mountOption(container, lang, saveConfig) {
        const anchor = container.querySelector('[data-ag-cs-group="interaction"] [data-ag-cs-row="typingEffects"]');
        if (!anchor) return;
        if (control?.anchor !== anchor || !control.row.isConnected) {
          const row = document.createElement('div');
          row.dataset.agCsRow = 'weatherScene';
          const layout = document.createElement('div');
          layout.className = 'py-2';
          const text = document.createElement('div');
          text.className = 'flex-1';
          const titleLine = document.createElement('div');
          titleLine.className = 'ag-cs-settings-title-line';
          const title = document.createElement('span');
          const detail = document.createElement('span');
          title.dataset.k = 't';
          detail.dataset.k = 'd';
          titleLine.append(title);
          text.append(titleLine, detail);
          const action = document.createElement('div');
          action.className = 'shrink-0';
          const group = document.createElement('div');
          group.className = 'ag-cs-seg-group';
          group.setAttribute('role', 'group');
          const buttons = scenes.map(option => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'ag-cs-seg-btn';
            button.dataset.agCsKey = 'weatherScene';
            button.dataset.agCsVal = JSON.stringify(option);
            button.addEventListener('click', () => void saveConfig({ weatherScene: option }));
            group.append(button);
            return button;
          });
          action.append(group);
          layout.append(text, action);
          row.append(layout);
          anchor.after(row);
          control = { anchor, row, buttons, group, title, detail };
        }
        const [title, detail, ...labels] = copy[lang] ?? copy.en;
        control.title.textContent = title;
        control.detail.textContent = detail;
        control.group.setAttribute('aria-label', title);
        for (const [index, button] of control.buttons.entries()) button.textContent = labels[index];
        syncControl(scene);
      }
      return {
        setScene,
        mountOption,
        setHost(next) {
          if (next === host) return;
          host = next;
          mount();
        },
        destroy() { setScene('off'); },
      };
    },
  };
})();
