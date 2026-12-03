/* Diesel Dev Shack crosshair — shared validation and preset logic.
   The client Lua mirror in client/validate.lua must keep the same limits. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.DieselLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const VERSION = 1;
  const FORMAT = 'diesel_crosshair';
  const MAX_PRESETS = 40;
  const MAX_IMAGES = 24;
  const MAX_NAME = 32;
  const MAX_URL = 512;
  const MAX_IMPORT = 100000;
  const TARGETS = ['universal', 'pistol', 'smg', 'rifle', 'shotgun', 'sniper', 'mg', 'heavy', 'melee'];
  const PAGES = ['dashboard', 'library', 'customize', 'images', 'presets', 'settings'];
  const PREVIEW_BGS = ['dark', 'light', 'grid'];
  const IMAGE_EXT = { png: true, webp: true, gif: true, jpg: true, jpeg: true };
  const TRUSTED_HOSTS = [
    'r2.fivemanage.com',
    'fivemanage.com',
    'i.imgur.com',
    'imgur.com',
    'cdn.discordapp.com',
    'media.discordapp.net',
    'i.ibb.co',
    'ibb.co',
    'i.postimg.cc',
    'postimg.cc',
    'res.cloudinary.com'
  ];

  function clamp(value, min, max, fallback) {
    const number = typeof value === 'number' ? value : parseFloat(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, number));
  }

  function round(value, places) {
    const factor = 10 ** places;
    return Math.round(value * factor) / factor;
  }

  function asBool(value, fallback) {
    return typeof value === 'boolean' ? value : fallback;
  }

  function sanitizeName(name, fallback) {
    if (typeof name !== 'string') return fallback;
    const clean = name
      .replace(/[\u0000-\u001F\u007F]/g, '')
      .replace(/[<>]/g, '')
      .trim()
      .slice(0, MAX_NAME);
    return clean.length ? clean : fallback;
  }

  function normalizeHex(value, fallback) {
    if (typeof value !== 'string') return fallback;
    let hex = value.trim().replace(/^#/, '').toLowerCase();
    if (/^[0-9a-f]{3}$/.test(hex)) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    if (!/^[0-9a-f]{6}$/.test(hex)) return fallback;
    return '#' + hex.toUpperCase();
  }

  function hexToRgb(hex) {
    const value = parseInt(hex.slice(1), 16);
    return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
  }

  function rgbToHex(r, g, b) {
    const channel = (part) => clamp(part, 0, 255, 0).toString(16).padStart(2, '0');
    return ('#' + channel(r) + channel(g) + channel(b)).toUpperCase();
  }

  function luminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function newId() {
    const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let out = '';
    for (let i = 0; i < 12; i += 1) {
      out += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return out + Date.now().toString(36).slice(-4);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function defaultCrosshair() {
    return {
      style: 'classic',
      size: 11,
      thickness: 2,
      gap: 4,
      length: 9,
      rotation: 0,
      opacity: 1,
      color: '#FFFFFF',
      useSeparateColors: false,
      colorArms: '#FFFFFF',
      colorShape: '#FFFFFF',
      colorDot: '#FF6A1A',
      colorOutline: '#0B0B0D',
      centerDot: false,
      dotSize: 3,
      outline: true,
      outlineThickness: 1,
      glow: false,
      glowStrength: 10,
      shadow: false,
      shadowStrength: 6,
      imageUrl: '',
      imageId: '',
      imageSize: 64
    };
  }

  function isTrustedHost(hostname) {
    const host = hostname.toLowerCase();
    return TRUSTED_HOSTS.some((name) => host === name || host.endsWith('.' + name));
  }

  function isBlockedHost(hostname) {
    const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.localhost')) return true;
    if (host === '0.0.0.0' || host === '::1' || host === '::') return true;
    const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!ipv4) return false;
    const parts = ipv4.slice(1).map(Number);
    if (parts.some((part) => part > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  function validateImageUrl(input) {
    if (typeof input !== 'string') return { ok: false, error: 'Enter an image URL.' };
    const url = input.trim();
    if (!url) return { ok: false, error: 'Enter an image URL.' };
    if (url.length > MAX_URL) return { ok: false, error: 'That URL is too long.' };
    if (/\s/.test(url)) return { ok: false, error: 'The URL cannot contain spaces.' };
    let parsed;
    try {
      parsed = new URL(url);
    } catch (error) {
      return { ok: false, error: 'That URL is not valid.' };
    }
    if (parsed.protocol !== 'https:') return { ok: false, error: 'Only HTTPS image links are allowed.' };
    if (parsed.username || parsed.password) return { ok: false, error: 'Links with a username or password are blocked.' };
    if (isBlockedHost(parsed.hostname)) return { ok: false, error: 'Local and private addresses are blocked.' };
    const path = parsed.pathname.toLowerCase();
    const ext = (path.match(/\.([a-z0-9]+)$/) || [])[1];
    if (!IMAGE_EXT[ext] && !isTrustedHost(parsed.hostname)) {
      return {
        ok: false,
        error: 'Use a direct PNG, WEBP, GIF, or JPG link, or a FiveManage, Imgur, Postimg, or Discord CDN link.'
      };
    }
    return { ok: true, url: parsed.toString() };
  }

  function validateCrosshair(input, styleIds) {
    const base = defaultCrosshair();
    const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const allowed = styleIds || {};
    let style = typeof source.style === 'string' ? source.style : base.style;
    if (style !== 'image' && !allowed[style]) style = base.style;

    const crosshair = {
      style: style,
      size: round(clamp(source.size, 4, 24, base.size), 2),
      thickness: round(clamp(source.thickness, 1, 12, base.thickness), 2),
      gap: round(clamp(source.gap, 0, 30, base.gap), 2),
      length: round(clamp(source.length, 1, 40, base.length), 2),
      rotation: round(clamp(source.rotation, 0, 360, base.rotation), 1),
      opacity: round(clamp(source.opacity, 0, 1, base.opacity), 3),
      color: normalizeHex(source.color, base.color),
      useSeparateColors: asBool(source.useSeparateColors, base.useSeparateColors),
      colorArms: normalizeHex(source.colorArms, base.colorArms),
      colorShape: normalizeHex(source.colorShape, base.colorShape),
      colorDot: normalizeHex(source.colorDot, base.colorDot),
      colorOutline: normalizeHex(source.colorOutline, base.colorOutline),
      centerDot: asBool(source.centerDot, base.centerDot),
      dotSize: round(clamp(source.dotSize, 1, 16, base.dotSize), 2),
      outline: asBool(source.outline, base.outline),
      outlineThickness: round(clamp(source.outlineThickness, 1, 8, base.outlineThickness), 2),
      glow: asBool(source.glow, base.glow),
      glowStrength: round(clamp(source.glowStrength, 1, 30, base.glowStrength), 1),
      shadow: asBool(source.shadow, base.shadow),
      shadowStrength: round(clamp(source.shadowStrength, 1, 24, base.shadowStrength), 1),
      imageUrl: '',
      imageId: '',
      imageSize: round(clamp(source.imageSize, 12, 180, base.imageSize), 1)
    };

    if (style === 'image') {
      const checked = validateImageUrl(typeof source.imageUrl === 'string' ? source.imageUrl : '');
      if (!checked.ok) {
        crosshair.style = base.style;
      } else {
        crosshair.imageUrl = checked.url;
        if (typeof source.imageId === 'string' && /^[a-z0-9]{4,24}$/.test(source.imageId)) {
          crosshair.imageId = source.imageId;
        }
      }
    }
    return crosshair;
  }

  function defaultState(styleIds) {
    const profiles = {};
    TARGETS.forEach((target) => {
      profiles[target] = defaultCrosshair();
    });
    return {
      version: VERSION,
      rev: 1,
      enabled: true,
      universal: true,
      showOnlyAiming: false,
      hideVehicle: true,
      hideSwimming: true,
      hideDead: true,
      hidePaused: true,
      hideUnarmed: true,
      hideInMenus: true,
      randomEnabled: false,
      randomFavorites: false,
      editorTarget: 'universal',
      lastPage: 'dashboard',
      previewBg: 'dark',
      favoriteStyles: [],
      activePresetId: '',
      profiles: profiles,
      presets: [],
      images: []
    };
  }

  function validateImageRecord(input) {
    const checked = validateImageUrl(input && input.url);
    if (!checked.ok) return { ok: false, error: checked.error };
    const now = Math.floor(Date.now() / 1000);
    return {
      ok: true,
      image: {
        id: typeof input.id === 'string' && /^[a-z0-9]{4,24}$/.test(input.id) ? input.id : newId(),
        name: sanitizeName(input && input.name, 'Custom image'),
        url: checked.url,
        size: round(clamp(input && input.size, 12, 180, 64), 1),
        rotation: round(clamp(input && input.rotation, 0, 360, 0), 1),
        opacity: round(clamp(input && input.opacity, 0, 1, 1), 3),
        favorite: asBool(input && input.favorite, false),
        createdAt: clamp(input && input.createdAt, 0, 4000000000, now)
      }
    };
  }

  function validatePreset(input, styleIds) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
    const now = Math.floor(Date.now() / 1000);
    return {
      id: newId(),
      name: sanitizeName(input.name, 'Shared crosshair'),
      favorite: asBool(input.favorite, false),
      createdAt: clamp(input.createdAt, 0, 4000000000, now),
      updatedAt: clamp(input.updatedAt, 0, 4000000000, now),
      crosshair: validateCrosshair(input.crosshair || input, styleIds)
    };
  }

  function validateState(input, styleIds) {
    const base = defaultState();
    const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const allow = {};
    Object.keys(styleIds || {}).forEach((id) => {
      allow[id] = true;
    });

    const state = {
      version: VERSION,
      rev: Math.round(clamp(source.rev, 1, 1000000000000, 1)),
      enabled: asBool(source.enabled, base.enabled),
      universal: asBool(source.universal, base.universal),
      showOnlyAiming: asBool(source.showOnlyAiming, base.showOnlyAiming),
      hideVehicle: asBool(source.hideVehicle, base.hideVehicle),
      hideSwimming: asBool(source.hideSwimming, base.hideSwimming),
      hideDead: asBool(source.hideDead, base.hideDead),
      hidePaused: asBool(source.hidePaused, base.hidePaused),
      hideUnarmed: asBool(source.hideUnarmed, base.hideUnarmed),
      hideInMenus: asBool(source.hideInMenus, base.hideInMenus),
      randomEnabled: asBool(source.randomEnabled, base.randomEnabled),
      randomFavorites: asBool(source.randomFavorites, base.randomFavorites),
      editorTarget: TARGETS.indexOf(source.editorTarget) >= 0 ? source.editorTarget : 'universal',
      lastPage: PAGES.indexOf(source.lastPage) >= 0 ? source.lastPage : 'dashboard',
      previewBg: PREVIEW_BGS.indexOf(source.previewBg) >= 0 ? source.previewBg : 'dark',
      favoriteStyles: [],
      activePresetId: '',
      profiles: {},
      presets: [],
      images: []
    };

    const profiles = source.profiles && typeof source.profiles === 'object' ? source.profiles : {};
    TARGETS.forEach((target) => {
      state.profiles[target] = validateCrosshair(profiles[target], allow);
    });

    const seenStyles = {};
    const favorites = Array.isArray(source.favoriteStyles) ? source.favoriteStyles : [];
    favorites.forEach((id) => {
      if (typeof id === 'string' && allow[id] && !seenStyles[id] && state.favoriteStyles.length < 40) {
        seenStyles[id] = true;
        state.favoriteStyles.push(id);
      }
    });

    const presets = Array.isArray(source.presets) ? source.presets : [];
    const presetIds = {};
    presets.slice(0, MAX_PRESETS).forEach((preset) => {
      if (!preset || typeof preset !== 'object') return;
      const record = validatePreset(preset, allow);
      if (!record) return;
      if (typeof preset.id === 'string' && /^[a-z0-9]{4,24}$/.test(preset.id) && !presetIds[preset.id]) {
        record.id = preset.id;
      }
      presetIds[record.id] = true;
      state.presets.push(record);
    });

    if (typeof source.activePresetId === 'string' && presetIds[source.activePresetId]) {
      state.activePresetId = source.activePresetId;
    }

    const images = Array.isArray(source.images) ? source.images : [];
    const imageIds = {};
    const imageUrls = {};
    images.slice(0, MAX_IMAGES).forEach((image) => {
      const record = validateImageRecord(image || {});
      if (!record.ok || imageUrls[record.image.url]) return;
      imageUrls[record.image.url] = true;
      imageIds[record.image.id] = true;
      state.images.push(record.image);
    });

    TARGETS.forEach((target) => {
      const profile = state.profiles[target];
      if (profile.imageId && !imageIds[profile.imageId]) {
        const match = state.images.find((image) => image.url === profile.imageUrl);
        profile.imageId = match ? match.id : '';
      }
    });

    return state;
  }

  function sniffImport(data) {
    if (Array.isArray(data)) return { presets: data };
    if (!data || typeof data !== 'object') return null;
    if (data.format && data.format !== FORMAT) return { error: 'That file is not a Diesel crosshair share.' };
    if (Array.isArray(data.presets) || Array.isArray(data.images) || data.settings || data.preset) return data;
    if (data.crosshair && typeof data.crosshair === 'object') return { presets: [data] };
    if (typeof data.style === 'string' || typeof data.color === 'string') return { presets: [{ name: data.name, crosshair: data }] };
    return { error: 'Nothing in that file could be imported.' };
  }

  function importData(text, currentState, styleIds, options) {
    const opts = options || {};
    if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'Paste a share code first.' };
    if (text.length > MAX_IMPORT) return { ok: false, error: 'That share code is too large.' };
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      return { ok: false, error: 'That text is not valid JSON.' };
    }
    const sniffed = sniffImport(parsed);
    if (!sniffed) return { ok: false, error: 'Nothing in that file could be imported.' };
    if (sniffed.error) return { ok: false, error: sniffed.error };

    const next = clone(validateState(currentState, styleIds));
    let presetCount = 0;
    let imageCount = 0;
    let skipped = 0;

    if (opts.mode === 'replace' && Array.isArray(sniffed.presets)) {
      next.presets = [];
      next.activePresetId = '';
    }

    (Array.isArray(sniffed.presets) ? sniffed.presets : []).forEach((preset) => {
      if (next.presets.length >= MAX_PRESETS) {
        skipped += 1;
        return;
      }
      const record = validatePreset(preset, styleIds);
      if (!record) {
        skipped += 1;
        return;
      }
      next.presets.push(record);
      presetCount += 1;
    });

    if (sniffed.preset) {
      if (next.presets.length >= MAX_PRESETS) skipped += 1;
      else {
        const record = validatePreset(sniffed.preset, styleIds);
        if (record) {
          next.presets.push(record);
          presetCount += 1;
        } else skipped += 1;
      }
    }

    const knownUrls = {};
    next.images.forEach((image) => {
      knownUrls[image.url] = true;
    });
    (Array.isArray(sniffed.images) ? sniffed.images : []).forEach((image) => {
      if (next.images.length >= MAX_IMAGES) {
        skipped += 1;
        return;
      }
      const record = validateImageRecord(image || {});
      if (!record.ok || knownUrls[record.image.url]) {
        if (!record.ok) skipped += 1;
        return;
      }
      knownUrls[record.image.url] = true;
      record.image.id = newId();
      next.images.push(record.image);
      imageCount += 1;
    });

    if (opts.includeSettings && sniffed.settings && typeof sniffed.settings === 'object') {
      const merged = Object.assign({}, next, sniffed.settings, {
        profiles: next.profiles,
        presets: next.presets,
        images: next.images,
        favoriteStyles: next.favoriteStyles
      });
      const validated = validateState(merged, styleIds);
      validated.profiles = next.profiles;
      validated.presets = next.presets;
      validated.images = next.images;
      validated.favoriteStyles = next.favoriteStyles;
      validated.activePresetId = next.activePresetId;
      Object.keys(validated).forEach((key) => {
        next[key] = validated[key];
      });
    }

    if (presetCount === 0 && imageCount === 0 && !(opts.includeSettings && sniffed.settings)) {
      return { ok: false, error: skipped ? 'Every entry in that file was invalid.' : 'Nothing in that file could be imported.' };
    }

    const parts = [];
    if (presetCount) parts.push(presetCount + (presetCount === 1 ? ' preset' : ' presets'));
    if (imageCount) parts.push(imageCount + (imageCount === 1 ? ' image' : ' images'));
    let summary = 'Imported ' + (parts.join(' and ') || 'settings') + '.';
    if (skipped) summary += ' Skipped ' + skipped + ' invalid ' + (skipped === 1 ? 'entry.' : 'entries.');
    return { ok: true, state: validateState(next, styleIds), summary: summary };
  }

  function exportPreset(preset) {
    return {
      format: FORMAT,
      version: VERSION,
      exportedAt: new Date().toISOString(),
      preset: {
        name: preset.name,
        crosshair: clone(preset.crosshair)
      }
    };
  }

  function exportBundle(state) {
    return {
      format: FORMAT,
      version: VERSION,
      exportedAt: new Date().toISOString(),
      settings: {
        enabled: state.enabled,
        universal: state.universal,
        showOnlyAiming: state.showOnlyAiming,
        hideVehicle: state.hideVehicle,
        hideSwimming: state.hideSwimming,
        hideDead: state.hideDead,
        hidePaused: state.hidePaused,
        hideUnarmed: state.hideUnarmed,
        hideInMenus: state.hideInMenus,
        randomEnabled: state.randomEnabled,
        randomFavorites: state.randomFavorites
      },
      presets: state.presets.map((preset) => ({
        name: preset.name,
        favorite: preset.favorite,
        crosshair: clone(preset.crosshair)
      })),
      images: state.images.map((image) => ({
        name: image.name,
        url: image.url,
        size: image.size,
        rotation: image.rotation,
        opacity: image.opacity,
        favorite: image.favorite
      }))
    };
  }

  function filterStyles(styles, query, category, favoriteIds) {
    const needle = (query || '').trim().toLowerCase();
    const favorites = {};
    (favoriteIds || []).forEach((id) => {
      favorites[id] = true;
    });
    return styles.filter((style) => {
      if (category === 'favorites' && !favorites[style.id]) return false;
      if (category && category !== 'all' && category !== 'favorites' && style.category !== category) return false;
      if (!needle) return true;
      const haystack = [style.name, style.category, style.id, ...(style.tags || [])].join(' ').toLowerCase();
      return haystack.indexOf(needle) >= 0;
    });
  }

  function applyStyleDefaults(profile, style) {
    const next = clone(profile);
    const defaults = style.defaults || {};
    Object.keys(defaults).forEach((key) => {
      next[key] = defaults[key];
    });
    next.style = style.id;
    next.imageUrl = '';
    next.imageId = '';
    return next;
  }

  function effectiveProfile(state, category) {
    const key = !state.universal && state.profiles[category] ? category : 'universal';
    return clone(state.profiles[key] || state.profiles.universal);
  }

  function targetLabel(id) {
    const labels = {
      universal: 'Universal',
      pistol: 'Pistols',
      smg: 'SMGs',
      rifle: 'Rifles',
      shotgun: 'Shotguns',
      sniper: 'Snipers',
      mg: 'Machine Guns',
      heavy: 'Heavy',
      melee: 'Melee'
    };
    return labels[id] || 'Universal';
  }

  return {
    VERSION: VERSION,
    FORMAT: FORMAT,
    MAX_PRESETS: MAX_PRESETS,
    MAX_IMAGES: MAX_IMAGES,
    MAX_NAME: MAX_NAME,
    MAX_URL: MAX_URL,
    TARGETS: TARGETS,
    PAGES: PAGES,
    clamp: clamp,
    sanitizeName: sanitizeName,
    normalizeHex: normalizeHex,
    hexToRgb: hexToRgb,
    rgbToHex: rgbToHex,
    luminance: luminance,
    newId: newId,
    clone: clone,
    defaultCrosshair: defaultCrosshair,
    defaultState: defaultState,
    validateImageUrl: validateImageUrl,
    validateCrosshair: validateCrosshair,
    validateImageRecord: validateImageRecord,
    validateState: validateState,
    importData: importData,
    exportPreset: exportPreset,
    exportBundle: exportBundle,
    filterStyles: filterStyles,
    applyStyleDefaults: applyStyleDefaults,
    effectiveProfile: effectiveProfile,
    targetLabel: targetLabel
  };
});
