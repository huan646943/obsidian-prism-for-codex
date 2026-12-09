// SPDX-License-Identifier: GPL-3.0-only
// Worker renderer for the atmosphere scenes; it follows the CSS keyframes in codex-winter.cjs.
(() => {
  // Runs inside a worker; it must not reference anything outside its own body.
  function weatherWorker() {
    const slant = Math.tan(Math.PI / 18);
    let gl, canvas, texture, vertices, count = 0;
    let scene, background, colors, particles = [], width = 0, height = 0, dpr = 1;
    let sprites = [], frame, last, nextFrame = 0, clock = 0;
    const linear = k => k;
    // CSS cubic-bezier(x1, 0, x2, 1); ease-in-out is (.42, .58) and ease-out (0, .58).
    const bezier = (x1, x2) => k => {
      let low = 0, high = 1, u = k;
      for (let step = 0; step < 12; step++) {
        if (3 * u * (1 - u) * ((1 - u) * x1 + u * x2) + u ** 3 < k) low = u;
        else high = u;
        u = (low + high) / 2;
      }
      return u * u * (3 - 2 * u);
    };
    const easeInOut = bezier(.42, .58), easeOut = bezier(0, .58);
    // Interpolates one CSS keyframe track; each point is [offset, ...values].
    function track(points, t, ease) {
      let index = 1;
      while (index < points.length - 1 && t > points[index][0]) index++;
      const [from, ...start] = points[index - 1];
      const [to, ...end] = points[index];
      const k = ease((t - from) / (to - from));
      return start.map((value, item) => value + (end[item] - value) * k);
    }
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
    // Gradients end in the same color at zero alpha so they fade like the CSS ones.
    function radial(context, x, y, scaleX, scaleY, stops) {
      const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (const [offset, color] of stops) gradient.addColorStop(offset, color);
      gradient.addColorStop(1, stops[0][1].slice(0, 7) + '00');
      context.save();
      context.translate(x, y);
      context.scale(scaleX, scaleY);
      context.fillStyle = gradient;
      context.fillRect(-1, -1, 2, 2);
      context.restore();
    }
    // Draws one 2px drop of the given height in CSS pixels, skewed -10deg about its bottom centre.
    function drawDrop(context, size) {
      const { rain, glint } = colors;
      context.translate(2, size + 1);
      context.transform(1, 0, -slant, 1, 0, 0);
      context.translate(-1, -size);
      context.beginPath();
      context.ellipse(1, size / 2, 1, size / 2, 0, 0, Math.PI * 2);
      context.clip();
      const line = context.createLinearGradient(0, 0, 0, size);
      const stops = background
        ? [[0, rain + '00'], [.38, rain + '52'], [.72, rain + 'a3'], [.94, rain], [1, rain + '00']]
        : [[0, rain + '00'], [.1, rain + '00'], [.58, rain + '57'], [.97, rain], [1, rain + '00']];
      for (const [offset, color] of stops) line.addColorStop(offset, color);
      context.fillStyle = line;
      context.fillRect(0, 0, 2, size);
      const [glintWidth, glintHeight, glintBottom, glintStop] = background ? [.75, 2.6, 2.5, .4] : [.65, 2.2, 2.4, .35];
      radial(context, 1.14, size - glintBottom, glintWidth, glintHeight, [[glintStop, glint]]);
    }
    function drawSplash(context) {
      const { rain } = colors;
      for (const [x, y, solid, fade] of [[.13, .35, .6, 1.5], [.35, .09, .75, 1.6], [.69, .26, .7, 1.55], [.88, .46, .6, 1.45]]) {
        radial(context, 22 * x, 11 * y, fade, fade, [[0, rain], [solid / fade, rain]]);
      }
      radial(context, 11, 10.45, 8, 1, [[0, rain]]);
    }
    // Every sprite is drawn at its device-pixel size and mapped 1:1, so it rasterises like the CSS layer.
    function atlas() {
      if (!colors || !particles.length) return;
      const cells = [];
      if (scene === 'rain') {
        for (const [, , , , size] of particles) cells.push([2 + slant * size + 2, size + 2, dpr, context => drawDrop(context, size)]);
        cells.push([22, 11, dpr * 2, drawSplash]);
      } else if (scene === 'snow') {
        cells.push([1, 1, 32, context => radial(context, .5, .5, Math.SQRT1_2, Math.SQRT1_2,
          [[.24, colors.snow], [.45, colors.snow + 'ad'], [.73, colors.snow + '00']])]);
      } else {
        cells.push([1, 1, 32, context => radial(context, .5, .5, .5, .5,
          [[0, colors.firefly], [1 / 6, colors.firefly], [1 / 3, colors.firefly + '94']])]);
      }
      const boxes = cells.map(([w, h, density]) => [Math.ceil(w * density) + 2, Math.ceil(h * density) + 2]);
      const image = new OffscreenCanvas(boxes.reduce((sum, [w]) => sum + w, 0), Math.max(...boxes.map(([, h]) => h)));
      const context = image.getContext('2d');
      let left = 0;
      sprites = cells.map(([w, h, density, draw], index) => {
        const [boxWidth, boxHeight] = boxes[index];
        context.save();
        context.beginPath();
        context.rect(left + 1, 1, boxWidth - 2, boxHeight - 2);
        context.clip();
        context.translate(left + 1, 1);
        context.scale(density, density);
        draw(context);
        context.restore();
        const sprite = [(left + 1) / image.width, 1 / image.height,
          (left + 1 + w * density) / image.width, (1 + h * density) / image.height, w, h];
        left += boxWidth;
        return sprite;
      });
      if (texture) gl.deleteTexture(texture);
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    function quad(x, y, w, h, [u0, v0, u1, v1], opacity) {
      const left = 2 * x / width - 1, right = 2 * (x + w) / width - 1;
      const top = 1 - 2 * y / height, bottom = 1 - 2 * (y + h) / height;
      vertices.set([
        left, top, u0, v0, opacity, left, bottom, u0, v1, opacity, right, top, u1, v0, opacity,
        right, top, u1, v0, opacity, left, bottom, u0, v1, opacity, right, bottom, u1, v1, opacity,
      ], count);
      count += 30;
    }
    function drawRain() {
      const fromX = background ? 48 : 22;
      const splash = sprites.at(-1);
      for (const [index, [x, , period, phase, size, intensity, impact]] of particles.entries()) {
        const t = ((clock + phase) % period) / period;
        const floor = height - impact;
        if (t > .17 && t < .68) {
          const fall = Math.max(0, (.67 - t) / .5);
          const rise = background ? height + 24 - impact : 126;
          const [alpha] = track([[.17, 0], [.29, intensity], [.67, intensity], [.68, 0]], t, linear);
          quad(x + fromX * fall - 1, floor - rise * fall - size - 1, sprites[index][4], sprites[index][5], sprites[index], alpha);
        }
        if (t > .67 && t < .87) {
          const [alpha] = track([[.67, 0], [.7, intensity], [.87, 0]], t, easeOut);
          const [lift, scaleX, scaleY] = track([[.67, 0, .1, .2], [.76, -1, .65, .78], [.87, 0, 1.05, .28]], t, easeOut);
          quad(x - 11 * scaleX, floor + lift - 11 * scaleY, 22 * scaleX, 11 * scaleY, splash, alpha);
        }
      }
    }
    function drawSnow() {
      const from = background ? -height - 5 : -height, to = background ? 4 : -4;
      for (const [x, , period, phase, size, intensity, , sway, drift] of particles) {
        const t = ((clock + phase) % period) / period;
        const [dx, dy] = track([
          [0, 0, from], [.25, sway, from * .75 + to * .25], [.56, drift * .5 - sway * .55, from * .44 + to * .56],
          [.81, drift * .8 + sway * .45, from * .19 + to * .81], [1, drift, to],
        ], t, linear);
        const [alpha] = track([[0, 0], [.16, intensity], [.76, intensity], [1, 0]], t, linear);
        quad(x + dx, height + dy, size, size, sprites[0], alpha);
      }
    }
    function drawFireflies() {
      for (const [x, y, period, phase, distance, intensity] of particles) {
        const t = ((clock + phase) % period) / period;
        const [dx, dy, size] = track([[0, -5, 7, 7.2], [.42, distance, -14, 12], [1, -5, 7, 7.2]], t, easeInOut);
        const [alpha] = track([
          [0, 0], [.22, intensity * .55], [.42, intensity], [.61, .12], [.74, intensity * .7], [1, 0],
        ], t, easeInOut);
        quad(x + dx - size / 2, y + dy - size / 2, size, size, sprites[0], alpha);
      }
    }
    function render() {
      if (!texture || !vertices || width < 1 || height < 1) return;
      count = 0;
      if (scene === 'rain') drawRain();
      else if (scene === 'snow') drawSnow();
      else drawFireflies();
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices, 0, count);
      gl.drawArrays(gl.TRIANGLES, 0, count / 5);
    }
    // Rain keeps the display rate; the slow snow and fireflies draw at 30 fps.
    function tick(time) {
      frame = requestAnimationFrame(tick);
      const frameMs = scene === 'rain' ? 0 : 1000 / 30;
      if (time < nextFrame - 1) return;
      nextFrame = time + frameMs - (nextFrame ? Math.min(2, Math.max(0, time - nextFrame)) : 0);
      clock += Math.min(100, time - (last ?? time));
      last = time;
      render();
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
        if (data.colors) colors = data.colors;
        if (data.particles) {
          ({ scene, background, particles, width, height, dpr } = data);
          // A drop draws its line and splash, so it needs two quads.
          vertices = new Float32Array(particles.length * 60);
          gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
          const density = scene === 'rain' ? dpr : dpr * .7;
          canvas.width = Math.max(1, Math.round(width * density));
          canvas.height = Math.max(1, Math.round(height * density));
          gl.viewport(0, 0, canvas.width, canvas.height);
        }
        if (data.colors || data.particles) atlas();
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
  globalThis.__codexPrismWeatherWorker = weatherWorker;
})();
