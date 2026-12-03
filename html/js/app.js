(function () {
  const Logic = window.DieselLogic;
  const Styles = window.DieselStyles;
  const Engine = window.DieselEngine;
  const inFiveM = typeof window.GetParentResourceName === 'function';
  const STORAGE = 'diesel_crosshair_state_v1';
  const allow = {};
  Styles.STYLES.forEach(function (style) {
    allow[style.id] = true;
  });

  const PAGE_META = {
    dashboard: ['Overview', 'Dashboard'],
    library: ['Styles', 'Crosshair library'],
    customize: ['Editor', 'Customize'],
    images: ['PNG', 'Custom images'],
    presets: ['Share', 'Presets'],
    settings: ['Behavior', 'Settings']
  };
  const REASONS = {
    vehicle: 'Hidden in game while you are in a vehicle',
    swimming: 'Hidden in game while you are swimming',
    dead: 'Hidden in game while you are down',
    paused: 'Hidden in game while the pause menu is open',
    unarmed: 'Hidden in game while you are unarmed',
    aim: 'Hidden in game until you aim',
    menu: 'Hidden in game while another menu is open',
    disabled: 'The crosshair is turned off',
    spectator: 'Hidden in game while you are spectating'
  };
  const SLIDERS = [
    { key: 'size', label: 'Size', min: 4, max: 24, step: 1, hide: function (c) { return c.style === 'image'; } },
    { key: 'thickness', label: 'Thickness', min: 1, max: 12, step: 1, hide: function (c) { return c.style === 'image'; } },
    { key: 'gap', label: 'Spacing', min: 0, max: 30, step: 1, hide: function (c) { return c.style === 'image'; } },
    { key: 'length', label: 'Length', min: 1, max: 40, step: 1, hide: function (c) { return c.style === 'image'; } },
    { key: 'rotation', label: 'Rotation', min: 0, max: 360, step: 1, display: function (v) { return Math.round(v) + '°'; } },
    { key: 'opacity', label: 'Opacity', min: 0, max: 100, step: 1, to: function (v) { return v / 100; }, from: function (v) { return Math.round(v * 100); }, display: function (v) { return Math.round(v * 100) + '%'; } },
    { key: 'dotSize', label: 'Center dot size', min: 1, max: 16, step: 1, hide: function (c) { return c.style === 'image' || (!c.centerDot && c.style !== 'four-dots'); } },
    { key: 'outlineThickness', label: 'Outline thickness', min: 1, max: 8, step: 1, hide: function (c) { return c.style === 'image' || !c.outline; } },
    { key: 'glowStrength', label: 'Glow strength', min: 1, max: 30, step: 1, hide: function (c) { return !c.glow; } },
    { key: 'shadowStrength', label: 'Shadow strength', min: 1, max: 24, step: 1, hide: function (c) { return !c.shadow; } },
    { key: 'imageSize', label: 'Image size', min: 12, max: 180, step: 1, hide: function (c) { return c.style !== 'image'; } }
  ];
  const TOGGLES = [
    { key: 'centerDot', label: 'Center dot', hide: function (c) { return c.style === 'image'; } },
    { key: 'outline', label: 'Outline', hide: function (c) { return c.style === 'image'; } },
    { key: 'glow', label: 'Glow' },
    { key: 'shadow', label: 'Shadow' },
    { key: 'useSeparateColors', label: 'Separate colors', hide: function (c) { return c.style === 'image'; } }
  ];
  const COLOR_FIELDS = [
    { key: 'color', label: 'Color' },
    { key: 'colorArms', label: 'Line color', hide: function (c) { return c.style === 'image' || !c.useSeparateColors; } },
    { key: 'colorShape', label: 'Shape color', hide: function (c) { return c.style === 'image' || !c.useSeparateColors; } },
    { key: 'colorDot', label: 'Dot color', hide: function (c) { return c.style === 'image' || !c.useSeparateColors; } },
    { key: 'colorOutline', label: 'Outline color', hide: function (c) { return c.style === 'image' || !c.outline; } }
  ];
  const SETTINGS = [
    { key: 'enabled', label: 'Enable crosshair', help: 'Master switch for the crosshair on your screen.' },
    { key: 'showOnlyAiming', label: 'Show only while aiming', help: 'Keep it hidden until you hold aim.' },
    { key: 'universal', label: 'Universal crosshair', help: 'One crosshair for every weapon. Turn this off to use category profiles.' },
    { key: 'randomEnabled', label: 'Random crosshair', help: 'Pick a built-in style each time your weapon changes.' },
    { key: 'randomFavorites', label: 'Random from favorites only', help: 'Uses starred library styles when you have at least one.' },
    { key: 'hideVehicle', label: 'Hide in a vehicle', help: 'Hides the crosshair while you drive or ride.' },
    { key: 'hideSwimming', label: 'Hide while swimming', help: 'Hides it in water.' },
    { key: 'hideDead', label: 'Hide while dead', help: 'Hides it when your character is down.' },
    { key: 'hidePaused', label: 'Hide while paused', help: 'Hides it on the pause menu.' },
    { key: 'hideUnarmed', label: 'Hide while unarmed', help: 'Hides it when you have no weapon out. Melee still counts as armed.' },
    { key: 'hideInMenus', label: 'Hide while another menu is open', help: 'Hides it over inventories and other interfaces.' }
  ];
  const SWATCHES = ['#FFFFFF', '#F4F4F4', '#FF6A1A', '#FF3B3B', '#FFE14A', '#3DDC97', '#4CC3FF', '#D56BFF', '#111111'];
  const sliderByKey = {};
  SLIDERS.forEach(function (slider) { sliderByKey[slider.key] = slider; });

  const $ = function (id) { return document.getElementById(id); };
  const app = $('app');
  const hudEl = $('hud');
  const hudCanvas = $('hudCanvas');
  const previewCanvas = $('previewCanvas');
  const stage = $('stage');
  const customizeRoot = $('customizeRoot');
  const settingsRoot = $('settingsRoot');
  const libraryGrid = $('libraryGrid');
  const imageGrid = $('imageGrid');
  const presetList = $('presetList');

  let state = Logic.defaultState();
  let meta = {
    version: '1.0.0',
    command: 'crosshair',
    toggleCommand: 'crosshairtoggle',
    resetCommand: 'crosshairreset',
    openKey: 'F6',
    toggleKey: 'F7'
  };
  let page = 'dashboard';
  let menuOpen = false;
  let booted = false;
  let libraryCategory = 'all';
  let lastHud = null;
  let lastRoll = '';
  let modalHandler = null;
  let saveFlight = false;
  let saveDirty = false;
  const built = { customize: false, settings: false };

  function h(tag, attrs) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        const value = attrs[key];
        if (value == null || value === false) return;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = String(value);
        else node.setAttribute(key, String(value));
      });
    }
    for (let i = 2; i < arguments.length; i += 1) {
      const child = arguments[i];
      if (child == null) continue;
      if (Array.isArray(child)) child.forEach(function (entry) { if (entry != null) node.append(entry); });
      else node.append(child);
    }
    return node;
  }

  function currentProfile() {
    return state.profiles[state.editorTarget] || state.profiles.universal;
  }

  function styleName(cfg) {
    if (!cfg || cfg.style === 'image') return 'Custom image';
    const style = Styles.getStyle(cfg.style);
    return style ? style.name : 'Classic';
  }

  function fitOf(cfg, css) {
    const radius = Engine.reach(cfg);
    if (radius * 2 <= css - 16) return 1;
    return (css - 16) / (radius * 2);
  }

  function toast(message, kind) {
    if (!message) return;
    const stack = $('toasts');
    const node = h('div', { class: 'toast ' + (kind || 'info'), text: message });
    stack.append(node);
    while (stack.children.length > 3) stack.firstElementChild.remove();
    setTimeout(function () { node.remove(); }, 2600);
  }

  async function nui(name, data) {
    if (!inFiveM) return devDispatch(name, data || {});
    try {
      const response = await fetch('https://' + GetParentResourceName() + '/' + name, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify(data || {})
      });
      const text = await response.text();
      if (!text) return { ok: false, error: 'Empty response from the game.' };
      return JSON.parse(text);
    } catch (error) {
      return { ok: false, error: 'The game did not answer. Try again.' };
    }
  }

  function loadDev() {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) return Logic.validateState(JSON.parse(raw), allow);
    } catch (error) { /* keep the default */ }
    return Logic.defaultState();
  }

  function devDispatch(name, data) {
    if (name === 'ready') return { ok: true, state: Logic.clone(state), meta: meta };
    if (name === 'close') return { ok: true };
    if (name === 'save') {
      if (!data || data.rev !== state.rev) return { ok: false, stale: true, state: Logic.clone(state) };
      const validated = Logic.validateState(data.state, allow);
      validated.rev = state.rev;
      state = validated;
      localStorage.setItem(STORAGE, JSON.stringify(state));
      return { ok: true, state: Logic.clone(state) };
    }
    if (name === 'reset') {
      const rev = state.rev + 1;
      state = Logic.defaultState();
      state.rev = rev;
      localStorage.setItem(STORAGE, JSON.stringify(state));
      libraryCategory = 'all';
      return { ok: true, state: Logic.clone(state) };
    }
    if (name === 'reroll') {
      if (!state.randomEnabled) return { ok: false, error: 'Turn on random crosshair first.' };
      const pool = state.randomFavorites && state.favoriteStyles.length
        ? state.favoriteStyles.slice()
        : Styles.STYLES.map(function (style) { return style.id; });
      lastRoll = pool[Math.floor(Math.random() * pool.length)];
      return { ok: true, rolled: lastRoll };
    }
    return { ok: false, error: 'Unknown action.' };
  }

  function updateChrome() {
    const cfg = currentProfile();
    $('metaStyle').textContent = styleName(cfg);
    $('metaColor').textContent = cfg.style === 'image' ? 'Image' : cfg.color;
    $('metaTarget').textContent = Logic.targetLabel(state.editorTarget);
    $('enableSwitch').classList.toggle('on', !!state.enabled);
    $('enableSwitch').setAttribute('aria-checked', state.enabled ? 'true' : 'false');
    $('enableLabel').textContent = state.enabled ? 'On' : 'Off';
    const favored = cfg.style !== 'image' && state.favoriteStyles.indexOf(cfg.style) >= 0;
    $('favStyleBtn').classList.toggle('on', favored);
    $('favStyleBtn').textContent = favored ? 'Favorited' : 'Favorite';
    $('versionLabel').textContent = 'v' + (meta.version || '1.0.0');
    const bits = [];
    bits.push(state.universal ? 'Used for every weapon' : ('Editing ' + Logic.targetLabel(state.editorTarget)));
    if (state.randomEnabled) bits.push(lastRoll ? ('Random in game is ' + (Styles.getStyle(lastRoll) ? Styles.getStyle(lastRoll).name : lastRoll)) : 'Random overrides this in game');
    if (lastHud && lastHud.reason && REASONS[lastHud.reason]) bits.push(REASONS[lastHud.reason]);
    $('previewHint').textContent = bits.join(' · ');
    stage.className = 'stage ' + (state.previewBg || 'dark');
    document.querySelectorAll('#previewBg button').forEach(function (button) {
      button.classList.toggle('active', button.dataset.bg === state.previewBg);
    });
    const targets = [document.getElementById('targetSelect'), document.getElementById('settingsTarget')];
    targets.forEach(function (select) {
      if (select && select.value !== state.editorTarget) select.value = state.editorTarget;
    });
  }

  function drawPreview() {
    const cfg = currentProfile();
    const size = Math.max(180, Math.min(280, (stage.clientWidth || 280) - 24));
    const fit = fitOf(cfg, size);
    const result = Engine.paint(previewCanvas, cfg, size, fit);
    let note = fit < 0.999 ? 'Scaled to fit. In game it keeps its real size.' : 'Actual size';
    if (cfg.style === 'image' && result.imageStatus === 'loading') note = 'Loading image...';
    if (cfg.style === 'image' && result.imageStatus === 'error') note = 'That image failed to load.';
    if (cfg.style === 'image' && result.imageStatus === 'empty') note = 'Choose an image to preview it.';
    $('previewNote').textContent = note;
  }

  function paintHud(cfg) {
    if (!cfg) {
      hudEl.classList.add('hidden');
      return;
    }
    hudEl.classList.remove('hidden');
    Engine.paint(hudCanvas, cfg, 480, 1);
  }

  async function persistNow() {
    if (saveFlight) {
      saveDirty = true;
      return;
    }
    saveFlight = true;
    saveDirty = false;
    const rev = state.rev;
    const payload = Logic.clone(state);
    const res = await nui('save', { rev: rev, state: payload });
    saveFlight = false;
    if (res && res.stale) {
      saveDirty = false;
      applyState(res.state, 'full');
      toast('Crosshair was updated from the game.', 'info');
      return;
    }
    if (res && res.ok === false) {
      toast(res.error || 'Could not save.', 'error');
      if (res.state) applyState(res.state, 'full');
      return;
    }
    if (res && res.ok && res.state && state.rev === rev && !saveDirty) {
      const clamped = Logic.validateState(res.state, allow);
      state.profiles = clamped.profiles;
      state.presets = clamped.presets;
      state.images = clamped.images;
      state.favoriteStyles = clamped.favoriteStyles;
      state.activePresetId = clamped.activePresetId;
      state.rev = clamped.rev;
    }
    if (saveDirty) persistNow();
  }

  function queuePersist() {
    clearTimeout(queuePersist.timer);
    queuePersist.timer = setTimeout(persistNow, 90);
  }

  function flushPersist() {
    clearTimeout(queuePersist.timer);
    return persistNow();
  }

  function applyState(next, mode) {
    state = Logic.validateState(next, allow);
    if (!inFiveM) localStorage.setItem(STORAGE, JSON.stringify(state));
    updateChrome();
    drawPreview();
    syncCustomize();
    syncSettings();
    if (mode !== 'soft') renderPage();
  }

  function showPage(id, skipSave) {
    if (Logic.PAGES.indexOf(id) < 0) id = 'dashboard';
    page = id;
    state.lastPage = id;
    document.querySelectorAll('.page').forEach(function (section) {
      section.classList.toggle('active', section.id === 'page-' + id);
    });
    document.querySelectorAll('.nav-btn').forEach(function (button) {
      button.classList.toggle('active', button.dataset.page === id);
      button.setAttribute('aria-current', button.dataset.page === id ? 'page' : 'false');
    });
    $('pageKicker').textContent = PAGE_META[id][0];
    $('pageTitle').textContent = PAGE_META[id][1];
    renderPage();
    if (!skipSave) queuePersist();
  }

  function renderPage() {
    if (page === 'dashboard') renderDashboard();
    if (page === 'library') renderLibrary();
    if (page === 'customize') syncCustomize();
    if (page === 'images') renderImages();
    if (page === 'presets') renderPresets();
    if (page === 'settings') syncSettings();
  }

  function openMenu() {
    menuOpen = true;
    app.classList.remove('hidden');
    hudEl.classList.add('hidden');
    showPage(state.lastPage || 'dashboard', true);
    updateChrome();
    requestAnimationFrame(drawPreview);
  }

  async function closeMenu(fromGame) {
    await flushPersist();
    menuOpen = false;
    app.classList.add('hidden');
    closeModal();
    if (!fromGame) nui('close');
    if (inFiveM) {
      if (lastHud && lastHud.show && lastHud.crosshair) paintHud(lastHud.crosshair);
      else hudEl.classList.add('hidden');
    } else if (state.enabled) {
      paintHud(Logic.effectiveProfile(state, 'universal'));
    } else {
      hudEl.classList.add('hidden');
    }
  }

  function openModal(options) {
    $('modal').classList.remove('hidden');
    $('modalTitle').textContent = options.title;
    $('modalText').textContent = options.text || '';
    $('modalExtra').replaceChildren();
    if (options.extra) $('modalExtra').append(options.extra);
    $('modalOk').textContent = options.okLabel || 'Confirm';
    $('modalOk').className = 'btn ' + (options.danger ? 'danger' : 'primary');
    $('modalCancel').textContent = options.cancelLabel || 'Cancel';
    modalHandler = options.onOk || null;
    const field = $('modalExtra').querySelector('input, textarea');
    (field || $('modalCancel')).focus();
  }

  function closeModal() {
    $('modal').classList.add('hidden');
    $('modalExtra').replaceChildren();
    modalHandler = null;
  }

  function confirmModal() {
    if (!modalHandler) {
      closeModal();
      return;
    }
    const result = modalHandler();
    if (result && typeof result.then === 'function') {
      result.then(function (keep) { if (keep !== false) closeModal(); });
      return;
    }
    if (result !== false) closeModal();
  }

  function writeProfile(partial) {
    const target = state.editorTarget;
    state.profiles[target] = Logic.validateCrosshair(Object.assign({}, state.profiles[target], partial), allow);
    state.activePresetId = '';
    drawPreview();
    updateChrome();
    queuePersist();
  }

  function equipStyle(id) {
    const style = Styles.getStyle(id);
    if (!style) return;
    const next = Logic.applyStyleDefaults(currentProfile(), style);
    state.profiles[state.editorTarget] = Logic.validateCrosshair(next, allow);
    state.activePresetId = '';
    drawPreview();
    updateChrome();
    if (page === 'library') renderLibrary();
    if (page === 'customize') syncCustomize();
    if (page === 'dashboard') renderDashboard();
    persistNow();
    toast(style.name + ' equipped.', 'success');
  }

  function toggleFavoriteStyle(id) {
    if (!allow[id]) return;
    const index = state.favoriteStyles.indexOf(id);
    if (index >= 0) state.favoriteStyles.splice(index, 1);
    else state.favoriteStyles.push(id);
    updateChrome();
    if (page === 'library') renderLibrary();
    if (page === 'dashboard') renderDashboard();
    persistNow();
    toast(index >= 0 ? 'Removed from favorites.' : 'Added to favorites.', 'success');
  }

  function renderDashboard() {
    const cfg = currentProfile();
    const root = $('page-dashboard');
    const favorites = state.presets.filter(function (preset) { return preset.favorite; }).slice(0, 3);
    root.replaceChildren(
      h('div', { class: 'hero' },
        h('div', null,
          h('span', { class: 'status-pill' + (state.enabled ? ' on' : ''), text: state.enabled ? 'Live' : 'Off' }),
          h('h2', { text: styleName(cfg) }),
          h('p', { text: (state.universal ? 'Universal' : Logic.targetLabel(state.editorTarget)) + ' · ' + (cfg.style === 'image' ? 'custom image' : cfg.color) + ' · ' + Math.round(cfg.opacity * 100) + '% opacity' })
        ),
        h('div', { class: 'hero-actions' },
          h('button', { class: 'btn primary', type: 'button', 'data-action': 'goto', 'data-page': 'library', text: 'Browse styles' }),
          h('button', { class: 'btn ghost', type: 'button', 'data-action': 'surprise', text: 'Surprise me' })
        )
      ),
      h('div', { class: 'stats' },
        stat(Styles.STYLES.length, 'Built-in styles', 'library'),
        stat(state.presets.length, 'Presets', 'presets'),
        stat(state.images.length, 'Images', 'images'),
        stat(state.favoriteStyles.length, 'Favorite styles', 'library')
      ),
      h('div', { class: 'panel' },
        h('h3', { text: 'Quick behavior' }),
        h('div', { class: 'toggles' },
          quick('universal', 'Universal'),
          quick('showOnlyAiming', 'Aim only'),
          quick('randomEnabled', 'Random'),
          quick('hideVehicle', 'Hide in vehicles'),
          quick('hideUnarmed', 'Hide unarmed')
        )
      ),
      h('div', { class: 'panel' },
        h('h3', { text: 'Weapon profiles' }),
        h('div', { class: 'stack', id: 'dashWeapons' })
      ),
      favorites.length ? h('div', { class: 'panel' },
        h('h3', { text: 'Favorite presets' }),
        h('div', { class: 'stack' }, favorites.map(function (preset) {
          return h('div', { class: 'weapon-row' },
            h('b', { text: preset.name }),
            h('button', { class: 'btn ghost', type: 'button', 'data-action': 'load-preset', 'data-id': preset.id, text: 'Load' })
          );
        }))
      ) : null
    );
    const list = $('dashWeapons');
    Logic.TARGETS.forEach(function (target) {
      const profile = state.universal ? state.profiles.universal : state.profiles[target];
      list.append(h('div', { class: 'weapon-row' },
        h('div', null,
          h('b', { text: Logic.targetLabel(target) }),
          h('span', { text: state.universal && target !== 'universal' ? 'Follows universal' : styleName(profile) })
        ),
        h('button', { class: 'btn ghost', type: 'button', 'data-action': 'edit-target', 'data-target': target, text: 'Edit' })
      ));
    });
  }

  function stat(value, label, dest) {
    return h('button', { class: 'stat', type: 'button', 'data-action': 'goto', 'data-page': dest },
      h('b', { text: value }),
      h('span', { text: label })
    );
  }

  function quick(key, label) {
    return h('button', {
      class: 'toggle' + (state[key] ? ' on' : ''),
      type: 'button',
      'data-action': 'setting',
      'data-key': key,
      text: label
    });
  }

  function renderLibrary() {
    const query = $('librarySearch').value || '';
    const styles = Logic.filterStyles(Styles.STYLES, query, libraryCategory, state.favoriteStyles);
    $('libraryCount').textContent = 'Showing ' + styles.length + ' of ' + Styles.STYLES.length;
    libraryGrid.replaceChildren();
    if (!styles.length) {
      libraryGrid.append(h('div', { class: 'empty', text: libraryCategory === 'favorites' ? 'Star a style and it will show up here.' : 'No styles match that search.' }));
      return;
    }
    const equipped = currentProfile().style;
    styles.forEach(function (style) {
      const cfg = Logic.validateCrosshair(Object.assign({}, currentProfile(), style.defaults, {
        style: style.id,
        color: Logic.luminance(currentProfile().color) < 48 ? '#FFFFFF' : currentProfile().color,
        opacity: 1,
        rotation: 0,
        size: 10,
        glow: false,
        imageUrl: '',
        imageId: ''
      }), allow);
      const canvas = h('canvas');
      Engine.paint(canvas, cfg, 112, fitOf(cfg, 112));
      const fav = state.favoriteStyles.indexOf(style.id) >= 0;
      libraryGrid.append(h('article', { class: 'style-card' + (equipped === style.id ? ' selected' : '') },
        h('button', { class: 'style-main', type: 'button', 'data-action': 'select-style', 'data-style': style.id },
          canvas,
          h('span', { class: 'style-name', text: style.name }),
          h('span', { class: 'style-cat', text: style.category })
        ),
        h('button', {
          class: 'star' + (fav ? ' on' : ''),
          type: 'button',
          'data-action': 'fav-style',
          'data-style': style.id,
          'aria-label': (fav ? 'Unfavorite ' : 'Favorite ') + style.name,
          text: fav ? '★' : '☆'
        })
      ));
    });
  }

  function targetOptions(selected) {
    return Logic.TARGETS.map(function (target) {
      const option = h('option', { value: target, text: Logic.targetLabel(target) });
      if (target === selected) option.selected = true;
      return option;
    });
  }

  function buildCustomize() {
    if (built.customize) return;
    built.customize = true;
    const banner = h('div', { class: 'banner', id: 'editBanner' });
    const target = h('label', { class: 'field-label', text: 'Apply changes to' },
      h('select', { class: 'select', id: 'targetSelect' }, targetOptions(state.editorTarget))
    );
    const sliders = h('div', { class: 'control-grid', id: 'sliderGrid' });
    SLIDERS.forEach(function (spec) {
      const value = h('b', { class: 'value', text: '0' });
      const input = h('input', { type: 'range', min: spec.min, max: spec.max, step: spec.step, 'data-key': spec.key });
      sliders.append(h('label', { class: 'slider', 'data-slider': spec.key },
        h('header', null, h('span', { text: spec.label }), value),
        input
      ));
    });
    const toggles = h('div', { class: 'toggles', id: 'toggleRow' });
    TOGGLES.forEach(function (spec) {
      toggles.append(h('button', { class: 'toggle', type: 'button', 'data-toggle': spec.key, text: spec.label }));
    });
    const colors = h('div', { class: 'colors', id: 'colorRows' });
    COLOR_FIELDS.forEach(function (spec) {
      const rgb = hexInputs(spec.key);
      colors.append(h('div', { class: 'color-row', 'data-color-row': spec.key },
        h('header', null, h('span', { text: spec.label }), h('b', { class: 'hex-label' })),
        h('div', { class: 'color-inputs' },
          h('input', { type: 'color', 'data-color': spec.key, 'aria-label': spec.label }),
          h('input', { class: 'hex', maxlength: 7, 'data-hex': spec.key, 'aria-label': spec.label + ' hex', spellcheck: 'false' }),
          rgb[0], rgb[1], rgb[2]
        )
      ));
    });
    const swatches = h('div', { class: 'swatches' });
    SWATCHES.forEach(function (color) {
      swatches.append(h('button', {
        class: 'swatch',
        type: 'button',
        'data-action': 'swatch',
        'data-color': color,
        style: 'background:' + color,
        'aria-label': 'Use ' + color
      }));
    });
    customizeRoot.append(
      banner,
      target,
      h('div', { class: 'panel controls' }, h('h3', { text: 'Shape' }), sliders, toggles),
      h('div', { class: 'panel controls' }, h('h3', { text: 'Color' }), colors, swatches),
      h('div', { class: 'inline-actions' },
        h('button', { class: 'btn ghost', type: 'button', 'data-action': 'reset-profile', text: 'Reset this crosshair' }),
        h('button', { class: 'btn ghost', type: 'button', 'data-action': 'copy-into', text: 'Copy universal here' }),
        h('button', { class: 'btn ghost', type: 'button', 'data-action': 'surprise', text: 'Random style' })
      )
    );
    $('targetSelect').addEventListener('change', onTargetChange);
    customizeRoot.addEventListener('input', onCustomizeInput);
    customizeRoot.addEventListener('click', onCustomizeClick);
  }

  function hexInputs(key) {
    return ['r', 'g', 'b'].map(function (channel) {
      return h('input', { class: 'rgb', type: 'number', min: 0, max: 255, 'data-rgb': key, 'data-channel': channel, 'aria-label': channel.toUpperCase() });
    });
  }

  function syncCustomize() {
    if (!built.customize) return;
    const cfg = currentProfile();
    const banner = $('editBanner');
    if (cfg.style === 'image') {
      banner.hidden = false;
      banner.textContent = state.universal
        ? 'This profile uses a custom image. Size, rotation, opacity, glow, and shadow still apply.'
        : 'Custom image on ' + Logic.targetLabel(state.editorTarget) + '.';
    } else if (state.universal && state.editorTarget !== 'universal') {
      banner.hidden = false;
      banner.textContent = 'Universal is on, so the game is using the universal crosshair. This ' + Logic.targetLabel(state.editorTarget) + ' profile is kept for when you turn universal off.';
    } else if (!state.universal) {
      banner.hidden = false;
      banner.textContent = 'Editing the ' + Logic.targetLabel(state.editorTarget) + ' crosshair.';
    } else {
      banner.hidden = false;
      banner.textContent = 'Editing the universal crosshair used by every weapon.';
    }
    SLIDERS.forEach(function (spec) {
      const wrap = customizeRoot.querySelector('[data-slider="' + spec.key + '"]');
      const input = wrap.querySelector('input');
      const shown = spec.from ? spec.from(cfg[spec.key]) : cfg[spec.key];
      if (document.activeElement !== input) input.value = shown;
      const pct = ((shown - spec.min) / (spec.max - spec.min)) * 100;
      input.style.setProperty('--p', pct + '%');
      wrap.querySelector('.value').textContent = spec.display ? spec.display(cfg[spec.key]) : String(Math.round(cfg[spec.key]));
      wrap.hidden = !!(spec.hide && spec.hide(cfg));
    });
    TOGGLES.forEach(function (spec) {
      const button = customizeRoot.querySelector('[data-toggle="' + spec.key + '"]');
      button.classList.toggle('on', !!cfg[spec.key]);
      button.hidden = !!(spec.hide && spec.hide(cfg));
    });
    COLOR_FIELDS.forEach(function (spec) {
      const row = customizeRoot.querySelector('[data-color-row="' + spec.key + '"]');
      const hex = cfg[spec.key];
      const picker = row.querySelector('input[type="color"]');
      const hexBox = row.querySelector('.hex');
      if (document.activeElement !== picker) picker.value = hex;
      if (document.activeElement !== hexBox) hexBox.value = hex;
      row.querySelector('.hex-label').textContent = hex;
      const rgb = Logic.hexToRgb(hex);
      row.querySelectorAll('.rgb').forEach(function (input) {
        if (document.activeElement !== input) input.value = rgb[input.dataset.channel];
      });
      row.hidden = !!(spec.hide && spec.hide(cfg));
    });
    const copyBtn = customizeRoot.querySelector('[data-action="copy-into"]');
    if (copyBtn) copyBtn.hidden = state.editorTarget === 'universal';
  }

  function onTargetChange(event) {
    if (Logic.TARGETS.indexOf(event.target.value) < 0) return;
    state.editorTarget = event.target.value;
    state.activePresetId = '';
    updateChrome();
    drawPreview();
    syncCustomize();
    if (page === 'settings') syncSettings();
    queuePersist();
  }

  function onCustomizeInput(event) {
    const input = event.target;
    if (input.dataset.key) {
      const spec = sliderByKey[input.dataset.key];
      const raw = Number(input.value);
      writeProfile((function () {
        const partial = {};
        partial[spec.key] = spec.to ? spec.to(raw) : raw;
        return partial;
      })());
      syncCustomize();
      return;
    }
    if (input.dataset.hex) {
      const hex = Logic.normalizeHex(input.value, '');
      input.classList.toggle('invalid', !hex);
      if (!hex) return;
      const partial = {};
      partial[input.dataset.hex] = hex;
      writeProfile(partial);
      syncCustomize();
      return;
    }
    if (input.dataset.rgb) {
      const row = input.closest('.color-row');
      const channels = { r: 0, g: 0, b: 0 };
      row.querySelectorAll('.rgb').forEach(function (box) {
        channels[box.dataset.channel] = box.value;
      });
      const partial = {};
      partial[input.dataset.rgb] = Logic.rgbToHex(channels.r, channels.g, channels.b);
      writeProfile(partial);
      syncCustomize();
      return;
    }
    if (input.dataset.color && event.type === 'input') {
      const partial = {};
      partial[input.dataset.color] = Logic.normalizeHex(input.value, currentProfile().color);
      writeProfile(partial);
      syncCustomize();
    }
  }

  function onCustomizeClick(event) {
    const toggle = event.target.closest('[data-toggle]');
    if (!toggle) return;
    const key = toggle.dataset.toggle;
    const partial = {};
    partial[key] = !currentProfile()[key];
    writeProfile(partial);
    syncCustomize();
  }

  function renderImages() {
    const active = document.activeElement;
    if (active && active.tagName === 'INPUT' && imageGrid.contains(active)) return;
    imageGrid.replaceChildren();
    if (!state.images.length) {
      imageGrid.append(h('div', { class: 'empty', text: 'No custom images yet. Paste a direct HTTPS link above.' }));
      return;
    }
    state.images.forEach(function (image) {
      const img = h('img', { alt: '', src: image.url, referrerpolicy: 'no-referrer' });
      img.dataset.thumb = image.id;
      imageGrid.append(h('article', { class: 'image-card' },
        img,
        h('div', { class: 'row' },
          h('b', { text: image.name }),
          h('button', { class: 'star' + (image.favorite ? ' on' : ''), type: 'button', 'data-action': 'fav-image', 'data-id': image.id, text: image.favorite ? '★' : '☆', 'aria-label': 'Favorite image' })
        ),
        imageSlider(image, 'size', 'Size', image.size, 12, 180),
        imageSlider(image, 'rotation', 'Rotation', image.rotation, 0, 360),
        imageSlider(image, 'opacity', 'Opacity', Math.round(image.opacity * 100), 0, 100),
        h('div', { class: 'row-actions' },
          h('button', { class: 'btn primary', type: 'button', 'data-action': 'use-image', 'data-id': image.id, text: 'Use' }),
          h('button', { class: 'btn danger', type: 'button', 'data-action': 'delete-image', 'data-id': image.id, text: 'Delete' })
        )
      ));
    });
  }

  function imageSlider(image, key, label, value, min, max) {
    const pct = ((value - min) / (max - min)) * 100;
    const input = h('input', { type: 'range', min: min, max: max, step: 1, value: value, 'data-image': image.id, 'data-key': key });
    input.style.setProperty('--p', pct + '%');
    return h('label', { class: 'slider' },
      h('header', null, h('span', { text: label }), h('b', { class: 'value', text: key === 'rotation' ? value + '°' : String(value) })),
      input
    );
  }

  function renderPresets() {
    const query = ($('presetSearch').value || '').trim().toLowerCase();
    const presets = state.presets.filter(function (preset) {
      return !query || preset.name.toLowerCase().indexOf(query) >= 0;
    });
    presetList.replaceChildren();
    if (!presets.length) {
      presetList.append(h('div', { class: 'empty', text: state.presets.length ? 'No presets match that search.' : 'Save the current crosshair and it will show up here. You can export it as JSON for a friend.' }));
      return;
    }
    presets.forEach(function (preset) {
      const canvas = h('canvas');
      const cfg = preset.crosshair;
      Engine.paint(canvas, cfg, 84, fitOf(cfg, 84));
      const active = state.activePresetId === preset.id ? ' · Loaded' : '';
      presetList.append(h('article', { class: 'preset' },
        canvas,
        h('div', { class: 'info' },
          h('b', { text: preset.name }),
          h('small', { text: styleName(preset.crosshair) + active })
        ),
        h('button', { class: 'star' + (preset.favorite ? ' on' : ''), type: 'button', 'data-action': 'fav-preset', 'data-id': preset.id, text: preset.favorite ? '★' : '☆', 'aria-label': 'Favorite preset' }),
        h('div', { class: 'row-actions' },
          h('button', { class: 'btn primary', type: 'button', 'data-action': 'load-preset', 'data-id': preset.id, text: 'Load' }),
          h('button', { class: 'btn ghost', type: 'button', 'data-action': 'rename-preset', 'data-id': preset.id, text: 'Rename' }),
          h('button', { class: 'btn ghost', type: 'button', 'data-action': 'duplicate-preset', 'data-id': preset.id, text: 'Copy' }),
          h('button', { class: 'btn ghost', type: 'button', 'data-action': 'export-preset', 'data-id': preset.id, text: 'Share' }),
          h('button', { class: 'btn danger', type: 'button', 'data-action': 'delete-preset', 'data-id': preset.id, text: 'Delete' })
        )
      ));
    });
  }

  function buildSettings() {
    if (built.settings) return;
    built.settings = true;
    const toggles = h('div', { class: 'stack', id: 'settingToggles' });
    SETTINGS.forEach(function (spec) {
      toggles.append(h('div', { class: 'switch-row' },
        h('div', null, h('strong', { text: spec.label }), h('em', { text: spec.help })),
        h('button', { class: 'switch', type: 'button', 'data-setting': spec.key, role: 'switch', 'aria-label': spec.label })
      ));
    });
    settingsRoot.append(
      h('div', { class: 'panel' }, h('h3', { text: 'Behavior' }), toggles),
      h('div', { class: 'panel' },
        h('h3', { text: 'Weapon categories' }),
        h('p', { class: 'fine', text: 'Turn universal off, then edit a category from Customize. Each category keeps its own crosshair.' }),
        h('label', { class: 'field-label', text: 'Category to edit' },
          h('select', { class: 'select', id: 'settingsTarget' }, targetOptions(state.editorTarget))
        ),
        h('div', { class: 'inline-actions', style: 'margin-top:10px' },
          h('button', { class: 'btn ghost', type: 'button', 'data-action': 'copy-all', text: 'Copy universal to every weapon' }),
          h('button', { class: 'btn ghost', type: 'button', 'data-action': 'reroll', text: 'Reroll random' }),
          h('button', { class: 'btn ghost', type: 'button', 'data-action': 'goto', 'data-page': 'customize', text: 'Open editor' })
        ),
        h('div', { id: 'weaponList', class: 'stack' })
      ),
      h('div', { class: 'panel' },
        h('h3', { text: 'Commands and keys' }),
        h('div', { class: 'keys', id: 'keyList' }),
        h('p', { class: 'fine', text: 'Players can rebind the keys in GTA settings, under Key Bindings, then FiveM. The defaults come from config.lua.' })
      ),
      h('div', { class: 'inline-actions' },
        h('button', { class: 'btn danger', type: 'button', 'data-action': 'reset-all', text: 'Reset everything' })
      )
    );
    $('settingsTarget').addEventListener('change', onTargetChange);
  }

  function syncSettings() {
    if (!built.settings) return;
    SETTINGS.forEach(function (spec) {
      const button = settingsRoot.querySelector('[data-setting="' + spec.key + '"]');
      button.classList.toggle('on', !!state[spec.key]);
      button.setAttribute('aria-checked', state[spec.key] ? 'true' : 'false');
    });
    const list = $('weaponList');
    list.replaceChildren();
    Logic.TARGETS.forEach(function (target) {
      if (target === 'universal') return;
      const profile = state.profiles[target];
      list.append(h('div', { class: 'weapon-row' },
        h('div', null, h('b', { text: Logic.targetLabel(target) }), h('span', { text: styleName(profile) })),
        h('button', { class: 'btn ghost', type: 'button', 'data-action': 'edit-target', 'data-target': target, text: 'Edit' })
      ));
    });
    const keys = $('keyList');
    keys.replaceChildren(
      keyCard('/' + meta.command, 'Open menu'),
      keyCard('/' + meta.toggleCommand, 'Toggle on or off'),
      keyCard('/' + meta.resetCommand, 'Reset to default'),
      keyCard(meta.openKey || 'None', 'Default open key'),
      keyCard(meta.toggleKey || 'None', 'Default toggle key')
    );
  }

  function keyCard(value, label) {
    return h('div', { class: 'key' }, h('b', { text: value }), h('span', { text: label }));
  }

  function findPreset(id) {
    return state.presets.find(function (preset) { return preset.id === id; }) || null;
  }

  function findImage(id) {
    return state.images.find(function (image) { return image.id === id; }) || null;
  }

  function savePresetNamed(name) {
    if (state.presets.length >= Logic.MAX_PRESETS) {
      toast('You can save up to ' + Logic.MAX_PRESETS + ' presets.', 'error');
      return;
    }
    const now = Math.floor(Date.now() / 1000);
    const preset = {
      id: Logic.newId(),
      name: Logic.sanitizeName(name, styleName(currentProfile())),
      favorite: false,
      createdAt: now,
      updatedAt: now,
      crosshair: Logic.clone(currentProfile())
    };
    state.presets.unshift(preset);
    state.activePresetId = preset.id;
    persistNow();
    if (page === 'presets') renderPresets();
    if (page === 'dashboard') renderDashboard();
    toast('Saved “' + preset.name + '”.', 'success');
  }

  function askSavePreset() {
    const input = h('input', { type: 'text', maxlength: 32, value: styleName(currentProfile()), id: 'nameField' });
    openModal({
      title: 'Save preset',
      text: 'This saves the crosshair you are editing right now.',
      okLabel: 'Save',
      extra: input,
      onOk: function () {
        savePresetNamed(input.value);
      }
    });
  }

  function askRename(id) {
    const preset = findPreset(id);
    if (!preset) return;
    const input = h('input', { type: 'text', maxlength: 32, value: preset.name });
    openModal({
      title: 'Rename preset',
      okLabel: 'Rename',
      extra: input,
      onOk: function () {
        preset.name = Logic.sanitizeName(input.value, preset.name);
        preset.updatedAt = Math.floor(Date.now() / 1000);
        persistNow();
        renderPresets();
        toast('Preset renamed.', 'success');
      }
    });
  }

  function duplicatePreset(id) {
    const preset = findPreset(id);
    if (!preset) return;
    if (state.presets.length >= Logic.MAX_PRESETS) {
      toast('You can save up to ' + Logic.MAX_PRESETS + ' presets.', 'error');
      return;
    }
    const now = Math.floor(Date.now() / 1000);
    const copy = Logic.clone(preset);
    copy.id = Logic.newId();
    copy.name = Logic.sanitizeName(preset.name + ' Copy', 'Copy');
    copy.favorite = false;
    copy.createdAt = now;
    copy.updatedAt = now;
    state.presets.unshift(copy);
    persistNow();
    renderPresets();
    toast('Preset duplicated.', 'success');
  }

  function deletePreset(id) {
    const preset = findPreset(id);
    if (!preset) return;
    openModal({
      title: 'Delete preset',
      text: 'Delete “' + preset.name + '”? This cannot be undone.',
      okLabel: 'Delete',
      danger: true,
      onOk: function () {
        state.presets = state.presets.filter(function (item) { return item.id !== id; });
        if (state.activePresetId === id) state.activePresetId = '';
        persistNow();
        renderPresets();
        toast('Preset deleted.', 'success');
      }
    });
  }

  function loadPreset(id) {
    const preset = findPreset(id);
    if (!preset) return;
    state.profiles[state.editorTarget] = Logic.validateCrosshair(preset.crosshair, allow);
    state.activePresetId = id;
    drawPreview();
    updateChrome();
    syncCustomize();
    if (page === 'presets') renderPresets();
    if (page === 'dashboard') renderDashboard();
    persistNow();
    toast('Loaded ' + preset.name + '.', 'success');
  }

  async function sharePreset(id) {
    const preset = findPreset(id);
    if (!preset) return;
    const text = JSON.stringify(Logic.exportPreset(preset), null, 2);
    await showShare('Share “' + preset.name + '”', text, 'diesel-' + preset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.json');
  }

  async function shareAll() {
    const text = JSON.stringify(Logic.exportBundle(state), null, 2);
    await showShare('Export crosshair pack', text, 'diesel-crosshair-pack.json');
  }

  async function showShare(title, text, filename) {
    const box = h('textarea', { class: 'json-box', readonly: 'readonly' });
    box.value = text;
    const copied = await copyText(text);
    openModal({
      title: title,
      text: copied ? 'Copied to the clipboard. You can also select it here or download the file.' : 'Select the JSON below and copy it to share with a friend.',
      okLabel: 'Download',
      cancelLabel: 'Close',
      extra: box,
      onOk: function () {
        downloadText(filename, text);
      }
    });
    box.focus();
    box.select();
  }

  function askImport() {
    const box = h('textarea', { class: 'json-box', placeholder: '{ "format": "diesel_crosshair", "preset": { ... } }' });
    const error = h('p', { class: 'form-error' });
    const replace = h('input', { type: 'checkbox', id: 'importReplace' });
    const settings = h('input', { type: 'checkbox', id: 'importSettings' });
    const extra = h('div', null,
      box,
      h('label', { class: 'check' }, replace, 'Replace my current presets'),
      h('label', { class: 'check' }, settings, 'Also import behavior settings'),
      error
    );
    openModal({
      title: 'Import share code',
      text: 'Paste a preset or a full export from another player.',
      okLabel: 'Import',
      extra: extra,
      onOk: function () {
        const result = Logic.importData(box.value, state, allow, {
          mode: replace.checked ? 'replace' : 'merge',
          includeSettings: settings.checked
        });
        if (!result.ok) {
          error.textContent = result.error;
          return false;
        }
        applyState(result.state, 'full');
        persistNow();
        toast(result.summary, 'success');
      }
    });
  }

  function useImage(id) {
    const image = findImage(id);
    if (!image) return;
    const next = Object.assign({}, currentProfile(), {
      style: 'image',
      imageUrl: image.url,
      imageId: image.id,
      imageSize: image.size,
      rotation: image.rotation,
      opacity: image.opacity
    });
    state.profiles[state.editorTarget] = Logic.validateCrosshair(next, allow);
    state.activePresetId = '';
    drawPreview();
    updateChrome();
    syncCustomize();
    persistNow();
    toast(image.name + ' equipped on ' + Logic.targetLabel(state.editorTarget) + '.', 'success');
  }

  function deleteImage(id) {
    const image = findImage(id);
    if (!image) return;
    openModal({
      title: 'Delete image',
      text: 'Delete “' + image.name + '”? Profiles using it return to the classic crosshair.',
      okLabel: 'Delete',
      danger: true,
      onOk: function () {
        state.images = state.images.filter(function (item) { return item.id !== id; });
        Logic.TARGETS.forEach(function (target) {
          const profile = state.profiles[target];
          if (profile.imageId === id || (profile.style === 'image' && profile.imageUrl === image.url)) {
            profile.style = 'classic';
            profile.imageUrl = '';
            profile.imageId = '';
            state.profiles[target] = Logic.validateCrosshair(profile, allow);
          }
        });
        drawPreview();
        updateChrome();
        renderImages();
        persistNow();
        toast('Image deleted.', 'success');
      }
    });
  }

  function onImageInput(event) {
    const input = event.target;
    if (!input.dataset.image) return;
    const image = findImage(input.dataset.image);
    if (!image) return;
    if (input.dataset.key === 'opacity') image.opacity = Number(input.value) / 100;
    else image[input.dataset.key] = Number(input.value);
    const validated = Logic.validateImageRecord(image);
    if (validated.ok) {
      validated.image.id = image.id;
      Object.assign(image, validated.image);
    }
    Logic.TARGETS.forEach(function (target) {
      const profile = state.profiles[target];
      if (profile.imageId === image.id) {
        profile.imageUrl = image.url;
        profile.imageSize = image.size;
        profile.rotation = image.rotation;
        profile.opacity = image.opacity;
        profile.style = 'image';
        state.profiles[target] = Logic.validateCrosshair(profile, allow);
      }
    });
    const label = input.parentElement.querySelector('.value');
    if (label) {
      label.textContent = input.dataset.key === 'rotation' ? Math.round(image.rotation) + '°' : input.value;
    }
    const pct = ((Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100;
    input.style.setProperty('--p', pct + '%');
    const thumb = imageGrid.querySelector('[data-thumb="' + image.id + '"]');
    if (thumb) {
      thumb.style.transform = 'rotate(' + image.rotation + 'deg)';
      thumb.style.opacity = String(image.opacity);
    }
    drawPreview();
    queuePersist();
  }

  function toggleSetting(key) {
    if (!SETTINGS.some(function (spec) { return spec.key === key; }) && key !== 'enabled') return;
    state[key] = !state[key];
    updateChrome();
    syncSettings();
    syncCustomize();
    if (page === 'dashboard') renderDashboard();
    persistNow();
    if (key === 'randomEnabled' && state.randomEnabled) requestReroll(false);
    if (!inFiveM && !menuOpen) {
      if (state.enabled) paintHud(Logic.effectiveProfile(state, 'universal'));
      else hudEl.classList.add('hidden');
    }
  }

  async function requestReroll(announce) {
    const res = await nui('reroll');
    if (!res || res.ok === false) {
      if (announce !== false) toast((res && res.error) || 'Turn on random crosshair first.', 'error');
      return;
    }
    lastRoll = res.rolled || '';
    updateChrome();
    const style = Styles.getStyle(lastRoll);
    toast('Rolled ' + (style ? style.name : 'a new style') + '.', 'success');
  }

  function copyUniversal(all) {
    const source = Logic.clone(state.profiles.universal);
    if (all) {
      Logic.TARGETS.forEach(function (target) {
        if (target !== 'universal') state.profiles[target] = Logic.clone(source);
      });
    } else if (state.editorTarget !== 'universal') {
      state.profiles[state.editorTarget] = Logic.clone(source);
    } else {
      toast('Choose a weapon category first.', 'info');
      return;
    }
    drawPreview();
    syncCustomize();
    syncSettings();
    persistNow();
    toast(all ? 'Copied the universal crosshair to every weapon.' : 'Copied the universal crosshair here.', 'success');
  }

  function resetProfile() {
    state.profiles[state.editorTarget] = Logic.defaultCrosshair();
    state.activePresetId = '';
    drawPreview();
    updateChrome();
    syncCustomize();
    persistNow();
    toast('This crosshair was reset. Presets and images were kept.', 'success');
  }

  function resetAll() {
    openModal({
      title: 'Reset everything',
      text: 'This restores the default crosshair and deletes your presets, images, favorites, and behavior settings on this character.',
      okLabel: 'Reset',
      danger: true,
      onOk: async function () {
        const res = await nui('reset');
        if (!res || !res.state) {
          toast('Could not reset.', 'error');
          return;
        }
        applyState(res.state, 'full');
        $('librarySearch').value = '';
        $('presetSearch').value = '';
        libraryCategory = 'all';
        document.querySelectorAll('#libraryChips .chip').forEach(function (chip) {
          chip.classList.toggle('active', chip.dataset.category === 'all');
        });
        toast('Crosshair reset to default.', 'success');
      }
    });
  }

  function editTarget(target) {
    if (Logic.TARGETS.indexOf(target) < 0) return;
    state.editorTarget = target;
    updateChrome();
    showPage('customize', true);
    queuePersist();
  }

  async function onImageSubmit(event) {
    event.preventDefault();
    const button = $('imageAdd');
    const name = $('imageName').value;
    const url = $('imageUrl').value;
    const checked = Logic.validateImageUrl(url);
    if (!checked.ok) {
      $('imageError').textContent = checked.error;
      return;
    }
    if (state.images.some(function (image) { return image.url === checked.url; })) {
      $('imageError').textContent = 'That image is already saved.';
      return;
    }
    if (state.images.length >= Logic.MAX_IMAGES) {
      $('imageError').textContent = 'You can save up to ' + Logic.MAX_IMAGES + ' images.';
      return;
    }
    button.disabled = true;
    button.textContent = 'Checking...';
    const probe = await Engine.probe(url);
    button.disabled = false;
    button.textContent = 'Add image';
    if (!probe.ok) {
      $('imageError').textContent = probe.error;
      return;
    }
    const record = Logic.validateImageRecord({ name: name, url: probe.url });
    if (!record.ok) {
      $('imageError').textContent = record.error;
      return;
    }
    state.images.unshift(record.image);
    $('imageName').value = '';
    $('imageUrl').value = '';
    $('imageError').textContent = '';
    renderImages();
    if (page === 'dashboard') renderDashboard();
    persistNow();
    toast('Image saved.', 'success');
  }

  function onClick(event) {
    const button = event.target.closest('[data-action], [data-setting], [data-page]');
    if (!button || $('modal').contains(button)) return;
    if (button.dataset.page && button.classList.contains('nav-btn')) {
      showPage(button.dataset.page);
      return;
    }
    if (button.dataset.setting) {
      toggleSetting(button.dataset.setting);
      return;
    }
    const action = button.dataset.action;
    if (!action) return;
    if (action === 'goto') showPage(button.dataset.page);
    else if (action === 'select-style') equipStyle(button.dataset.style);
    else if (action === 'fav-style') toggleFavoriteStyle(button.dataset.style);
    else if (action === 'surprise') {
      const pick = Styles.STYLES[Math.floor(Math.random() * Styles.STYLES.length)];
      equipStyle(pick.id);
    } else if (action === 'setting') toggleSetting(button.dataset.key);
    else if (action === 'swatch') {
      writeProfile({ color: button.dataset.color });
      syncCustomize();
    } else if (action === 'reset-profile') resetProfile();
    else if (action === 'copy-into') copyUniversal(false);
    else if (action === 'copy-all') copyUniversal(true);
    else if (action === 'reroll') requestReroll(true);
    else if (action === 'reset-all') resetAll();
    else if (action === 'edit-target') editTarget(button.dataset.target);
    else if (action === 'load-preset') loadPreset(button.dataset.id);
    else if (action === 'rename-preset') askRename(button.dataset.id);
    else if (action === 'duplicate-preset') duplicatePreset(button.dataset.id);
    else if (action === 'delete-preset') deletePreset(button.dataset.id);
    else if (action === 'export-preset') sharePreset(button.dataset.id);
    else if (action === 'fav-preset') {
      const preset = findPreset(button.dataset.id);
      if (!preset) return;
      preset.favorite = !preset.favorite;
      preset.updatedAt = Math.floor(Date.now() / 1000);
      renderPresets();
      if (page === 'dashboard') renderDashboard();
      persistNow();
    } else if (action === 'use-image') useImage(button.dataset.id);
    else if (action === 'delete-image') deleteImage(button.dataset.id);
    else if (action === 'fav-image') {
      const image = findImage(button.dataset.id);
      if (!image) return;
      image.favorite = !image.favorite;
      renderImages();
      persistNow();
    }
  }

  function onMessage(event) {
    const msg = event.data;
    if (!msg || typeof msg !== 'object' || !msg.action) return;
    if (!booted) {
      if (msg.action === 'open') onMessage.pending = msg;
      return;
    }
    if (msg.action === 'open') {
      if (msg.state) state = Logic.validateState(msg.state, allow);
      openMenu();
    } else if (msg.action === 'close') {
      closeMenu(true);
    } else if (msg.action === 'state' && msg.state) {
      applyState(msg.state, menuOpen ? 'full' : 'soft');
      toast(msg.message, msg.kind);
    } else if (msg.action === 'toast') {
      toast(msg.message, msg.kind || 'info');
    } else if (msg.action === 'hud') {
      lastHud = msg;
      if (msg.rolled) lastRoll = msg.rolled;
      if (!menuOpen) {
        if (msg.show && msg.crosshair) paintHud(msg.crosshair);
        else hudEl.classList.add('hidden');
      }
      updateChrome();
    }
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) { /* fall through */ }
    try {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch (error) {
      return false;
    }
  }

  function downloadText(filename, text) {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || 'diesel-crosshair.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function bind() {
    document.body.addEventListener('click', onClick);
    $('closeBtn').addEventListener('click', function () { closeMenu(false); });
    $('backdrop').addEventListener('click', function () { closeMenu(false); });
    $('enableSwitch').addEventListener('click', function () { toggleSetting('enabled'); });
    $('savePresetBtn').addEventListener('click', askSavePreset);
    $('favStyleBtn').addEventListener('click', function () {
      const style = currentProfile().style;
      if (style === 'image') {
        toast('Star a built-in style in the library. Images have their own favorite button.', 'info');
        return;
      }
      toggleFavoriteStyle(style);
    });
    $('presetSave').addEventListener('click', askSavePreset);
    $('presetImport').addEventListener('click', askImport);
    $('presetExport').addEventListener('click', shareAll);
    $('imageForm').addEventListener('submit', onImageSubmit);
    imageGrid.addEventListener('input', onImageInput);
    $('librarySearch').addEventListener('input', renderLibrary);
    $('presetSearch').addEventListener('input', renderPresets);
    $('libraryChips').addEventListener('click', function (event) {
      const chip = event.target.closest('[data-category]');
      if (!chip) return;
      libraryCategory = chip.dataset.category;
      document.querySelectorAll('#libraryChips .chip').forEach(function (item) {
        item.classList.toggle('active', item === chip);
      });
      renderLibrary();
    });
    $('previewBg').addEventListener('click', function (event) {
      const button = event.target.closest('[data-bg]');
      if (!button) return;
      state.previewBg = button.dataset.bg;
      updateChrome();
      queuePersist();
    });
    $('modalCancel').addEventListener('click', closeModal);
    $('modalBackdrop').addEventListener('click', closeModal);
    $('modalOk').addEventListener('click', confirmModal);
    document.addEventListener('keydown', function (event) {
      const modalOpen = !$('modal').classList.contains('hidden');
      if (event.key === 'Enter' && modalOpen && event.target.tagName !== 'TEXTAREA') {
        event.preventDefault();
        confirmModal();
        return;
      }
      if (event.key !== 'Escape') return;
      if (modalOpen) {
        closeModal();
        return;
      }
      if (menuOpen) closeMenu(false);
    });
    window.addEventListener('message', onMessage);
    Engine.onImage(function () {
      drawPreview();
      if (page === 'presets') renderPresets();
      if (page === 'library') renderLibrary();
    });
  }

  function buildChips() {
    const wrap = $('libraryChips');
    Styles.categories.forEach(function (category) {
      wrap.append(h('button', {
        class: 'chip' + (category.id === 'all' ? ' active' : ''),
        type: 'button',
        'data-category': category.id,
        text: category.label
      }));
    });
  }

  async function boot() {
    if (!inFiveM) state = loadDev();
    buildChips();
    buildCustomize();
    buildSettings();
    bind();
    const res = await nui('ready');
    if (res && res.meta) meta = Object.assign(meta, res.meta);
    if (res && res.state) state = Logic.validateState(res.state, allow);
    booted = true;
    updateChrome();
    syncCustomize();
    syncSettings();
    if (!inFiveM) openMenu();
    if (onMessage.pending) {
      const pending = onMessage.pending;
      onMessage.pending = null;
      onMessage({ data: pending });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
