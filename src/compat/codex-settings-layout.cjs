// SPDX-License-Identifier: GPL-3.0-only
(() => {
  const titles = {
    en: ['Theme & scope', 'Layout & display', 'Environment', 'Typography', 'Input & navigation', 'Pets & controls', 'Performance', 'Choose wallpaper', 'Picture', 'Playback'],
    'zh-CN': ['主题与范围', '布局与显示', '环境效果', '排版字体', '输入与浏览', '桌宠与控件', '性能', '选择壁纸', '画面', '播放'],
    'zh-TW': ['主題與範圍', '版面與顯示', '環境效果', '排版字型', '輸入與瀏覽', '桌寵與控制項', '效能', '選擇桌布', '畫面', '播放'],
    ja: ['テーマと適用範囲', 'レイアウトと表示', '環境エフェクト', 'フォント', '入力とナビゲーション', 'ペットと操作', 'パフォーマンス', '壁紙の選択', '画像', '再生'],
    ko: ['테마 및 적용 범위', '레이아웃과 표시', '환경 효과', '글꼴', '입력 및 탐색', '펫 및 컨트롤', '성능', '배경화면 선택', '화면', '재생'],
    es: ['Tema y alcance', 'Diseño y visualización', 'Efectos ambientales', 'Tipografía', 'Entrada y navegación', 'Mascotas y controles', 'Rendimiento', 'Elegir fondo', 'Imagen', 'Reproducción'],
    fr: ['Thème et portée', 'Disposition et affichage', 'Effets d’ambiance', 'Typographie', 'Saisie et navigation', 'Compagnons et commandes', 'Performances', 'Choisir un fond', 'Image', 'Lecture'],
    de: ['Design und Geltungsbereich', 'Layout und Anzeige', 'Umgebungseffekte', 'Typografie', 'Eingabe und Navigation', 'Begleiter und Steuerung', 'Leistung', 'Hintergrund wählen', 'Bild', 'Wiedergabe'],
    tr: ['Tema ve kapsam', 'Düzen ve görünüm', 'Ortam efektleri', 'Yazı tipleri', 'Giriş ve gezinme', 'Evcil hayvanlar ve kontroller', 'Performans', 'Duvar kâğıdı seç', 'Görüntü', 'Oynatma'],
  };
  const sections = {
    appearance: [
      [0, ['palette', 'fullWindow', 'lightPreset', 'darkAuraStyle', 'accentTone']],
      [1, ['homeLayout', 'sidebarRestyle', 'sidebarCompact', 'sidebarNavFold', 'logoInk', 'telemetryModule', 'language']],
      [2, ['homeRipple', 'convRipple', 'homeGlow', 'ambientIntensity', 'darkAura']],
      [3, ['chatFont', 'codeFont', 'codeLigatures']],
    ],
    interaction: [
      [4, ['composerRestyle', 'smoothCaret', 'typingEffects', 'weatherScene', 'placeholderStyle', 'scrollBottomMotion']],
      [5, ['mascot', 'effortSliderModule']],
    ],
    modules: [[6, ['performanceMode', 'motionLevel', 'targetFps']]],
  };

  function arrangeRows(container, copy) {
    const rows = new Map([...container.querySelectorAll('[data-ag-cs-row]')].map(row => [row.dataset.agCsRow, row]));
    for (const [group, parts] of Object.entries(sections)) {
      const page = container.querySelector(`[data-ag-cs-group="${group}"]`);
      if (!page) continue;
      page.querySelector(':scope > .ag-cs-settings-subhead')?.remove();
      for (const [index, keys] of parts) {
        let card = page.querySelector(`[data-prism-settings-section="${index}"]`);
        if (!card) {
          const section = document.createElement('section');
          const heading = document.createElement('h3');
          heading.className = 'ag-cs-settings-subhead';
          card = document.createElement('div');
          card.dataset.prismSettingsSection = index;
          card.className = 'ag-cs-settings-card';
          section.append(heading, card);
          page.append(section);
        }
        const heading = card.previousElementSibling;
        if (heading.textContent !== copy[index]) heading.textContent = copy[index];
        let next = card.firstElementChild;
        for (const key of keys) {
          const row = rows.get(key);
          if (!row) continue;
          if (row !== next) card.insertBefore(row, next);
          next = row.nextElementSibling;
        }
      }
    }
    for (const card of container.querySelectorAll('.ag-cs-settings-card:empty:not([data-prism-settings-section])')) card.remove();
  }

  function arrangeWallpaper(container, copy) {
    const card = container.querySelector('[data-testid="prism-wallpaper-card"]');
    if (!card) return;
    const pause = card.querySelector('[data-testid="prism-wp-pause-blur-on"]')?.closest('.ag-prism-wp-row');
    const sliders = card.querySelector('.ag-prism-wp-sliders');
    const accent = card.querySelector('input[name="useWallpaperAccent"]')?.closest('.prism-wallpaper-options');
    if (sliders && accent && sliders.previousElementSibling !== accent) sliders.before(accent);
    const idle = card.querySelector('[data-testid="prism-wp-idle-pause"]')?.closest('.ag-prism-wp-slider-item');
    if (pause && idle && pause.nextElementSibling !== idle) pause.after(idle);
    const anchors = [card.querySelector('.ag-prism-wp-path-row'), accent || sliders, pause];
    for (const [index, anchor] of anchors.entries()) {
      if (!anchor) continue;
      let heading = card.querySelector(`[data-prism-wallpaper-heading="${index}"]`);
      if (!heading) {
        heading = document.createElement('h3');
        heading.className = 'ag-cs-settings-subhead';
        heading.dataset.prismWallpaperHeading = index;
      }
      if (anchor.previousElementSibling !== heading) anchor.before(heading);
      if (heading.textContent !== copy[7 + index]) heading.textContent = copy[7 + index];
    }
  }

  function mountScrollBody(container, groups, footer) {
    if (groups.parentElement.matches('.ag-cs-settings-scroll-body')) return;
    const tablist = container.querySelector('[role="tablist"]');
    if (!tablist) return;
    const body = document.createElement('div');
    body.className = 'ag-cs-settings-scroll-body';
    body.tabIndex = 0;
    groups.before(body);
    body.append(groups, footer);
    const allTab = tablist.querySelector('[data-ag-cs-subtab="all"]');
    if (allTab) tablist.prepend(allTab);
    const tabs = () => [...tablist.querySelectorAll('[role="tab"]')];
    const sync = () => {
      for (const tab of tabs()) tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1;
    };
    sync();
    tablist.addEventListener('click', event => {
      if (!event.target.closest('[role="tab"]')) return;
      queueMicrotask(() => {
        sync();
        body.scrollTop = 0;
      });
    }, true);
    tablist.addEventListener('keydown', event => {
      const options = tabs();
      const current = options.indexOf(event.target);
      if (current < 0) return;
      const length = options.length;
      const next = {
        ArrowLeft: (current + length - 1) % length, ArrowRight: (current + 1) % length,
        Home: 0, End: length - 1,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      options[next].click();
      options[next].focus();
    });
  }

  globalThis.__codexPrismArrangeSettings = (container, lang) => {
    const groups = container.querySelector('.ag-cs-settings-groups');
    const footer = container.querySelector('[data-ag-cs-cfg-footer]');
    if (!groups || !footer) return;
    const copy = titles[lang] ?? titles.en;
    const tab = container.querySelector('[data-ag-cs-subtab="modules"]');
    if (tab && tab.textContent !== copy[6]) tab.textContent = copy[6];
    arrangeRows(container, copy);
    arrangeWallpaper(container, copy);
    mountScrollBody(container, groups, footer);
    const update = container.querySelector('[data-prism-codex-update]');
    if (update) {
      if (update.parentElement.firstElementChild !== update) update.parentElement.prepend(update);
      if (update.nextElementSibling !== footer) update.after(footer);
    }
    for (const group of groups.querySelectorAll('[data-ag-cs-group]')) {
      if (group.querySelector('[data-ag-cs-row], [data-testid="prism-wallpaper-slot"], [data-ag-cs-about]')) continue;
      const emptyTab = container.querySelector(`[data-ag-cs-subtab="${group.dataset.agCsGroup}"]`);
      if (emptyTab?.getAttribute('aria-selected') === 'true') container.querySelector('[data-ag-cs-subtab="appearance"]').click();
      emptyTab?.remove();
      group.remove();
    }
  };
})();
