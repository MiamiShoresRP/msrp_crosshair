/* Canvas renderer used by the menu previews and the in-game crosshair. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.DieselEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const cache = new Map();
  const listeners = [];

  function notify(url) {
    listeners.forEach(function (fn) {
      fn(url);
    });
  }

  function loadImage(url) {
    if (!url) return { status: 'empty', img: null, url: '' };
    if (cache.has(url)) return cache.get(url);
    const entry = { status: 'loading', img: new Image(), url: url, retried: false };
    cache.set(url, entry);
    function succeed(img) {
      entry.img = img;
      entry.status = 'ready';
      notify(url);
    }
    function fail() {
      entry.status = 'error';
      notify(url);
    }
    entry.img.crossOrigin = 'anonymous';
    entry.img.onload = function () {
      succeed(entry.img);
    };
    entry.img.onerror = function () {
      if (entry.retried) {
        fail();
        return;
      }
      entry.retried = true;
      const retry = new Image();
      retry.onload = function () {
        succeed(retry);
      };
      retry.onerror = fail;
      retry.src = url;
    };
    entry.img.referrerPolicy = 'no-referrer';
    entry.img.src = url;
    return entry;
  }

  function onImage(fn) {
    listeners.push(fn);
  }

  function drawImageCrosshair(ctx, cfg) {
    const entry = loadImage(cfg.imageUrl);
    if (entry.status !== 'ready') return entry.status;
    const size = cfg.imageSize;
    if (cfg.shadow) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = cfg.shadowStrength;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 2;
      ctx.drawImage(entry.img, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    if (cfg.glow) {
      ctx.save();
      ctx.shadowColor = cfg.color;
      ctx.shadowBlur = cfg.glowStrength;
      ctx.drawImage(entry.img, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    ctx.drawImage(entry.img, -size / 2, -size / 2, size, size);
    return 'ready';
  }

  function render(ctx, width, height, cfg, fit) {
    ctx.clearRect(0, 0, width, height);
    if (!cfg) return { imageStatus: null };
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(((cfg.rotation || 0) * Math.PI) / 180);
    ctx.scale(fit || 1, fit || 1);
    ctx.globalAlpha = cfg.opacity == null ? 1 : cfg.opacity;
    let imageStatus = null;
    if (cfg.style === 'image') {
      imageStatus = drawImageCrosshair(ctx, cfg);
    } else if (root.DieselStyles) {
      const scale = (cfg.size || 10) / 10;
      ctx.scale(scale, scale);
      root.DieselStyles.drawKind(ctx, cfg);
    }
    ctx.restore();
    return { imageStatus: imageStatus };
  }

  function paint(canvas, cfg, cssSize, fit) {
    const dpr = Math.min((root.devicePixelRatio || 1), 2);
    const buffer = Math.max(1, Math.round(cssSize * dpr));
    if (canvas.width !== buffer || canvas.height !== buffer) {
      canvas.width = buffer;
      canvas.height = buffer;
      canvas.style.width = cssSize + 'px';
      canvas.style.height = cssSize + 'px';
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return render(ctx, cssSize, cssSize, cfg, fit || 1);
  }

  function reach(cfg) {
    if (!cfg) return 20;
    if (cfg.style === 'image') return cfg.imageSize / 2 + (cfg.glow ? cfg.glowStrength : 0) + 8;
    const scale = (cfg.size || 10) / 10;
    const base = Math.max(cfg.length || 0, (cfg.gap || 0) + (cfg.length || 0)) + (cfg.thickness || 2) + (cfg.outline ? cfg.outlineThickness : 0) + 8;
    return base * scale + (cfg.glow ? cfg.glowStrength : 0) + 10;
  }

  function probe(url) {
    return new Promise(function (resolve) {
      const checked = root.DieselLogic.validateImageUrl(url);
      if (!checked.ok) {
        resolve(checked);
        return;
      }
      const img = new Image();
      let settled = false;
      const timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        resolve({ ok: false, error: 'That image took too long to load.' });
      }, 8000);
      function finish(result) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(result);
      }
      img.onload = function () {
        finish({ ok: true, url: checked.url });
      };
      img.onerror = function () {
        finish({ ok: false, error: 'Could not load that image. Check that the link is a public HTTPS image.' });
      };
      img.referrerPolicy = 'no-referrer';
      img.src = checked.url;
    });
  }

  return {
    render: render,
    paint: paint,
    reach: reach,
    loadImage: loadImage,
    onImage: onImage,
    probe: probe
  };
});
