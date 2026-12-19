/* SPDX-License-Identifier: GPL-3.0-only */
(() => {
  const root = globalThis;
  const layerSelector = '#ag-prism-wallpaper-root';
  const mediaSelector = '.ag-prism-wp-media';
  const attribute = 'data-prism-codex-wallpaper-swap';
  let pending;

  function release() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.listeners.abort();
    pending.cover.remove();
    document.documentElement.removeAttribute(attribute);
    pending = null;
  }

  function copyStyle(from, to, properties) {
    const style = getComputedStyle(from);
    for (const property of properties.split(' ')) to.style.setProperty(property, style.getPropertyValue(property));
  }

  function capture() {
    const state = root.__agPrismWallpaper?.getState();
    const layer = document.querySelector(layerSelector);
    const media = layer?.querySelector(mediaSelector);
    if (!state?.enabled || !media || !layer.checkVisibility({ visibilityProperty: true })) return;
    const width = media.videoWidth || media.naturalWidth;
    const height = media.videoHeight || media.naturalHeight;
    if (!width || !height || (media.tagName === 'VIDEO' && media.readyState < 2)) return;

    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1920 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    try { canvas.getContext('2d').drawImage(media, 0, 0, canvas.width, canvas.height); }
    catch { return; }

    const cover = document.createElement('div');
    cover.setAttribute('aria-hidden', 'true');
    cover.setAttribute(attribute, '');
    copyStyle(layer, cover, 'position top right bottom left z-index background-color overflow border-radius --prism-wallpaper-tint-width');
    cover.style.pointerEvents = 'none';
    copyStyle(media, canvas, 'position top right bottom left width height object-fit object-position opacity filter transform');
    cover.append(canvas);
    for (const child of layer.querySelectorAll('.ag-prism-wp-dim, .prism-wallpaper-edge')) {
      const overlay = document.createElement('div');
      copyStyle(child, overlay, 'position top right bottom left width height background-color mask-image backdrop-filter opacity');
      cover.append(overlay);
    }
    release();
    layer.before(cover);
    document.documentElement.setAttribute(attribute, '');
    pending = {
      cover, listeners: new AbortController(), timer: setTimeout(release, 2500),
      revision: state.rev, time: media.currentTime || 0, media: null,
    };
  }

  function sync(config) {
    if (!pending) return;
    if (!config.enabled || !config.mediaUrl) return release();
    const media = document.querySelector(layerSelector)?.querySelector(mediaSelector);
    if (!media || pending.media === media) return;
    pending.media = media;
    const handoff = pending;
    const options = { once: true, signal: handoff.listeners.signal };
    const finish = () => { if (pending === handoff) release(); };
    media.addEventListener('error', finish, options);
    if (media.tagName !== 'VIDEO') {
      void media.decode().then(finish, finish);
      return;
    }
    const ready = () => {
      const seek = handoff.revision === config.rev && handoff.time > 0 && handoff.time < media.duration;
      if (seek) {
        media.addEventListener('seeked', finish, options);
        media.currentTime = handoff.time;
      } else if (media.readyState >= 2) finish();
      else media.addEventListener('loadeddata', finish, options);
    };
    if (media.readyState >= 1) ready();
    else media.addEventListener('loadedmetadata', ready, options);
  }

  root.__codexPrismWallpaperSwap = { capture, sync };
})();
