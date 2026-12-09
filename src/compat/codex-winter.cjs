// SPDX-License-Identifier: GPL-3.0-only
(() => {
  const scenes = ['off', 'snow', 'rain', 'fireflies'];
  const copy = {
    en: ['Atmosphere', 'Pauses when the window loses focus or sits idle.', 'Off', 'Snow', 'Light rain', 'Fireflies'],
    'zh-CN': ['氛围场景', '窗口失焦或闲置时暂停动效。', '关闭', '飘雪', '细雨', '萤火'],
    'zh-TW': ['氛圍場景', '視窗失去焦點或閒置時暫停動效。', '關閉', '飄雪', '細雨', '螢火'],
    ja: ['雰囲気', 'ウィンドウがフォーカスを失うか放置されると一時停止します。', 'オフ', '雪', '小雨', 'ホタル'],
    ko: ['분위기', '창이 포커스를 잃거나 유휴 상태이면 효과가 일시 중지됩니다.', '끄기', '눈', '가랑비', '반딧불이'],
    es: ['Ambiente', 'Se pausa cuando la ventana pierde el foco o queda inactiva.', 'Desactivado', 'Nieve', 'Lluvia fina', 'Luciérnagas'],
    fr: ['Ambiance', 'Se met en pause quand la fenêtre perd le focus ou reste inactive.', 'Désactivé', 'Neige', 'Pluie fine', 'Lucioles'],
    de: ['Atmosphäre', 'Pausiert, wenn das Fenster den Fokus verliert oder inaktiv ist.', 'Aus', 'Schnee', 'Leichter Regen', 'Glühwürmchen'],
    tr: ['Atmosfer', 'Pencere odağını kaybettiğinde veya boşta kaldığında duraklar.', 'Kapalı', 'Kar', 'Hafif yağmur', 'Ateş böcekleri'],
  };
  const scopes = ['composer', 'background'];
  const scopeCopy = {
    en: ['Display area', 'Above message box', 'Entire background'],
    'zh-CN': ['显示范围', '输入框上方', '整个背景'],
    'zh-TW': ['顯示範圍', '輸入框上方', '整個背景'],
    ja: ['表示範囲', '入力欄の上', '背景全体'],
    ko: ['표시 범위', '입력창 위', '전체 배경'],
    es: ['Área de visualización', 'Sobre el cuadro de mensaje', 'Todo el fondo'],
    fr: ['Zone d’affichage', 'Au-dessus de la zone de saisie', 'Tout l’arrière-plan'],
    de: ['Anzeigebereich', 'Über dem Eingabefeld', 'Gesamter Hintergrund'],
    tr: ['Görüntüleme alanı', 'Mesaj kutusunun üstü', 'Tüm arka plan'],
  };
  function scene(config) {
    const value = config?.weatherScene ?? (config?.winterScene === true ? 'snow' : 'off');
    return scenes.includes(value) ? value : 'off';
  }
  const height = 138;
  const stillMotion = '[data-ag-cs-motion="off"], [data-ag-cs-perf-mode="performance"]';
  const css = `
    [data-prism-winter] {
      position: absolute; z-index: 8; overflow: hidden; pointer-events: none;
      --snow-color: #e7f5ff; --snow-shadow: #7099c6;
      --snow-from-y: -${height}px; --snow-to-y: -4px;
      --rain-color: #a5cbe5; --rain-glint: #e3f6ff; --firefly-color: #ffd680;
    }
    html[data-ag-cs-theme="light"] [data-prism-winter] {
      --snow-color: #719fcd; --snow-shadow: #486f9f;
      --rain-color: #4f81b1; --rain-glint: #a8cce8; --firefly-color: #a16b13;
    }
    [data-prism-weather-mount] { isolation: isolate; }
    :where([data-prism-weather-mount]) { position: relative; }
    [data-prism-weather-mount] > :is(#ag-prism-wallpaper-root, [data-prism-codex-wallpaper-swap]) { z-index: -2; }
    [data-prism-weather-mount] :is([data-app-shell-surface-backing], [data-app-shell-main-surface],
        [data-app-shell-main-content-layout], [data-includes-composer], [data-prism-codex-surface]):not([data-prism-weather-mount]) {
      background-color: transparent !important;
    }
    [data-prism-weather-mount] [data-app-shell-main-surface] [class~="electron:before:bg-surface"]::before {
      background-color: transparent !important;
    }
    [data-prism-winter][data-weather-background] {
      inset: 0; z-index: -1; contain: strict; border-radius: inherit;
      --rain-from-x: 48px; --rain-from-y: calc(var(--weather-height, 100vh) * -1 - 24px);
      --snow-color: #f5fbff; --rain-color: #badff6; --rain-glint: #f1fbff; --firefly-color: #ffe29d;
      --snow-from-y: calc(var(--weather-height, 100vh) * -1 - 5px); --snow-to-y: 4px;
    }
    [data-prism-winter="snow"][data-weather-background] { transform: translateZ(0); }
    [data-weather-canvas] { position: absolute; inset: 0; width: 100%; height: 100%; display: none; }
    html[data-ag-cs-theme="light"] [data-weather-background] {
      --snow-color: #497ba8; --rain-color: #32698f; --rain-glint: #7caed0; --firefly-color: #945608;
    }
    body:is([data-has-browser-hole="true"], [data-has-drawer-browser-hole="true"]) [data-weather-background] { display: none; }
    [data-weather-flake] { position: absolute; left: var(--x); bottom: 0; }
    [data-weather-flake]::before {
      position: absolute; width: var(--distance); height: var(--distance);
      background: radial-gradient(circle, var(--snow-color) 24%,
        color-mix(in srgb, var(--snow-color) 68%, transparent) 45%, transparent 73%);
      animation: prism-weather-snow var(--period) linear var(--delay) infinite;
    }
    @keyframes prism-weather-snow {
      0% { transform: translate(0, var(--snow-from-y)); opacity: 0; }
      16%, 76% { opacity: var(--intensity); }
      25% { transform: translate(var(--snow-sway), calc(var(--snow-from-y) * .75 + var(--snow-to-y) * .25)); }
      56% { transform: translate(calc(var(--snow-drift) * .5 - var(--snow-sway) * .55),
        calc(var(--snow-from-y) * .44 + var(--snow-to-y) * .56)); }
      81% { transform: translate(calc(var(--snow-drift) * .8 + var(--snow-sway) * .45),
        calc(var(--snow-from-y) * .19 + var(--snow-to-y) * .81)); }
      100% { transform: translate(var(--snow-drift), var(--snow-to-y)); opacity: 0; }
    }
    [data-prism-winter][hidden] { display: none; }
    [data-weather-drop], [data-weather-firefly] { position: absolute; left: var(--x); }
    [data-weather-drop] { bottom: var(--rain-impact-y, var(--rain-floor, 1px)); width: 1px; height: 1px; }
    [data-weather-drop]:first-of-type, [data-weather-drop]:last-of-type { --rain-floor: 7px; }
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
    [data-weather-background] [data-weather-drop]::before {
      background:
        radial-gradient(ellipse .75px 2.6px at 57% calc(100% - 2.5px), var(--rain-glint) 40%, transparent),
        linear-gradient(transparent, color-mix(in srgb, var(--rain-color) 32%, transparent) 38%,
          color-mix(in srgb, var(--rain-color) 64%, transparent) 72%, var(--rain-color) 94%, transparent);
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
          [data-prism-winter][data-active]:not([data-weather-gl]) :is([data-weather-drop], [data-weather-firefly], [data-weather-flake])::before,
      html:not([data-ag-cs-motion="off"], [data-ag-cs-perf-mode="performance"])
          [data-prism-winter][data-active]:not([data-weather-gl]) [data-weather-drop]::after { content: ""; }
      html:not([data-ag-cs-motion="off"], [data-ag-cs-perf-mode="performance"])
          [data-prism-winter][data-active] > [data-weather-canvas] { display: block; }
    }
    [data-prism-winter][data-idle] :is([data-weather-drop], [data-weather-firefly], [data-weather-flake])::before,
    [data-prism-winter][data-idle] [data-weather-drop]::after { animation-play-state: paused; }
    [data-prism-winter] [data-snow-dust] {
      position: absolute; bottom: 10px; left: 9%; width: 56%; height: 36px; opacity: 0;
      background:
        radial-gradient(circle at 12% 60%, var(--snow-color) 1.5px, transparent 2.5px),
        radial-gradient(circle at 28% 51%, var(--snow-color) 1px, transparent 2px),
        radial-gradient(circle at 43% 80%, var(--snow-shadow) 1px, transparent 2px),
        radial-gradient(circle at 60% 57%, var(--snow-color) 1.4px, transparent 2.4px),
        radial-gradient(circle at 82% 69%, var(--snow-color) 1px, transparent 2px);
    }
    @keyframes prism-weather-rain {
      0%, 17% { opacity: 0; transform: translate(var(--rain-from-x, 22px), calc(var(--rain-from-y, -126px) + var(--rain-impact-y, 0px))) skewX(-10deg); }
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
  // Runs inside a worker; it must not reference anything outside its own body.
  function rainWorker() {
    const scale = .7;
    const frameMs = 1000 / 30;
    let gl, canvas, texture, vertices, count = 0;
    let drops = [], width = 0, height = 0, dpr = 1;
    let frame, last, nextFrame = 0, clock = 0;
    function program() {
      const shaders = [
        [gl.VERTEX_SHADER, `#version 300 es
          in vec2 position; in vec2 uv; in float opacity;
          out vec2 point; out float alpha;
          void main() { gl_Position = vec4(position, 0.0, 1.0); point = uv; alpha = opacity; }`],
        [gl.FRAGMENT_SHADER, `#version 300 es
          precision mediump float;
          uniform sampler2D atlas; in vec2 point; in float alpha; out vec4 color;
          void main() { color = texture(atlas, point) * alpha; }`],
      ];
      const linked = gl.createProgram();
      for (const [type, source] of shaders) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(linked, shader);
      }
      for (const [index, name] of ['position', 'uv', 'opacity'].entries()) gl.bindAttribLocation(linked, index, name);
      gl.linkProgram(linked);
      if (!gl.getProgramParameter(linked, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(linked));
      gl.useProgram(linked);
    }
    // Cell 0 is the falling line with its glint, cell 1 the splash; both follow the CSS drop gradients.
    function atlas({ rain, glint }) {
      const image = new OffscreenCanvas(64, 96);
      const context = image.getContext('2d');
      const radial = (radius, start, color) => {
        const gradient = context.createRadialGradient(0, 0, 0, 0, 0, radius);
        gradient.addColorStop(start, color);
        gradient.addColorStop(1, 'transparent');
        return gradient;
      };
      const spot = (x, y, scaleX, scaleY, radius, start, color) => {
        context.save();
        context.translate(x, y);
        context.scale(scaleX, scaleY);
        context.fillStyle = radial(radius, start, color);
        context.fillRect(-radius, -radius, 2 * radius, 2 * radius);
        context.restore();
      };
      const line = context.createLinearGradient(0, 1, 0, 95);
      line.addColorStop(0, 'transparent');
      line.addColorStop(.38, rain + '52');
      line.addColorStop(.72, rain + 'a3');
      line.addColorStop(.94, rain);
      line.addColorStop(1, 'transparent');
      context.beginPath();
      context.ellipse(16, 48, 15, 47, 0, 0, Math.PI * 2);
      context.fillStyle = line;
      context.fill();
      spot(16, 85, 10, 8, 1, .25, glint);
      for (const [x, y, radius] of [[36, 35, 2.2], [43, 9, 2.3], [54, 26, 2.2], [60, 46, 2.1]]) {
        spot(x, y, 1, 2.7, radius, 0, rain);
      }
      spot(48, 86, 11, 8, 1, 0, rain);
      if (texture) gl.deleteTexture(texture);
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
    function quad(x, y, w, h, cell, opacity, skew = 0) {
      const left = 2 * x / width - 1, right = 2 * (x + w) / width - 1;
      const top = 1 - 2 * y / height, bottom = 1 - 2 * (y + h) / height;
      const u0 = (cell * 32 + .5) / 64, u1 = ((cell + 1) * 32 - .5) / 64;
      const shift = 2 * skew / width;
      vertices.set([
        left + shift, top, u0, 0, opacity, left, bottom, u0, 1, opacity, right + shift, top, u1, 0, opacity,
        right + shift, top, u1, 0, opacity, left, bottom, u0, 1, opacity, right, bottom, u1, 1, opacity,
      ], count);
      count += 30;
    }
    function render() {
      if (!texture || !vertices || width < 1 || height < 1) return;
      count = 0;
      // Drops fall at half the CSS speed so 30 fps stays smooth; splashes keep their CSS duration.
      for (const drop of drops) {
        const t = ((clock + drop.phase) % (drop.period * 1.5)) / drop.period;
        const floor = height - drop.impact;
        if (t > .17 && t < 1.18) {
          const fall = 1 - Math.min(1, t - .17);
          quad(drop.x + 48 * fall, floor - drop.size - (height + 24 - drop.impact) * fall, 2, drop.size, 0,
            drop.intensity * Math.min(1, (t - .17) / .24), drop.size * .176);
        }
        if (t > 1.17 && t < 1.37) {
          const k = (t - 1.17) / .2;
          const w = 22 * (.1 + .95 * k), h = 11 * (.2 + .58 * Math.sin(k * Math.PI));
          quad(drop.x - w / 2, floor - h - 1, w, h, 1, drop.intensity * (t < 1.2 ? (t - 1.17) / .03 : (1.37 - t) / .17));
        }
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices, 0, count);
      gl.drawArrays(gl.TRIANGLES, 0, count / 5);
    }
    function tick(time) {
      frame = requestAnimationFrame(tick);
      if (time < nextFrame - 1) return;
      nextFrame = time + frameMs - (nextFrame ? Math.min(2, Math.max(0, time - nextFrame)) : 0);
      clock += Math.min(100, time - (last ?? time));
      last = time;
      render();
    }
    function resize() {
      canvas.width = Math.max(1, Math.round(width * dpr * scale));
      canvas.height = Math.max(1, Math.round(height * dpr * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    self.onmessage = ({ data }) => {
      try {
        if (data.canvas) {
          canvas = data.canvas;
          gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false });
          if (!gl) throw Error('WebGL2 is unavailable.');
          program();
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
          for (const [index, size, offset] of [[0, 2, 0], [1, 2, 8], [2, 1, 16]]) {
            gl.enableVertexAttribArray(index);
            gl.vertexAttribPointer(index, size, gl.FLOAT, false, 20, offset);
          }
          gl.clearColor(0, 0, 0, 0);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        }
        if (data.colors) atlas(data.colors);
        if (data.drops) {
          ({ drops, width, height, dpr } = data);
          vertices = new Float32Array(drops.length * 60);
          gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
          resize();
        }
        if (data.active === true && frame === undefined) frame = requestAnimationFrame(tick);
        if (data.active === false && frame !== undefined) {
          cancelAnimationFrame(frame);
          frame = last = undefined;
        }
        if (frame === undefined) render();
      } catch (error) {
        postMessage({ error: String(error?.message ?? error) });
      }
    };
  }
  function addSnowflakes(layer, background) {
    const count = background ? 24 : 16;
    for (let index = 0; index < count; index++) {
      const flake = document.createElement('span');
      const size = 2.4 + (index * 13 % 7) * (background ? .54 : .35);
      const period = background ? 10500 + (index * 1237) % 7500 : 5250 + (index * 733) % 4200;
      const sway = (index % 2 === 0 ? 1 : -1) * (5 + (index * 11) % (background ? 15 : 9));
      const drift = (index * 17) % (background ? 41 : 25) - (background ? 20 : 12);
      const stagger = (index * 17 % 13 - 6) / 8;
      flake.setAttribute('data-weather-flake', '');
      flake.style.setProperty('--x', 4 + (index + .5 + stagger) * 92 / count + '%');
      flake.style.setProperty('--distance', size + 'px');
      flake.style.setProperty('--period', period + 'ms');
      flake.style.setProperty('--delay', -(index * 2749 + 1733) % period + 'ms');
      flake.style.setProperty('--intensity', .48 + (index * 19 % 39) / 100);
      flake.style.setProperty('--snow-sway', sway + 'px');
      flake.style.setProperty('--snow-drift', drift + 'px');
      layer.append(flake);
    }
  }
  function addParticles(layer, mode, background) {
    const rain = mode === 'rain';
    const kind = rain ? 'drop' : 'firefly';
    const count = rain ? 18 : 15;
    const positions = background ? Array.from({ length: count }, (_, index) => {
      const period = rain ? 3550 + (index * 389) % 2100 : 6900 + (index * 829) % 6250;
      const distance = rain ? 19 + (index * 7) % 12 : 9 + (index * 23) % 33;
      return [2 + index * 96 / count + (index * 17 % 4), 9 + (index * 19) % 83,
        period, (index * 1759 + 251) % period, distance, .46 + (index * 17 % 34) / 100];
    }) : rain ? rainDrops : fireflies;
    for (const [x, y, period, delay, distance, intensity] of positions) {
      const node = document.createElement('span');
      node.setAttribute('data-weather-' + kind, '');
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
      let scope = 'composer';
      let surface, backgroundMount, fullWindow;
      let rainBand;
      let sceneControl, scopeControl;
      let lastDust = -Infinity;
      let idle = false;
      let rainCanvas;
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

      function syncMotion(active = !document.hidden && document.hasFocus()) {
        layer?.toggleAttribute('data-active', active);
        layer?.toggleAttribute('data-idle', idle);
        if (!active) animation?.cancel();
        syncRainCanvas();
      }

      function syncRainCanvas() {
        if (!rainCanvas || !layer.isConnected) return;
        const style = getComputedStyle(layer);
        const colors = { rain: style.getPropertyValue('--rain-color').trim(), glint: style.getPropertyValue('--rain-glint').trim() };
        const tint = colors.rain + colors.glint;
        if (tint !== rainCanvas.tint) {
          rainCanvas.tint = tint;
          rainCanvas.worker.postMessage({ colors });
        }
        const active = layer.hasAttribute('data-active') && !idle && !reducedMotion.matches &&
          !document.documentElement.matches(stillMotion) && layer.checkVisibility();
        if (active !== rainCanvas.active) {
          rainCanvas.active = active;
          rainCanvas.worker.postMessage({ active });
        }
      }

      function startRainCanvas() {
        const source = URL.createObjectURL(new Blob([`(${rainWorker})()`], { type: 'text/javascript' }));
        let worker;
        try {
          worker = new Worker(source);
        } catch {
          return;
        } finally {
          URL.revokeObjectURL(source);
        }
        const canvas = document.createElement('canvas');
        canvas.setAttribute('data-weather-canvas', '');
        const watcher = new MutationObserver(syncRainCanvas);
        rainCanvas = { worker, canvas, watcher };
        worker.onmessage = ({ data }) => { if (data.error) stopRainCanvas(); };
        worker.onerror = stopRainCanvas;
        layer.setAttribute('data-weather-gl', '');
        layer.prepend(canvas);
        const offscreen = canvas.transferControlToOffscreen();
        worker.postMessage({ canvas: offscreen }, [offscreen]);
        watcher.observe(document.documentElement, {
          attributes: true, attributeFilter: ['data-ag-cs-theme', 'data-ag-cs-motion', 'data-ag-cs-perf-mode'],
        });
        watcher.observe(document.body, {
          attributes: true, attributeFilter: ['data-has-browser-hole', 'data-has-drawer-browser-hole'],
        });
        reducedMotion.addEventListener('change', syncRainCanvas, { signal: events.signal });
      }

      // Falls back to the CSS drops when the worker cannot render.
      function stopRainCanvas() {
        if (!rainCanvas) return;
        rainCanvas.worker.terminate();
        rainCanvas.watcher.disconnect();
        rainCanvas.canvas.remove();
        layer?.removeAttribute('data-weather-gl');
        rainCanvas = undefined;
      }

      function positionRainColumns(bounds) {
        if (bounds.width < 1) return;
        const chat = surface?.isConnected ? surface.getBoundingClientRect() : bounds;
        const left = Math.max(0, Math.round(chat.left - bounds.left));
        const right = Math.min(bounds.width, Math.round(chat.right - bounds.left));
        if (right <= left) return;
        const band = `${bounds.width}:${left}:${right}`;
        if (band === rainBand) return;
        rainBand = band;

        // Two thirds of the drops fall within the middle half of the chat area.
        const drops = layer.querySelectorAll('[data-weather-drop]');
        const columnCount = drops.length;
        const sideCount = columnCount / 6;
        const centreCount = columnCount - sideCount * 2;
        const centreStart = left + (right - left) / 4;
        const centreEnd = right - (right - left) / 4;
        for (const [index, drop] of Array.from(drops).entries()) {
          let x;
          if (index < sideCount) {
            x = centreStart * (index + .55) / sideCount;
          } else if (index >= columnCount - sideCount) {
            x = centreEnd + (bounds.width - centreEnd) * (index - columnCount + sideCount + .45) / sideCount;
          } else {
            const offset = 2 * (index - sideCount + .5) / centreCount - 1;
            const spread = .5 + offset * (.37 + .13 * offset ** 2);
            x = centreStart + (centreEnd - centreStart) * spread;
          }
          drop.style.setProperty('--x', 100 * x / bounds.width + '%');
        }
      }
      function positionRainImpacts(bounds) {
        positionRainColumns(bounds);
        const composer = host?.isConnected ? host.getBoundingClientRect() : null;
        const impact = composer && composer.top > bounds.top && composer.top < bounds.bottom &&
          composer.height > 1 ? Math.round(bounds.bottom - composer.top) : 0;
        const drops = layer.querySelectorAll('[data-weather-drop]');
        for (const drop of drops) {
          const x = bounds.left + bounds.width * parseFloat(drop.style.getPropertyValue('--x')) / 100;
          // Rounded corners leave the outer edge open for drops to reach the window floor.
          const value = impact && x >= composer.left + 16 && x <= composer.right - 16 ? impact + 'px' : '';
          if (drop.style.getPropertyValue('--rain-impact-y') !== value) {
            if (value) drop.style.setProperty('--rain-impact-y', value);
            else drop.style.removeProperty('--rain-impact-y');
          }
        }
        rainCanvas?.worker.postMessage({
          width: bounds.width, height: bounds.height, dpr: devicePixelRatio,
          drops: Array.from(drops, drop => {
            const value = name => parseFloat(drop.style.getPropertyValue(name));
            return {
              x: bounds.width * value('--x') / 100, impact: parseFloat(getComputedStyle(drop).bottom),
              period: value('--period'), phase: -value('--delay'), size: value('--distance'), intensity: value('--intensity'),
            };
          }),
        });
      }
      function observeBackground() {
        if (!observer || scope !== 'background') return;
        observer.disconnect();
        if (!layer?.isConnected) return;
        observer.observe(layer);
        if (scene === 'rain' && surface?.isConnected) observer.observe(surface);
        if (scene === 'rain' && host?.isConnected) {
          observer.observe(host);
          const footer = host.closest('[data-thread-scroll-footer]');
          if (footer) observer.observe(footer);
        }
        schedulePosition();
      }
      function position() {
        positionFrame = undefined;
        if (scope === 'background') {
          if (!layer?.isConnected) return;
          const bounds = layer.getBoundingClientRect();
          layer.style.setProperty('--weather-height', bounds.height + 'px');
          if (scene === 'rain') positionRainImpacts(bounds);
          return;
        }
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
          if (!layer?.hasAttribute('data-active') || document.documentElement.matches(stillMotion)) return;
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
        if (!layer) return;
        if (scope === 'background') {
          const parent = fullWindow ? surface?.closest('[data-app-shell-frame]') : null;
          const next = parent || surface?.closest('[data-app-shell-main-surface]') || surface;
          if (backgroundMount === next && layer.parentElement === next) return;
          backgroundMount?.removeAttribute('data-prism-weather-mount');
          backgroundMount = next;
          if (next?.isConnected) {
            next.setAttribute('data-prism-weather-mount', '');
            next.append(layer);
            layer.hidden = false;
            syncMotion();
          } else layer.remove();
          observeBackground();
          return;
        }
        observer.disconnect();
        const parent = host?.closest('[data-codex-composer-root]');
        if (!parent?.isConnected) {
          layer.remove();
          return;
        }
        // Share the pet stage's positioning root and stay outside the clipping shell.
        parent.append(layer);
        observer.observe(host);
        observer.observe(parent);
        schedulePosition();
        syncMotion();
      }
      function configure(config) {
        const next = config.weatherScene;
        const nextScope = config.weatherScope === 'background' ? 'background' : 'composer';
        fullWindow = config.fullWindow;
        if (sceneControl) syncControl(sceneControl, scenes, next);
        if (scopeControl) syncControl(scopeControl, scopes, nextScope, next === 'off');
        if (next === scene && nextScope === scope) {
          if (scope === 'background') {
            mount();
            syncMotion();
          }
          return;
        }
        if (layer) {
          events.abort();
          syncMotion(false);
          cancelAnimationFrame(positionFrame);
          cancelAnimationFrame(dustFrame);
          positionFrame = dustFrame = undefined;
          observer?.disconnect();
          stopRainCanvas();
          backgroundMount?.removeAttribute('data-prism-weather-mount');
          layer.remove();
          style.remove();
          layer = dust = style = events = observer = animation = backgroundMount = rainBand = undefined;
        }
        scene = next;
        scope = nextScope;
        if (scene === 'off') return;

        const background = scope === 'background';
        style = document.createElement('style');
        style.textContent = css;
        document.head.append(style);
        layer = document.createElement('div');
        layer.dataset.prismWinter = scene;
        layer.toggleAttribute('data-weather-background', background);
        layer.setAttribute('aria-hidden', 'true');
        layer.hidden = true;
        events = new AbortController();
        const options = { signal: events.signal };
        window.addEventListener('focus', () => syncMotion(), options);
        window.addEventListener('blur', () => syncMotion(false), options);
        document.addEventListener('visibilitychange', () => syncMotion(), options);
        if (background) {
          if (scene !== 'fireflies') observer = new ResizeObserver(schedulePosition);
        } else {
          observer = new ResizeObserver(schedulePosition);
          window.addEventListener('resize', schedulePosition, options);
          document.addEventListener('scroll', onScroll, { ...options, capture: true, passive: true });
        }
        if (scene === 'snow') {
          addSnowflakes(layer, background);
          if (!background) {
            dust = document.createElement('span');
            dust.setAttribute('data-snow-dust', '');
            layer.append(dust);
            document.addEventListener('input', onInput, { ...options, passive: true });
          }
        } else addParticles(layer, scene, background);
        if (background && scene === 'rain' && typeof OffscreenCanvas === 'function') startRainCanvas();
        mount();
      }
      function syncControl(control, values, value, hidden = false) {
        control.row.hidden = hidden;
        for (const [index, button] of control.buttons.entries()) {
          const selected = values[index] === value;
          button.setAttribute('aria-pressed', String(selected));
          button.toggleAttribute('data-pressed', selected);
        }
      }
      function mountRow(control, key, values, labels, saveConfig) {
        if (!control?.row.isConnected) {
          const row = document.createElement('div');
          row.dataset.agCsRow = key;
          const layout = document.createElement('div');
          layout.className = 'py-2';
          if (key === 'weatherScope') {
            layout.style.paddingBlock = '3px 9px';
            layout.style.paddingInlineStart = '24px';
          }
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
          const buttons = values.map(option => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'ag-cs-seg-btn';
            button.dataset.agCsKey = key;
            button.dataset.agCsVal = JSON.stringify(option);
            button.addEventListener('click', () => void saveConfig({ [key]: option }));
            group.append(button);
            return button;
          });
          action.append(group);
          layout.append(text, action);
          row.append(layout);
          control = { row, buttons, group, title, detail };
        }
        const [title, detail, ...choices] = labels;
        control.title.textContent = title;
        control.detail.textContent = detail;
        control.detail.hidden = !detail;
        control.group.setAttribute('aria-label', title);
        for (const [index, button] of control.buttons.entries()) button.textContent = choices[index];
        return control;
      }
      return {
        configure,
        mountOption(container, lang, saveConfig) {
          const anchor = container.querySelector('[data-ag-cs-group="interaction"] [data-ag-cs-row="typingEffects"]');
          if (!anchor) return;
          sceneControl = mountRow(sceneControl, 'weatherScene', scenes, copy[lang] ?? copy.en, saveConfig);
          if (!sceneControl.row.isConnected) anchor.after(sceneControl.row);
          const [title, ...choices] = scopeCopy[lang] ?? scopeCopy.en;
          scopeControl = mountRow(scopeControl, 'weatherScope', scopes, [title, '', ...choices], saveConfig);
          if (scopeControl.row.parentElement !== sceneControl.row) sceneControl.row.append(scopeControl.row);
          scopeControl.group.setAttribute('aria-label', sceneControl.title.textContent + ' · ' + title);
          syncControl(sceneControl, scenes, scene);
          syncControl(scopeControl, scopes, scope, scene === 'off');
        },
        setHost(next, nextSurface) {
          const hostChanged = host !== next;
          const surfaceChanged = surface !== nextSurface;
          host = next;
          surface = nextSurface;
          if (scope === 'background') {
            if (surfaceChanged) mount();
            if (hostChanged || surfaceChanged) observeBackground();
          } else if (hostChanged) mount();
        },
        setIdle(next) {
          if (idle === next) return;
          idle = next;
          if (layer) syncMotion();
        },
        destroy() { configure({ weatherScene: 'off' }); },
      };
    },
  };
})();
