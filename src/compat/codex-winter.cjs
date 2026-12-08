// SPDX-License-Identifier: GPL-3.0-only
(() => {
  const copy = {
    en: ['Winter scene', 'Adds gentle snowfall and a frosted edge above the message box.'],
    'zh-CN': ['冬日场景', '输入框上方轻轻飘雪，顶边覆一层薄霜。'],
    'zh-TW': ['冬日場景', '輸入框上方輕輕飄雪，頂邊覆一層薄霜。'],
    ja: ['冬のシーン', '入力欄の上に薄く雪が積もり、雪が静かに舞います。'],
    ko: ['겨울 장면', '입력창 위에 눈이 얇게 쌓이고 눈송이가 흩날립니다.'],
    es: ['Escena invernal', 'Añade nieve suave y escarcha sobre el cuadro de mensaje.'],
    fr: ['Scène hivernale', 'Ajoute des flocons et du givre au-dessus de la zone de saisie.'],
    de: ['Winterszene', 'Lässt Schnee über dem Eingabefeld fallen und Reif entstehen.'],
    tr: ['Kış sahnesi', 'Mesaj kutusunun üzerinde hafif kar ve kırağı gösterir.'],
  };
  const height = 138;
  const shelf = 24;
  const css = `
    [data-prism-winter] {
      position: fixed; z-index: 8; overflow: hidden; pointer-events: none;
      --snow-color: #e7f5ff; --snow-shadow: #7099c6;
    }
    html[data-ag-cs-theme="light"] [data-prism-winter] {
      --snow-color: #719fcd; --snow-shadow: #486f9f;
    }
    [data-prism-winter][hidden] { display: none; }
    [data-prism-winter] canvas { position: absolute; inset: auto 0 0; width: 100%; height: 24px; }
    [data-prism-winter]::before, [data-prism-winter]::after {
      position: absolute; inset: -92px 0 23px;
      background:
        radial-gradient(circle at 16px 21px, var(--snow-color) 1px, transparent 1.9px),
        radial-gradient(circle at 68px 67px, var(--snow-color) 1.2px, transparent 2.1px),
        radial-gradient(circle at 125px 41px, var(--snow-color) .7px, transparent 1.7px),
        radial-gradient(circle at 149px 9px, var(--snow-shadow) .6px, transparent 1.6px);
      background-size: 181px 92px;
      mask-image: linear-gradient(transparent 40%, #000 71%, #000 94%, transparent);
    }
    [data-prism-winter]::after {
      background-position: 81px 29px;
    }
    html:not([data-ag-cs-motion="off"], [data-ag-cs-perf-mode="performance"]) [data-prism-winter][data-active]::before {
      content: ""; animation: prism-winter-fall 5s linear infinite; opacity: .62;
    }
    html:not([data-ag-cs-motion="off"], [data-ag-cs-perf-mode="performance"]) [data-prism-winter][data-active]::after {
      content: ""; animation: prism-winter-fall 8s linear -4s infinite; opacity: .34;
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
  `;

  function paintRidge(canvas, width, leftRadius, rightRadius) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = shelf * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const baseline = shelf - 1;
    const start = Math.min(Math.max(8, leftRadius), width / 4);
    const end = width - Math.min(Math.max(8, rightRadius), width / 4);
    ctx.beginPath();
    for (let x = start, i = 0; x < end; i++) {
      const next = Math.min(end, x + 21 + (i * 37 % 40));
      const span = next - x;
      const rise = 1.25 + (i * 13 % 7) * .36;
      ctx.moveTo(x, baseline);
      ctx.bezierCurveTo(x + span * .18, baseline - rise * .46,
        x + span * .34, baseline - rise, x + span * .49, baseline - rise);
      ctx.bezierCurveTo(x + span * .64, baseline - rise,
        x + span * .82, baseline - rise * .37, next, baseline);
      ctx.closePath();
      x = next + 2 + (i * 11 % 8);
    }
    const fill = ctx.createLinearGradient(start, 0, end, 0);
    fill.addColorStop(0, '#b7d4ed00');
    fill.addColorStop(.09, '#b7d4ede6');
    fill.addColorStop(.91, '#b7d4ede6');
    fill.addColorStop(1, '#b7d4ed00');
    ctx.fillStyle = fill;
    ctx.fill();
  }

  globalThis.__codexPrismWinter = {
    copy: lang => copy[lang] ?? copy.en,
    create() {
      let host, layer, canvas, dust, style, events, observer, positionFrame, dustFrame, animation;
      let enabled = false;
      let lastRidge = '';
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
        Object.assign(layer.style, { left: `${left}px`, top: `${rect.top - height + 1}px`, width: `${width}px`, height: `${height}px` });
        const { borderTopLeftRadius, borderTopRightRadius } = getComputedStyle(host);
        const leftRadius = parseFloat(borderTopLeftRadius) || 0;
        const rightRadius = parseFloat(borderTopRightRadius) || 0;
        const signature = `${width}/${leftRadius}/${rightRadius}/${window.devicePixelRatio}`;
        if (lastRidge !== signature) {
          paintRidge(canvas, width, leftRadius, rightRadius);
          lastRidge = signature;
        }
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
        if (!enabled || !host?.isConnected) {
          layer?.remove();
          return;
        }
        // Use the pets' composer root, above the clipping shell and below the pet stage.
        host.closest('[data-codex-composer-root]').append(layer);
        observer.observe(host);
        schedulePosition();
        syncMotion();
      }

      function setEnabled(next) {
        if (next === enabled) return;
        enabled = next;
        if (enabled) {
          style = document.createElement('style');
          style.textContent = css;
          document.head.append(style);
          layer = document.createElement('div');
          layer.setAttribute('data-prism-winter', '');
          layer.setAttribute('aria-hidden', 'true');
          layer.hidden = true;
          canvas = document.createElement('canvas');
          dust = document.createElement('span');
          dust.setAttribute('data-snow-dust', '');
          layer.append(canvas, dust);
          observer = new ResizeObserver(schedulePosition);
          events = new AbortController();
          const options = { signal: events.signal };
          window.addEventListener('focus', () => syncMotion(), options);
          window.addEventListener('blur', () => syncMotion(false), options);
          window.addEventListener('resize', schedulePosition, options);
          document.addEventListener('scroll', onScroll, { ...options, capture: true, passive: true });
          document.addEventListener('visibilitychange', () => syncMotion(), options);
          document.addEventListener('input', onInput, { ...options, passive: true });
        } else {
          events.abort();
          syncMotion(false);
          cancelAnimationFrame(positionFrame);
          cancelAnimationFrame(dustFrame);
          positionFrame = dustFrame = undefined;
          style.remove();
          lastRidge = '';
        }
        mount();
        if (!enabled) layer = canvas = dust = style = events = observer = animation = undefined;
      }

      return {
        setEnabled,
        setHost(next) {
          if (next === host) return;
          host = next;
          mount();
        },
        destroy() { setEnabled(false); },
      };
    },
  };
})();
