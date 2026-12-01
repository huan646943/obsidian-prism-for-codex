/* SPDX-License-Identifier: GPL-3.0-only
 * Added for Prism for Codex on 2026-12-01.
 */
(() => {
  const root = globalThis;
  const storage = 'prism-for-codex.wallpaper';
  const defaults = { enabled: false, opacity: 0.28, blurPx: 4, dimOverlay: 0.45, convOverlay: null, fit: 'cover', pauseOnBlur: true };
  const formats = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
    avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm',
  };
  const persistedKeys = new Set(Object.keys(defaults));
  const decodeFailure = 'invalid-magic-bytes';
  const clearedMedia = { blob: null, name: '', mediaType: '', rev: 0 };
  const pendingMessages = {
    en: 'File selected. Apply to use it as the wallpaper.',
    'zh-CN': '已选择文件，点击「应用」后生效。',
    'zh-TW': '已選取檔案，點擊「套用」後生效。',
    ja: 'ファイルを選択しました。「適用」で壁紙に設定します。',
    ko: '파일을 선택했습니다. 적용을 눌러 배경화면으로 설정하세요.',
    es: 'Archivo seleccionado. Pulsa Aplicar para usarlo como fondo.',
    fr: 'Fichier sélectionné. Cliquez sur Appliquer pour l’utiliser comme fond.',
    de: 'Datei ausgewählt. Klicke auf Anwenden, um sie als Hintergrund zu verwenden.',
    tr: 'Dosya seçildi. Duvar kağıdı olarak kullanmak için Uygula’ya tıklayın.',
  };
  const uiStyles = `
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-card {
      --wp-accent-fill: color-mix(in srgb, var(--primary) 28%, var(--settings-control));
      --wp-accent-hover: color-mix(in srgb, var(--primary) 40%, var(--settings-control));
      gap: 14px;
      border: 0;
      border-radius: 12px;
      background: var(--settings-section);
    }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-path-row { gap: 8px; }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-path-input {
      flex: 1 1 170px;
      box-sizing: border-box;
      height: 32px;
      border: 1px solid var(--prism-edge);
      border-radius: 8px;
      background: var(--background);
      color: var(--foreground);
      text-overflow: ellipsis;
    }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-path-input::placeholder { color: var(--muted-foreground); }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-path-row button {
      box-sizing: border-box;
      min-height: 32px;
      padding: 4px 10px;
      border: 1px solid transparent;
      border-radius: 8px;
      background: var(--settings-control);
      color: var(--foreground);
      box-shadow: none;
      font-weight: 550;
    }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-path-row button:not(:disabled):is(:hover, :active) {
      background: var(--settings-hover);
    }
    #prism-codex-settings #ag-cs-settings-sec [data-testid="prism-wp-apply-btn"]:not(:disabled) {
      background: var(--wp-accent-fill);
      font-weight: 650;
    }
    #prism-codex-settings #ag-cs-settings-sec [data-testid="prism-wp-apply-btn"]:not(:disabled):is(:hover, :active) {
      background: var(--wp-accent-hover);
    }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-path-row button:disabled { opacity: .52; }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-card [data-testid^="prism-wp-fit-"][aria-pressed="true"] {
      background: var(--wp-accent-fill);
      color: var(--foreground);
    }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-sliders {
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
    }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-slider-val,
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-status {
      border: 0;
      background: var(--settings-control);
      color: var(--foreground);
    }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-status[data-tone="pending"] {
      background: var(--wp-accent-fill);
    }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-status[data-tone="error"] {
      background: color-mix(in srgb, #d33943 14%, var(--settings-control));
    }
  `;

  function openStore() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(storage, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('wallpaper');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  function transaction(db, change) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('wallpaper', change ? 'readwrite' : 'readonly');
      const store = tx.objectStore('wallpaper');
      const request = store.get('current');
      let result;
      request.onsuccess = () => {
        result = { ...defaults, ...clearedMedia, ...request.result };
        if (change) {
          result = change(result);
          store.put(result, 'current');
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error);
    });
  }

  function chooseFile(signal) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = Object.keys(formats).map(extension => '.' + extension).join(',');
    input.hidden = true;
    return new Promise(resolve => {
      function finish() {
        const file = input.files?.[0];
        input.remove();
        signal.removeEventListener('abort', finish);
        resolve(file);
      }
      input.addEventListener('change', finish, { once: true });
      input.addEventListener('cancel', finish, { once: true });
      signal.addEventListener('abort', finish, { once: true });
      (document.querySelector('#prism-codex-settings[open]') || document.body).append(input);
      input.click();
    });
  }

  function canDecode(blob, mediaType) {
    const video = mediaType === 'video';
    const probe = document.createElement(video ? 'video' : 'img');
    const url = URL.createObjectURL(blob);
    return new Promise(resolve => {
      const timeout = setTimeout(() => finish(false), 10000);
      function finish(ok) {
        clearTimeout(timeout);
        probe.onloadedmetadata = probe.onload = probe.onerror = null;
        probe.removeAttribute('src');
        if (video) probe.load();
        URL.revokeObjectURL(url);
        resolve(ok);
      }
      if (video) {
        probe.preload = 'metadata';
        probe.onloadedmetadata = () => finish(probe.videoWidth > 0);
      } else probe.onload = () => finish(probe.naturalWidth > 0);
      probe.onerror = () => finish(false);
      probe.src = url;
    });
  }

  function create() {
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
    const lifetime = new AbortController();
    const events = new BroadcastChannel(storage);
    const database = openStore();
    let surface;
    let url = '';
    let revision = 0;
    let destroyed = false;
    let pending;
    database.catch(() => {});

    async function sync(change) {
      try {
        const { blob, name, ...config } = await transaction(await database, change);
        if (destroyed) return { ok: false, code: 'bridge-disposed' };
        const previousUrl = url;
        if (!config.enabled || !blob) url = '';
        else if (revision !== config.rev || !url) url = URL.createObjectURL(blob);
        revision = config.rev;
        const current = { ...config, mediaPath: name, mediaUrl: url, serverRunning: Boolean(url) };
        client.applyConfig(current);
        if (url !== previousUrl && previousUrl) URL.revokeObjectURL(previousUrl);
        if (change) events.postMessage('changed');
        return { ok: true, config: current };
      } catch {
        return { ok: false, code: 'local-storage-error' };
      }
    }

    const bridge = {
      localFileOnly: true,
      get pendingName() { return pending?.name; },
      pendingMessage: lang => pendingMessages[lang] ?? pendingMessages.en,
      isOnline: () => !destroyed,
      getConfig: () => sync(),
      getMediaBlob: async () => ({ ok: false, code: decodeFailure }),
      async saveConfig(patch) {
        const selected = Object.hasOwn(patch, 'mediaPath') ? pending : null;
        const result = await sync(config => ({
          ...config,
          ...Object.fromEntries(Object.entries(patch).filter(([key]) => persistedKeys.has(key))),
          enabled: Boolean(config.blob && (patch.enabled ?? config.enabled)),
          ...(selected && { ...selected, rev: config.rev + 1, enabled: true }),
        }));
        if (result.ok && pending === selected) pending = undefined;
        return result;
      },
      async clearMedia() {
        const result = await sync(config => ({ ...config, ...clearedMedia, rev: config.rev, enabled: false }));
        if (result.ok) pending = undefined;
        return result;
      },
      async pickMedia() {
        const file = await chooseFile(lifetime.signal);
        if (!file || destroyed) return { canceled: true };
        const mime = formats[file.name.split('.').pop().toLowerCase()];
        if (!mime) return { ok: false, code: 'unsupported-extension' };
        const mediaType = mime.startsWith('video/') ? 'video' : 'image';
        const sizeLimit = (mediaType === 'video' ? 512 : 64) * 1024 * 1024;
        if (!file.size) return { ok: false, code: 'empty-file' };
        if (file.size > sizeLimit) return { ok: false, code: 'file-too-large' };
        const blob = file.slice(0, file.size, mime);
        if (!await canDecode(blob, mediaType)) return { ok: false, code: decodeFailure };
        if (destroyed) return { canceled: true };
        pending = { blob, name: file.name, mediaType };
        return { pending: true };
      },
      dispose() { lifetime.abort(); },
    };
    const client = root.__agPrismWallpaperFactory({
      bridge, scopedSurface: true, uiStyles, getMountPoint: () => surface,
      shouldPause: () => motionPreference.matches || !surface?.isConnected ||
        surface.dataset.prismCodexSurface !== 'home',
    });
    root.__agPrismWallpaper = client;
    events.addEventListener('message', () => void sync());
    motionPreference.addEventListener('change', client.syncVideoPlayback);
    void sync();
    return {
      setSurface(next) {
        if (surface === next) { client.syncVideoPlayback(); return; }
        surface = next;
        client.syncMountPoint();
      },
      reset() {
        pending = undefined;
        return sync(config => ({ ...config, ...defaults }));
      },
      destroy() {
        destroyed = true;
        events.close();
        motionPreference.removeEventListener('change', client.syncVideoPlayback);
        client.destroy();
        if (root.__agPrismWallpaper === client) delete root.__agPrismWallpaper;
        if (url) URL.revokeObjectURL(url);
        void database.then(db => db.close(), () => {});
      },
    };
  }

  root.__codexPrismWallpaper = { create };
})();
