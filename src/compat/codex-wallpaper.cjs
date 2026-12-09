// SPDX-License-Identifier: GPL-3.0-only
(() => {
  const root = globalThis;
  const storage = 'prism-for-codex.wallpaper';
  const defaults = {
    enabled: false, opacity: 0.48, blurPx: 3, dimOverlay: 0.15, convOverlay: 0.35, fit: 'cover', pauseOnBlur: true,
    useWallpaperAccent: false, fullWindow: true, idlePauseMinutes: 3, weatherScene: 'snow', weatherScope: 'composer',
  };
  const validIdleMinutes = value => Number.isInteger(value) && value >= 1 && value <= 15;
  const idleLabels = {
    en: ['Pause video when idle', 'min'],
    'zh-CN': ['闲置多久后暂停视频', '分钟'],
    'zh-TW': ['閒置多久後暫停影片', '分鐘'],
    ja: ['操作がないとき動画を一時停止', '分'],
    ko: ['유휴 상태일 때 동영상 일시 정지', '분'],
    es: ['Pausar el vídeo tras un periodo de inactividad', 'min'],
    fr: ['Mettre la vidéo en pause après une période d’inactivité', 'min'],
    de: ['Video bei Inaktivität pausieren', 'Min.'],
    tr: ['Boştayken videoyu duraklat', 'dk.'],
  };
  const formats = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
    avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm',
  };
  const persistedKeys = new Set(Object.keys(defaults));
  const decodeFailure = 'invalid-magic-bytes';
  const clearedMedia = { blob: null, name: '', mediaType: '', rev: 0, hue: null };
  const edgeBlurLabels = {
    en: 'Edge blur', 'zh-CN': '边缘模糊', 'zh-TW': '邊緣模糊', ja: '縁のぼかし', ko: '가장자리 흐림',
    es: 'Desenfoque de bordes', fr: 'Flou des bords', de: 'Randunschärfe', tr: 'Kenar bulanıklığı',
  };
  const skinLabels = {
    en: ['Use colors from the image', 'Cover the entire window'],
    'zh-CN': ['从壁纸图片取色', '覆盖全窗'],
    'zh-TW': ['從桌布圖片取色', '覆蓋全視窗'],
    ja: ['壁紙画像から色を抽出', 'ウィンドウ全体に表示'],
    ko: ['배경 이미지에서 색상 추출', '창 전체에 배경 표시'],
    es: ['Usar colores de la imagen', 'Cubrir toda la ventana'],
    fr: ['Utiliser les couleurs de l’image', 'Couvrir toute la fenêtre'],
    de: ['Farben aus dem Bild verwenden', 'Das gesamte Fenster bedecken'],
    tr: ['Görselden renk al', 'Tüm pencereyi kapla'],
  };
  const scopeDescriptions = {
    en: 'Extend the appearance to the sidebar, title bar, and empty workspace tabs.',
    'zh-CN': '让当前外观延伸到侧栏、标题栏和侧边工作区的空白新标签页。',
    'zh-TW': '讓目前的外觀延伸到側欄、標題列和側邊工作區的空白新分頁。',
    ja: '現在の外観をサイドバー、タイトルバー、ワークスペースの空のタブにも適用します。',
    ko: '현재 테마를 사이드바, 제목 표시줄, 작업 공간의 빈 탭에도 적용합니다.',
    es: 'Extiende el aspecto a la barra lateral, la barra de título y las pestañas vacías del espacio de trabajo.',
    fr: 'Étend l’apparence à la barre latérale, à la barre de titre et aux onglets vides de l’espace de travail.',
    de: 'Überträgt das Design auf die Seitenleiste, die Titelleiste und leere Arbeitsbereich-Tabs.',
    tr: 'Görünümü kenar çubuğuna, başlık çubuğuna ve boş çalışma alanı sekmelerine uygular.',
  };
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
  const savedMediaLabels = {
    en: ['Wallpaper off · Saved locally', 'Remove saved wallpaper', 'Turn off wallpaper'],
    'zh-CN': ['已关闭 · 已记住', '移除已保存壁纸', '关闭壁纸'],
    'zh-TW': ['已關閉 · 已記住', '移除已儲存桌布', '關閉桌布'],
    ja: ['壁紙はオフ · 保存済み', '保存済みの壁紙を削除', '壁紙をオフにする'],
    ko: ['배경화면 꺼짐 · 저장됨', '저장한 배경화면 삭제', '배경화면 끄기'],
    es: ['Fondo desactivado · Guardado', 'Eliminar fondo guardado', 'Desactivar fondo'],
    fr: ['Fond désactivé · Enregistré', 'Supprimer le fond enregistré', 'Désactiver le fond'],
    de: ['Hintergrund aus · Gespeichert', 'Gespeicherten Hintergrund entfernen', 'Hintergrund ausschalten'],
    tr: ['Duvar kağıdı kapalı · Kaydedildi', 'Kayıtlı duvar kağıdını kaldır', 'Duvar kağıdını kapat'],
  };
  const wallpaperDescriptions = {
    en: 'Local images and looping, muted MP4/WebM. The power-saving mode pauses video while Codex is responding.',
    'zh-CN': '支持本地图片及静音循环的 MP4/WebM 视频。极速省电模式会在 Codex 回答时暂停视频。',
    'zh-TW': '支援本機圖片及靜音循環的 MP4/WebM 影片。極速省電模式會在 Codex 回覆時暫停影片。',
    ja: 'ローカル画像と無音ループ再生の MP4/WebM に対応。省電力モードでは Codex の応答中に動画を一時停止します。',
    ko: '로컬 이미지와 무음 반복 재생 MP4/WebM을 지원합니다. 절전 모드에서는 Codex가 응답하는 동안 동영상이 일시 정지됩니다.',
    es: 'Imágenes locales y vídeo MP4/WebM en bucle y sin sonido. El modo de ahorro pausa el vídeo mientras Codex responde.',
    fr: 'Images locales et vidéos MP4/WebM en boucle et sans son. Le mode économie suspend la vidéo pendant les réponses de Codex.',
    de: 'Lokale Bilder und stumme MP4/WebM-Videos in Schleife. Im Energiesparmodus pausiert das Video, während Codex antwortet.',
    tr: 'Yerel görseller ve sessiz döngüde MP4/WebM video. Güç tasarrufu modu, Codex yanıt verirken videoyu duraklatır.',
  };
  const uiStyles = `
    [data-prism-codex-surface] > #ag-prism-wallpaper-root { position: absolute; background: var(--prism-wallpaper-base, var(--prism-content)); }
    :is([data-prism-wallpaper-frame], [data-prism-codex-surface="conversation"]) { --prism-wallpaper-chat-scrim: var(--ag-prism-wp-conv-scrim, 52%); }
    html[data-prism-codex][data-ag-cs-theme="light"] { --prism-wallpaper-base: color-mix(in srgb, var(--prism-content) 65%, #85909e); }
    html[data-prism-codex][data-ag-cs-theme="light"] :is([data-prism-wallpaper-frame], [data-prism-codex-surface="conversation"]) {
      --prism-wallpaper-chat-setting: var(--ag-prism-wp-conv-scrim, 66%);
      --prism-wallpaper-chat-scrim: calc(var(--prism-wallpaper-chat-setting) *
        (.64 + .36 * (var(--prism-wallpaper-chat-setting) / 100%)));
    }
    html[data-prism-codex][data-ag-cs-theme="light"]:is([data-ag-prism-wallpaper="on"], [data-prism-codex-wallpaper-swap]) {
      & [data-prism-wallpaper-frame] > :is(#ag-prism-wallpaper-root, [data-prism-codex-wallpaper-swap])::after {
        content: ""; position: absolute; inset: 0 auto 0 0; width: var(--prism-wallpaper-tint-width, 0px);
        background-color: color-mix(in srgb, var(--prism-side) 56%, transparent);
      }
      & :is([data-prism-wallpaper-frame] [data-sidebar-navigation-root], [data-prism-codex-surface="conversation"] [data-app-action-timeline-scroll]) .text-codex-description {
        color: var(--prism-secondary);
      }
    }
    [data-prism-codex-surface="conversation"]:not([data-prism-wallpaper-frame]) >
      :is(#ag-prism-wallpaper-root, [data-prism-codex-wallpaper-swap])::after {
      content: ""; position: absolute; inset: 0;
      background: color-mix(in srgb, var(--prism-content) var(--prism-wallpaper-chat-scrim), transparent);
    }
    #ag-prism-wallpaper-root {
      --prism-wallpaper-edge-filter: var(--ag-prism-wp-filter);
      --prism-wallpaper-edge-tint: calc(var(--ag-prism-wp-blur) / 48px);
      --prism-wallpaper-sidebar-width: 0px;
    }
    [data-prism-wallpaper-frame] > #ag-prism-wallpaper-root {
      --prism-wallpaper-sidebar-width: var(--prism-wallpaper-measured-sidebar, var(--app-shell-left-panel-width, 0px));
      --prism-wallpaper-sidebar-filter: blur(min(30px, calc(2.5 * var(--ag-prism-wp-blur))));
      --prism-wallpaper-sidebar-tint: min(.65, calc(var(--ag-prism-wp-blur) / 28px));
    }
    #ag-prism-wallpaper-root .ag-prism-wp-media { inset: 0; width: 100%; height: 100%; filter: none; }
    html[data-prism-codex][data-ag-cs-theme="light"] #ag-prism-wallpaper-root .ag-prism-wp-dim {
      background: rgb(82 91 104 / calc(var(--ag-prism-wp-dim, .45) * .55));
    }
    .prism-wallpaper-edge {
      position: absolute; pointer-events: none;
      backdrop-filter: var(--prism-wallpaper-edge-filter);
    }
    html:not([data-ag-cs-perf-mode="quality"]) #ag-prism-wallpaper-root video ~ .prism-wallpaper-edge {
      backdrop-filter: none;
      background: var(--prism-content);
      opacity: var(--prism-wallpaper-edge-tint);
    }
    html:not([data-ag-cs-perf-mode="quality"]) #ag-prism-wallpaper-root video ~ .prism-wallpaper-edge[data-edge="left"] {
      opacity: var(--prism-wallpaper-sidebar-tint, var(--prism-wallpaper-edge-tint));
    }
    .prism-wallpaper-edge:is([data-edge="top"], [data-edge="bottom"]) {
      inset-inline: 0; height: clamp(20px, 7%, 70px);
    }
    .prism-wallpaper-edge[data-edge="top"] {
      top: 0; mask-image: linear-gradient(to bottom, #000, transparent);
    }
    .prism-wallpaper-edge[data-edge="bottom"] {
      bottom: 0; mask-image: linear-gradient(to top, #000, transparent);
    }
    .prism-wallpaper-edge:is([data-edge="left"], [data-edge="right"]) {
      inset-block: 0; width: clamp(32px, 8%, 100px);
    }
    .prism-wallpaper-edge[data-edge="left"] {
      left: 0; width: min(100%, max(clamp(32px, 8%, 100px), calc(var(--prism-wallpaper-sidebar-width) + 42px)));
      mask-image: linear-gradient(to right, #000 min(var(--prism-wallpaper-sidebar-width), 95%), transparent);
      backdrop-filter: var(--prism-wallpaper-sidebar-filter, var(--prism-wallpaper-edge-filter));
    }
    .prism-wallpaper-edge[data-edge="right"] { right: 0; mask-image: linear-gradient(to left, #000, transparent); }
    html[data-prism-codex][data-prism-wallpaper-accent] { --prism-accent: hsl(var(--prism-wallpaper-hue) 65% 72%); }
    html[data-prism-codex][data-ag-cs-theme="light"][data-prism-wallpaper-accent] {
      --prism-accent: hsl(var(--prism-wallpaper-hue) 68% 33%);
    }
    html[data-prism-wallpaper-accent] #prism-codex-settings {
      --settings-selected: color-mix(in srgb, var(--prism-accent) 28%, var(--settings-control));
      --settings-selected-ink: var(--foreground);
    }
    :where([data-prism-wallpaper-frame]) { position: relative; }
    [data-prism-wallpaper-frame] { isolation: isolate; }
    html[data-prism-codex]:not([data-ag-prism-wallpaper="on"], [data-prism-codex-wallpaper-swap]) [data-prism-wallpaper-frame] {
      background: var(--prism-ambient-left) bottom / 100% 32% no-repeat,
        var(--prism-ambient-right) bottom / 100% 32% no-repeat, var(--prism-content) !important;
    }
    html[data-prism-codex-wallpaper-swap] #ag-prism-wallpaper-root { transition: none; }
    [data-prism-wallpaper-frame] > #ag-prism-wallpaper-root {
      position: absolute; border-radius: inherit; background: var(--prism-wallpaper-base, var(--prism-content));
    }
    html[data-prism-codex] [data-prism-wallpaper-frame] [data-prism-workspace-new-tab-backing] { background: transparent !important; }
    html[data-prism-codex] [data-prism-wallpaper-frame] [data-prism-workspace-new-tab-backing]
      [data-app-shell-tab-panel-controller="right"][data-tab-id^="workspace-new-tab:"] [data-new-tab-scroll-root] {
      background: var(--prism-workspace-new-tab-fill, transparent) !important;
    }
    html[data-prism-codex]:is([data-ag-prism-wallpaper="on"], [data-prism-codex-wallpaper-swap]) [data-prism-wallpaper-frame]
      [data-prism-workspace-new-tab-backing] {
      --prism-workspace-new-tab-fill: linear-gradient(to bottom,
        color-mix(in srgb, var(--prism-content) 22%, transparent),
        color-mix(in srgb, var(--prism-content) 38%, transparent));
    }
    html[data-prism-codex]:is([data-ag-prism-wallpaper="on"], [data-prism-codex-wallpaper-swap]) [data-prism-wallpaper-frame] :is(
      [data-app-shell-surface-backing], [data-app-shell-workspace], [data-app-shell-main-content-layout],
      [data-app-shell-main-surface], [data-includes-composer]
    ):not([data-prism-codex-surface="conversation"]) {
      background: transparent !important;
    }
    html[data-prism-codex]:is([data-ag-prism-wallpaper="on"], [data-prism-codex-wallpaper-swap]) [data-prism-wallpaper-frame]
      [data-app-shell-main-surface] [class~="electron:before:bg-surface"]::before {
      background: transparent !important;
    }
    html[data-prism-codex]:is([data-ag-prism-wallpaper="on"], [data-prism-codex-wallpaper-swap]) [data-prism-wallpaper-frame] [data-prism-codex-surface="conversation"] {
      background: linear-gradient(to bottom,
        color-mix(in srgb, var(--prism-content) calc(var(--prism-wallpaper-chat-scrim) * .65), transparent),
        color-mix(in srgb, var(--prism-content) var(--prism-wallpaper-chat-scrim), transparent) 72%) !important;
    }
    /* Codex scrolls the transcript behind its titlebar and paints a separate fade over it.
       A class selector inside an unanchored :has() restyles the whole shell on every host class change. */
    html[data-prism-codex]:is([data-ag-prism-wallpaper="on"], [data-prism-codex-wallpaper-swap]) [data-app-shell-main-content-layout]
      [class~="opacity-(--app-shell-content-fade-opacity,1)"] ~ [data-prism-codex-surface="conversation"],
    html[data-prism-codex]:is([data-ag-prism-wallpaper="on"], [data-prism-codex-wallpaper-swap]) [data-app-shell-main-content-layout]
      [class~="opacity-(--app-shell-content-fade-opacity,1)"] ~ * [data-prism-codex-surface="conversation"] {
      --prism-wallpaper-titlebar-overlap: max(0px, calc(
        var(--app-shell-header-height, var(--height-toolbar, 46px)) - var(--app-shell-main-content-frame-top-offset, 0px)
      ));
    }
    html[data-prism-codex]:is([data-ag-prism-wallpaper="on"], [data-prism-codex-wallpaper-swap]) [data-app-shell-main-content-layout]
      [class~="opacity-(--app-shell-content-fade-opacity,1)"]:has(~ [data-prism-codex-surface="conversation"], ~ * [data-prism-codex-surface="conversation"]) {
      background-image: none;
    }
    html[data-prism-codex]:is([data-ag-prism-wallpaper="on"], [data-prism-codex-wallpaper-swap]) [data-prism-codex-surface="conversation"]
      [data-app-action-timeline-scroll]:has([data-thread-user-message-navigation-content]) {
      clip-path: inset(var(--prism-wallpaper-titlebar-overlap) 0 0);
    }
    html[data-prism-codex]:not([data-ag-prism-wallpaper="on"], [data-prism-codex-wallpaper-swap]) [data-prism-wallpaper-frame] [data-prism-codex-surface="conversation"] {
      background: transparent !important;
    }
    html[data-prism-codex] [data-prism-wallpaper-frame]
      :is(.app-shell-left-panel, [data-slate-sidebar-content], [data-sidebar-navigation-root]) { background: transparent !important; }
    html[data-prism-codex] [data-prism-wallpaper-frame] [data-app-shell-page-sidebar] {
      --prism-wallpaper-sidebar: color-mix(in srgb, var(--prism-side) 91%, var(--prism-accent));
      background: linear-gradient(to right,
        color-mix(in srgb, var(--prism-wallpaper-sidebar) 92%, transparent),
        color-mix(in srgb, var(--prism-wallpaper-sidebar) 84%, transparent) 58%,
        color-mix(in srgb, var(--prism-wallpaper-sidebar) 68%, transparent)) !important;
    }
    #prism-codex-settings .prism-wallpaper-options {
      display: flex; flex-wrap: wrap; gap: 6px 16px;
    }
    #prism-codex-settings .prism-wallpaper-options label {
      display: inline-flex; align-items: center; min-height: 28px; gap: 7px;
      color: var(--secondary-foreground); cursor: pointer;
    }
    #prism-codex-settings .prism-wallpaper-options input { margin: 0; accent-color: var(--primary); }
    #prism-codex-settings .prism-window-scope > label { cursor: pointer; }
    #prism-codex-settings .prism-window-scope input {
      position: absolute; inset: 0; width: 100%; height: 100%;
      margin: 0; opacity: 0; cursor: pointer;
    }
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
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-power-btn {
      min-height: 32px;
      padding: 4px 12px;
      border: 0;
      border-radius: 8px;
      background: var(--wp-accent-fill);
      color: var(--foreground);
      font-weight: 650;
    }
    #prism-codex-settings #ag-cs-settings-sec .ag-prism-wp-power-btn:is(:hover, :active) {
      background: var(--wp-accent-hover);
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
      overflow-wrap: anywhere;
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
        result.weatherScene = root.__codexPrismWinter.scene(request.result);
        if (result.mediaType === 'image' && !Object.hasOwn(request.result, 'hue')) result.hue = undefined;
        if (change) {
          result = change(result);
          result.weatherScene = root.__codexPrismWinter.scene(result);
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

  function wallpaperHue(image) {
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const buckets = Array.from({ length: 24 }, () => ({ weight: 0, offset: 0 }));
    for (let i = 0; i < pixels.length; i += 4) {
      const [red, green, blue, alpha] = pixels.subarray(i, i + 4);
      const high = Math.max(red, green, blue);
      const low = Math.min(red, green, blue);
      const chroma = high - low;
      if (alpha < 128 || chroma < 24 || high < 40 || low > 218) continue;
      let sector = (red - green) / chroma + 4;
      if (high === red) sector = (green - blue) / chroma;
      else if (high === green) sector = (blue - red) / chroma + 2;
      const hue = (sector * 60 + 360) % 360;
      const index = Math.round(hue / 15) % buckets.length;
      const weight = chroma * alpha;
      buckets[index].weight += weight;
      buckets[index].offset += ((hue - index * 15 + 540) % 360 - 180) * weight;
    }
    const strongest = buckets.reduce((best, bucket) => bucket.weight > best.weight ? bucket : best);
    if (strongest.weight === 0) return null;
    return (Math.round(buckets.indexOf(strongest) * 15 + strongest.offset / strongest.weight) + 360) % 360;
  }

  function inspectMedia(blob, mediaType) {
    const video = mediaType === 'video';
    const probe = document.createElement(video ? 'video' : 'img');
    const url = URL.createObjectURL(blob);
    return new Promise(resolve => {
      const timeout = setTimeout(() => finish(false), 10000);
      function finish(ok) {
        clearTimeout(timeout);
        probe.onloadedmetadata = probe.onload = probe.onerror = null;
        let hue = null;
        if (ok && !video) {
          try { hue = wallpaperHue(probe); } catch {}
        }
        probe.removeAttribute('src');
        if (video) probe.load();
        URL.revokeObjectURL(url);
        resolve({ ok, hue });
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
    const winter = root.__codexPrismWinter.create();
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
    const lifetime = new AbortController();
    const events = new BroadcastChannel(storage);
    const database = openStore();
    let surface;
    let frame;
    let workspaceBacking;
    let sidebar, tintSurface;
    const sidebarWidth = '--prism-wallpaper-measured-sidebar';
    const tintWidth = '--prism-wallpaper-tint-width';
    const sidebarSize = new ResizeObserver(entries => {
      if (!frame) return;
      const entry = entries.find(item => item.target === sidebar);
      if (entry) frame.style.setProperty(sidebarWidth, `${entry.borderBoxSize[0]?.inlineSize ?? sidebar.offsetWidth}px`);
      const nav = frame.querySelector('[data-sidebar-navigation-root], [data-app-shell-left-panel-appearance]');
      const bounds = frame.getBoundingClientRect();
      const seam = Math.min(tintSurface?.getBoundingClientRect().left, nav?.getBoundingClientRect().right) - bounds.left;
      const tint = nav?.checkVisibility() && seam > 0 && seam < bounds.width ? seam : 0;
      frame.style.setProperty(tintWidth, `${tint}px`);
    });
    const workspaceSelection = new MutationObserver(records => {
      if (records.some(({ target }) => target.closest(
        '[data-app-shell-tab-strip-controller="right"], [data-app-shell-tab-panel-controller="right"]',
      ))) syncWorkspace();
    });
    let answering = false;
    let backgroundTask = false;
    let idleSince = Date.now();
    let idleTimer;
    let idlePaused = false;
    let config = defaults;
    const controls = new Map();
    let samplingRevision;
    let url = '';
    let revision = 0;
    let destroyed = false;
    let pending;
    let idleControl;
    database.catch(() => {});
    function syncIdleTimer() {
      clearTimeout(idleTimer);
      idleTimer = undefined;
      const active = (url && config.mediaType === 'video' || config.weatherScene !== 'off') && !answering && !backgroundTask;
      const remaining = idleSince + config.idlePauseMinutes * 60_000 - Date.now();
      const next = active && remaining <= 0;
      if (active && !next) idleTimer = setTimeout(syncIdleTimer, remaining);
      if (idlePaused === next) return;
      idlePaused = next;
      winter.setIdle(next);
      client.syncVideoPlayback();
    }

    function recordActivity(event) {
      if (!event.isTrusted) return;
      idleSince = Date.now();
      if (idleTimer === undefined) syncIdleTimer();
    }

    function syncIdleControl() {
      if (!idleControl) return;
      const { input, value, unit } = idleControl;
      input.value = String(config.idlePauseMinutes);
      value.textContent = `${input.value} ${unit}`;
      input.setAttribute('aria-valuetext', value.textContent);
    }

    function mountIdleControl(container, lang) {
      const grid = container.querySelector('.ag-prism-wp-sliders');
      if (!grid) return;
      const [label, unit] = idleLabels[lang] || idleLabels.en;
      if (idleControl?.grid !== grid) {
        const item = document.createElement('label');
        item.className = 'ag-prism-wp-slider-item';
        const heading = document.createElement('span');
        heading.className = 'ag-prism-wp-slider-head';
        const title = document.createElement('span');
        const value = document.createElement('span');
        value.className = 'ag-prism-wp-slider-val';
        value.setAttribute('aria-hidden', 'true');
        const input = document.createElement('input');
        Object.assign(input, { type: 'range', min: '1', max: '15', step: '1' });
        input.className = 'ag-prism-wp-range';
        input.dataset.testid = 'prism-wp-idle-pause';
        input.addEventListener('input', () => {
          value.textContent = `${input.value} ${idleControl.unit}`;
          input.setAttribute('aria-valuetext', value.textContent);
        });
        input.addEventListener('change', async () => {
          const result = await bridge.saveConfig({ idlePauseMinutes: input.valueAsNumber });
          if (!result.ok) syncIdleControl();
        });
        heading.append(title, value);
        item.append(heading, input);
        grid.append(item);
        idleControl = { grid, input, title, value, unit };
      }
      idleControl.unit = unit;
      idleControl.title.textContent = label;
      idleControl.input.setAttribute('aria-label', label);
      syncIdleControl();
    }

    function syncWorkspace() {
      // @host-compat: the tab panel and its opaque backing are separate native elements.
      const selected = frame?.querySelector('[data-app-shell-tab-strip-controller="right"] [role="tab"][aria-selected="true"]');
      const id = selected?.closest('[data-app-shell-tab-controller="right"]')?.dataset.tabId;
      const panel = id?.startsWith('workspace-new-tab:') ? frame.querySelector(
        `[data-app-shell-tab-panel-controller="right"][data-tab-id="${CSS.escape(id)}"]`,
      ) : null;
      const next = panel?.querySelector('[data-new-tab-scroll-root]') &&
        panel.parentElement?.parentElement?.matches('[data-app-shell-tabs]') ? panel.parentElement : null;
      if (next === workspaceBacking) return;
      workspaceBacking?.removeAttribute('data-prism-workspace-new-tab-backing');
      workspaceBacking = next;
      workspaceBacking?.setAttribute('data-prism-workspace-new-tab-backing', '');
    }
    function syncFrame() {
      const next = !destroyed && config.fullWindow ? surface?.closest('[data-app-shell-frame]') ||
        document.querySelector('[data-app-shell-frame]') || document.body : null;
      const frameChanged = frame !== next;
      if (frameChanged) {
        workspaceSelection.disconnect();
        if (next) workspaceSelection.observe(next, {
          subtree: true, attributes: true, attributeFilter: ['aria-selected', 'data-tab-id'],
        });
        frame?.removeAttribute('data-prism-wallpaper-frame');
        frame?.style.removeProperty(sidebarWidth);
        frame?.style.removeProperty(tintWidth);
        frame = next;
        frame?.setAttribute('data-prism-wallpaper-frame', '');
        document.documentElement.toggleAttribute('data-prism-window-scope', Boolean(frame));
      }
      syncWorkspace();
      const nextSidebar = frame?.querySelector('[data-app-shell-page-sidebar]');
      if (!frameChanged && nextSidebar === sidebar && surface === tintSurface) return;
      sidebarSize.disconnect();
      sidebar = nextSidebar;
      tintSurface = surface;
      frame?.style.removeProperty(sidebarWidth);
      frame?.style.removeProperty(tintWidth);
      for (const node of new Set([frame, sidebar, frame && tintSurface])) {
        if (node) sidebarSize.observe(node, { box: 'border-box' });
      }
    }

    function syncAccents() {
      const html = document.documentElement;
      const hasHue = Boolean(url && config.useWallpaperAccent && Number.isFinite(config.hue));
      html.toggleAttribute('data-prism-wallpaper-accent', hasHue);
      if (hasHue) html.style.setProperty('--prism-wallpaper-hue', String(config.hue));
      else html.style.removeProperty('--prism-wallpaper-hue');
    }
    function syncOptions() {
      for (const [name, { input, track }] of controls) {
        input.checked = Boolean(config[name]);
        if (track) track.dataset.switchOn = input.checked ? '1' : '0';
      }
    }
    function mountOption(anchor, name, labelText, description) {
      if (!anchor) return;
      let control = controls.get(name);
      if (!control || control.anchor !== anchor) {
        const wrapper = document.createElement('div');
        const label = document.createElement('label');
        const input = document.createElement('input');
        const text = document.createElement('span');
        input.type = 'checkbox';
        input.name = name;
        input.addEventListener('change', async () => {
          const result = await bridge.saveConfig({ [name]: input.checked });
          if (!result.ok) syncOptions();
        });
        let track;
        let detail;
        if (description) {
          wrapper.className = 'prism-window-scope';
          wrapper.dataset.agCsRow = name;
          label.className = 'py-2';
          const copy = document.createElement('span');
          copy.className = 'flex-1';
          const title = document.createElement('span');
          title.className = 'ag-cs-settings-title-line';
          text.dataset.k = 't';
          detail = document.createElement('span');
          detail.dataset.k = 'd';
          title.append(text);
          copy.append(title, detail);
          const action = document.createElement('span');
          action.className = 'shrink-0';
          track = document.createElement('span');
          track.setAttribute('role', 'group');
          track.dataset.uiKind = 'switch';
          const thumb = document.createElement('span');
          thumb.className = 'ag-cs-switch-thumb';
          thumb.setAttribute('aria-hidden', 'true');
          input.setAttribute('role', 'switch');
          track.append(input, thumb);
          action.append(track);
          label.append(copy, action);
        } else {
          wrapper.className = 'prism-wallpaper-options';
          label.append(input, text);
        }
        wrapper.append(label);
        anchor.after(wrapper);
        control = { anchor, input, text, detail, track };
        controls.set(name, control);
      }
      control.text.textContent = labelText;
      if (control.detail) {
        control.detail.textContent = description;
        control.input.setAttribute('aria-label', labelText);
      }
    }
    function sampleSavedImage(blob, rev) {
      if (samplingRevision === rev) return;
      samplingRevision = rev;
      void inspectMedia(blob, 'image').then(({ hue }) => {
        if (!destroyed) void sync(saved => saved.rev === rev && saved.hue === undefined ? { ...saved, hue } : saved);
      });
    }
    async function sync(change) {
      try {
        const { blob, name, ...saved } = await transaction(await database, change);
        if (destroyed) return { ok: false, code: 'bridge-disposed' };
        config = saved;
        if (!validIdleMinutes(config.idlePauseMinutes)) config.idlePauseMinutes = defaults.idlePauseMinutes;
        const previousUrl = url;
        if (!config.enabled || !blob) url = '';
        else if (revision !== config.rev || !url) url = URL.createObjectURL(blob);
        revision = config.rev;
        if (previousUrl !== url) idleSince = Date.now();
        const current = { ...config, mediaPath: name, mediaUrl: url, serverRunning: Boolean(url) };
        syncFrame();
        syncAccents();
        syncOptions();
        syncIdleControl();
        syncIdleTimer();
        client.applyConfig(current);
        winter.configure(current);
        root.__codexPrismWallpaperSwap?.sync(current);
        if (url !== previousUrl && previousUrl) URL.revokeObjectURL(previousUrl);
        if (change) events.postMessage('changed');
        if (url && config.useWallpaperAccent && config.hue === undefined) sampleSavedImage(blob, config.rev);
        return { ok: true, config: current };
      } catch {
        return { ok: false, code: 'local-storage-error' };
      }
    }

    const bridge = {
      localFileOnly: true,
      get pendingName() { return pending?.name; },
      pendingMessage: lang => pendingMessages[lang] ?? pendingMessages.en,
      savedMediaLabels: lang => savedMediaLabels[lang] ?? savedMediaLabels.en,
      description: lang => wallpaperDescriptions[lang] ?? wallpaperDescriptions.en,
      isOnline: () => !destroyed,
      getConfig: () => sync(),
      getMediaBlob: async () => ({ ok: false, code: decodeFailure }),
      async saveConfig(patch) {
        const selected = Object.hasOwn(patch, 'mediaPath') ? pending : null;
        const result = await sync(config => ({
          ...config,
          ...Object.fromEntries(Object.entries(patch).filter(([key]) => persistedKeys.has(key))),
          enabled: Boolean(config.blob && (patch.enabled ?? config.enabled)),
          idlePauseMinutes: validIdleMinutes(patch.idlePauseMinutes) ? patch.idlePauseMinutes : config.idlePauseMinutes,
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
        const { ok, hue } = await inspectMedia(blob, mediaType);
        if (!ok) return { ok: false, code: decodeFailure };
        if (destroyed) return { canceled: true };
        pending = { blob, name: file.name, mediaType, hue };
        return { pending: true };
      },
      dispose() { lifetime.abort(); },
    };
    const client = root.__agPrismWallpaperFactory({
      bridge, scopedSurface: true, uiStyles, getMountPoint: () => frame || surface,
      decorateRoot(layer) {
        for (const edge of ['top', 'bottom', 'left', 'right']) {
          const strip = document.createElement('div');
          strip.className = 'prism-wallpaper-edge';
          strip.dataset.edge = edge;
          layer.append(strip);
        }
      },
      shouldPause: () => idlePaused || motionPreference.matches || !(frame || surface)?.isConnected ||
        (answering && document.documentElement.dataset.agCsPerfMode === 'performance'),
    });
    root.__agPrismWallpaper = client;
    for (const event of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'input']) {
      document.addEventListener(event, recordActivity, { capture: true, passive: true, signal: lifetime.signal });
    }
    events.addEventListener('message', () => void sync());
    motionPreference.addEventListener('change', client.syncVideoPlayback);
    void sync();
    return {
      syncWorkspace,
      setAnswering(next) {
        if (answering === next) return;
        answering = next;
        idleSince = Date.now();
        syncIdleTimer();
        client.syncVideoPlayback();
      },
      setBackgroundTask(next) {
        if (backgroundTask === next) return;
        backgroundTask = next;
        idleSince = Date.now();
        syncIdleTimer();
      },
      setSurface(next, composer) {
        winter.setHost(composer, next);
        if (surface === next) { client.syncVideoPlayback(); return; }
        surface = next;
        syncFrame();
        client.syncMountPoint();
      },
      mountOptions(container, lang) {
        const [accent, scope] = skinLabels[lang] || skinLabels.en;
        const blur = container.querySelector('[data-testid="prism-wp-blur"]');
        if (blur) {
          const label = edgeBlurLabels[lang] || edgeBlurLabels.en;
          blur.setAttribute('aria-label', label);
          blur.parentElement.querySelector('.ag-prism-wp-slider-head span').textContent = label;
        }
        mountOption(container.querySelector('.ag-prism-wp-path-row'), 'useWallpaperAccent', accent);
        mountIdleControl(container, lang);
        const palette = container.querySelector('[data-ag-cs-group="appearance"] [data-ag-cs-row="palette"]');
        winter.mountOption(container, lang, bridge.saveConfig);
        mountOption(palette, 'fullWindow', scope, scopeDescriptions[lang] || scopeDescriptions.en);
        syncOptions();
      },
      reset() {
        pending = undefined;
        return sync(config => ({ ...config, ...defaults }));
      },
      destroy() {
        destroyed = true;
        winter.destroy();
        lifetime.abort();
        clearTimeout(idleTimer);
        events.close();
        motionPreference.removeEventListener('change', client.syncVideoPlayback);
        client.destroy();
        if (root.__agPrismWallpaper === client) delete root.__agPrismWallpaper;
        if (url) URL.revokeObjectURL(url);
        url = '';
        syncFrame();
        syncAccents();
        void database.then(db => db.close(), () => {});
      },
    };
  }

  root.__codexPrismWallpaper = { create };
})();
