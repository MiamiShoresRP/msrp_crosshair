/* Built-in crosshair geometry. Each style is a kind plus the defaults applied when it is equipped. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.DieselStyles = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function armsPath(cfg, mode) {
    const gap = cfg.gap;
    const length = cfg.length;
    let dirs;
    if (mode === 'x') {
      const s = Math.SQRT1_2;
      dirs = [[s, s], [-s, s], [s, -s], [-s, -s]];
    } else if (mode === 't') {
      dirs = [[1, 0], [-1, 0], [0, -1]];
    } else if (mode === 'burst') {
      dirs = [];
      for (let i = 0; i < 8; i += 1) {
        const angle = (i * Math.PI) / 4;
        dirs.push([Math.cos(angle), Math.sin(angle)]);
      }
    } else {
      dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    }
    return function trace(ctx) {
      dirs.forEach(function (dir) {
        const ux = dir[0];
        const uy = dir[1];
        if (mode === 'split') {
          const breakGap = Math.max(3, cfg.thickness + 1);
          const start = gap;
          const mid = gap + length * 0.42;
          const after = mid + breakGap;
          const end = gap + length;
          ctx.moveTo(ux * start, uy * start);
          ctx.lineTo(ux * mid, uy * mid);
          ctx.moveTo(ux * after, uy * after);
          ctx.lineTo(ux * end, uy * end);
          return;
        }
        ctx.moveTo(ux * gap, uy * gap);
        ctx.lineTo(ux * (gap + length), uy * (gap + length));
        if (mode === 'endcap') {
          const cap = Math.max(4, cfg.thickness * 2);
          const ex = ux * (gap + length);
          const ey = uy * (gap + length);
          const px = -uy;
          const py = ux;
          ctx.moveTo(ex - px * cap, ey - py * cap);
          ctx.lineTo(ex + px * cap, ey + py * cap);
        }
      });
    };
  }

  function circlePath(radius) {
    return function trace(ctx) {
      ctx.arc(0, 0, Math.max(1, radius), 0, Math.PI * 2);
    };
  }

  function rectPath(radius) {
    return function trace(ctx) {
      ctx.rect(-radius, -radius, radius * 2, radius * 2);
    };
  }

  function polygonPath(sides, radius, rotation) {
    return function trace(ctx) {
      for (let i = 0; i < sides; i += 1) {
        const angle = rotation + (i * Math.PI * 2) / sides;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
  }

  function starPath(outer, inner) {
    return function trace(ctx) {
      for (let i = 0; i < 8; i += 1) {
        const radius = i % 2 === 0 ? outer : inner;
        const angle = -Math.PI / 2 + (i * Math.PI) / 4;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
  }

  function bracketsPath(cfg) {
    const reach = cfg.gap + cfg.length;
    const arm = Math.max(4, Math.min(cfg.length, reach));
    const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    return function trace(ctx) {
      corners.forEach(function (corner) {
        const x = corner[0] * reach;
        const y = corner[1] * reach;
        ctx.moveTo(x - corner[0] * arm, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y - corner[1] * arm);
      });
    };
  }

  function chevronPath(cfg) {
    const depth = Math.max(6, cfg.length * 0.7);
    const spread = Math.max(4, cfg.length * 0.45);
    const base = cfg.gap + 2;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    return function trace(ctx) {
      dirs.forEach(function (dir) {
        const dx = dir[0];
        const dy = dir[1];
        const px = -dy;
        const py = dx;
        const tipX = dx * (base + depth);
        const tipY = dy * (base + depth);
        const baseX = dx * base;
        const baseY = dy * base;
        ctx.moveTo(baseX + px * spread, baseY + py * spread);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(baseX - px * spread, baseY - py * spread);
      });
    };
  }

  function fourDots(ctx, cfg, color, fill) {
    const radius = Math.max(1.2, cfg.dotSize / 2);
    const dist = cfg.gap + cfg.length * 0.35;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (dir) {
      fill(ctx, cfg, color, function (path) {
        path.arc(dir[0] * dist, dir[1] * dist, radius, 0, Math.PI * 2);
      });
    });
  }

  const STYLES = [
    { id: 'classic', name: 'Classic', category: 'classic', kind: 'plus', tags: ['default', 'lines', 'fps'], defaults: { gap: 4, length: 9, thickness: 2, centerDot: false, outline: true, dotSize: 3 } },
    { id: 'classic-dot', name: 'Classic Dot', category: 'classic', kind: 'plus', tags: ['default', 'dot', 'lines'], defaults: { gap: 4, length: 9, thickness: 2, centerDot: true, outline: true, dotSize: 3 } },
    { id: 'wide-gap', name: 'Wide Gap', category: 'classic', kind: 'plus', tags: ['gap', 'lines', 'open'], defaults: { gap: 12, length: 8, thickness: 2, centerDot: false, outline: true } },
    { id: 'plus-bold', name: 'Bold Plus', category: 'classic', kind: 'plus', tags: ['thick', 'plus'], defaults: { gap: 3, length: 8, thickness: 6, centerDot: false, outline: false } },
    { id: 'precision', name: 'Precision', category: 'classic', kind: 'plus', tags: ['thin', 'long', 'sniper'], defaults: { gap: 2, length: 18, thickness: 1, centerDot: false, outline: true } },
    { id: 'tactical-t', name: 'Tactical T', category: 'classic', kind: 't', tags: ['t', 'fps', 'bottomless'], defaults: { gap: 4, length: 10, thickness: 2, centerDot: false, outline: true } },
    { id: 'split', name: 'Split Lines', category: 'classic', kind: 'split', tags: ['broken', 'lines'], defaults: { gap: 3, length: 16, thickness: 2, centerDot: false, outline: true } },
    { id: 'endcaps', name: 'End Caps', category: 'classic', kind: 'endcap', tags: ['serif', 'lines', 'ticks'], defaults: { gap: 4, length: 10, thickness: 2, centerDot: false, outline: true } },
    { id: 'dot', name: 'Dot', category: 'dot', kind: 'dot', tags: ['point', 'minimal'], defaults: { gap: 0, length: 4, thickness: 2, centerDot: true, dotSize: 5, outline: true } },
    { id: 'four-dots', name: 'Four Dots', category: 'dot', kind: 'four-dots', tags: ['dots', 'square'], defaults: { gap: 7, length: 4, thickness: 2, centerDot: false, dotSize: 4, outline: false } },
    { id: 'ring-dot', name: 'Ring Dot', category: 'dot', kind: 'ring-dot', tags: ['circle', 'dot'], defaults: { gap: 5, length: 4, thickness: 2, centerDot: true, dotSize: 3, outline: true } },
    { id: 'cs-dot', name: 'CS Dot', category: 'dot', kind: 'plus', tags: ['cs', 'csgo', 'competitive', 'dot'], defaults: { gap: 3, length: 6, thickness: 3, centerDot: true, dotSize: 2, outline: true } },
    { id: 'cs-classic', name: 'CS Classic', category: 'tactical', kind: 'plus', tags: ['cs', 'csgo', 'competitive'], defaults: { gap: 3, length: 6, thickness: 3, centerDot: false, outline: true } },
    { id: 'valorant', name: 'Valorant', category: 'tactical', kind: 'plus', tags: ['valorant', 'competitive', 'fps'], defaults: { gap: 5, length: 7, thickness: 2, centerDot: false, outline: true } },
    { id: 'valorant-dot', name: 'Valorant Dot', category: 'tactical', kind: 'plus', tags: ['valorant', 'dot', 'fps'], defaults: { gap: 5, length: 7, thickness: 2, centerDot: true, dotSize: 2, outline: true } },
    { id: 'sniper', name: 'Sniper', category: 'tactical', kind: 'sniper', tags: ['scope', 'ticks', 'circle'], defaults: { gap: 3, length: 12, thickness: 1, centerDot: true, dotSize: 2, outline: true } },
    { id: 'box-cross', name: 'Box Cross', category: 'tactical', kind: 'box-cross', tags: ['square', 'lines'], defaults: { gap: 3, length: 8, thickness: 2, centerDot: false, outline: true } },
    { id: 'circle', name: 'Circle', category: 'circle', kind: 'circle', tags: ['ring'], defaults: { gap: 6, length: 6, thickness: 2, centerDot: false, outline: true } },
    { id: 'circle-dot', name: 'Circle Dot', category: 'circle', kind: 'circle', tags: ['ring', 'dot'], defaults: { gap: 6, length: 6, thickness: 2, centerDot: true, dotSize: 3, outline: true } },
    { id: 'double-ring', name: 'Double Ring', category: 'circle', kind: 'double-ring', tags: ['ring', 'double'], defaults: { gap: 4, length: 10, thickness: 2, centerDot: false, outline: false } },
    { id: 'arc-notch', name: 'Notched Ring', category: 'circle', kind: 'arc-notch', tags: ['ring', 'gap', 'dynamic'], defaults: { gap: 2, length: 12, thickness: 2, centerDot: true, dotSize: 2, outline: true } },
    { id: 'cross-circle', name: 'Cross Circle', category: 'circle', kind: 'cross-circle', tags: ['ring', 'lines'], defaults: { gap: 3, length: 8, thickness: 2, centerDot: false, outline: true } },
    { id: 'diamond', name: 'Diamond', category: 'geometric', kind: 'diamond', tags: ['shape', 'fill'], defaults: { gap: 0, length: 7, thickness: 2, centerDot: false, outline: true } },
    { id: 'diamond-outline', name: 'Diamond Outline', category: 'geometric', kind: 'diamond-outline', tags: ['shape', 'outline'], defaults: { gap: 0, length: 10, thickness: 2, centerDot: false, outline: true } },
    { id: 'square', name: 'Square', category: 'geometric', kind: 'square', tags: ['shape', 'fill'], defaults: { gap: 0, length: 6, thickness: 2, centerDot: false, outline: true } },
    { id: 'square-outline', name: 'Square Outline', category: 'geometric', kind: 'square-outline', tags: ['shape', 'box'], defaults: { gap: 0, length: 9, thickness: 2, centerDot: false, outline: true } },
    { id: 'triangle', name: 'Triangle', category: 'geometric', kind: 'triangle', tags: ['shape'], defaults: { gap: 0, length: 10, thickness: 2, centerDot: false, outline: true } },
    { id: 'hexagon', name: 'Hexagon', category: 'geometric', kind: 'hexagon', tags: ['shape'], defaults: { gap: 0, length: 11, thickness: 2, centerDot: false, outline: true } },
    { id: 'star', name: 'Star', category: 'geometric', kind: 'star', tags: ['shape', 'point'], defaults: { gap: 0, length: 12, thickness: 2, centerDot: false, outline: true } },
    { id: 'x-cross', name: 'X Cross', category: 'geometric', kind: 'x', tags: ['diagonal', 'x'], defaults: { gap: 3, length: 9, thickness: 2, centerDot: false, outline: true } },
    { id: 'x-dot', name: 'X Dot', category: 'geometric', kind: 'x', tags: ['diagonal', 'dot', 'x'], defaults: { gap: 4, length: 9, thickness: 2, centerDot: true, dotSize: 3, outline: true } },
    { id: 'burst', name: 'Burst', category: 'geometric', kind: 'burst', tags: ['star', 'lines', '8'], defaults: { gap: 2, length: 12, thickness: 2, centerDot: false, outline: true } },
    { id: 'brackets', name: 'Brackets', category: 'minimal', kind: 'brackets', tags: ['corners', 'focus'], defaults: { gap: 6, length: 8, thickness: 2, centerDot: false, outline: true } },
    { id: 'corners', name: 'Tight Corners', category: 'minimal', kind: 'brackets', tags: ['corners', 'focus', 'camera'], defaults: { gap: 2, length: 5, thickness: 2, centerDot: true, dotSize: 2, outline: true } },
    { id: 'chevron', name: 'Chevrons', category: 'minimal', kind: 'chevron', tags: ['arrow', 'minimal'], defaults: { gap: 3, length: 8, thickness: 2, centerDot: false, outline: true } }
  ];

  const byId = {};
  STYLES.forEach(function (style) {
    byId[style.id] = style;
  });

  function colorsOf(cfg) {
    const main = cfg.color;
    if (!cfg.useSeparateColors) return { arm: main, shape: main, dot: main };
    return { arm: cfg.colorArms, shape: cfg.colorShape, dot: cfg.colorDot };
  }

  function strokeSpec(ctx, cfg, color, trace, caps) {
    const width = cfg.thickness;
    const cap = (caps && caps.cap) || 'butt';
    const join = (caps && caps.join) || 'miter';
    function draw() {
      ctx.beginPath();
      trace(ctx);
      ctx.stroke();
    }
    ctx.lineCap = cap;
    ctx.lineJoin = join;
    ctx.miterLimit = 2;
    if (cfg.shadow) {
      ctx.save();
      ctx.translate(1.2, 1.6);
      ctx.globalAlpha *= 0.5;
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = cfg.shadowStrength;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = width;
      draw();
      ctx.restore();
    }
    if (cfg.outline) {
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = cfg.colorOutline;
      ctx.lineWidth = width + cfg.outlineThickness * 2;
      draw();
      ctx.restore();
    }
    if (cfg.glow) {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = cfg.glowStrength;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      draw();
      ctx.restore();
    }
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    draw();
    ctx.restore();
  }

  function fillSpec(ctx, cfg, color, trace) {
    function draw() {
      ctx.beginPath();
      trace(ctx);
      ctx.fill();
    }
    if (cfg.shadow) {
      ctx.save();
      ctx.translate(1.4, 1.8);
      ctx.globalAlpha *= 0.45;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = cfg.shadowStrength;
      ctx.fillStyle = '#000000';
      draw();
      ctx.restore();
    }
    if (cfg.outline) {
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.lineWidth = cfg.outlineThickness * 2;
      ctx.strokeStyle = cfg.colorOutline;
      ctx.beginPath();
      trace(ctx);
      ctx.stroke();
      ctx.restore();
    }
    if (cfg.glow) {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = cfg.glowStrength;
      ctx.fillStyle = color;
      draw();
      ctx.restore();
    }
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    draw();
    ctx.restore();
  }

  function drawDot(ctx, cfg, color) {
    const radius = Math.max(0.6, cfg.dotSize / 2);
    if (cfg.outline) {
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.fillStyle = cfg.colorOutline;
      ctx.beginPath();
      ctx.arc(0, 0, radius + cfg.outlineThickness, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (cfg.glow) {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = cfg.glowStrength;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawKind(ctx, cfg) {
    const style = byId[cfg.style];
    if (!style) return;
    const palette = colorsOf(cfg);
    const kind = style.kind;
    if (kind === 'plus' || kind === 't' || kind === 'x' || kind === 'split' || kind === 'endcap' || kind === 'burst') {
      strokeSpec(ctx, cfg, palette.arm, armsPath(cfg, kind));
    } else if (kind === 'dot') {
      /* center dot is drawn below */
    } else if (kind === 'four-dots') {
      fourDots(ctx, cfg, palette.dot, fillSpec);
    } else if (kind === 'ring-dot') {
      strokeSpec(ctx, cfg, palette.shape, circlePath(Math.max(4, cfg.gap + cfg.length * 0.35)));
    } else if (kind === 'circle') {
      strokeSpec(ctx, cfg, palette.shape, circlePath(Math.max(4, cfg.gap + cfg.length * 0.55)));
    } else if (kind === 'double-ring') {
      strokeSpec(ctx, cfg, palette.shape, circlePath(Math.max(3, cfg.gap + 3)));
      strokeSpec(ctx, cfg, palette.shape, circlePath(Math.max(6, cfg.gap + cfg.length)));
    } else if (kind === 'arc-notch') {
      const radius = Math.max(6, cfg.gap + cfg.length * 0.55);
      const notch = 0.4;
      for (let i = 0; i < 4; i += 1) {
        const mid = (i * Math.PI) / 2;
        strokeSpec(ctx, cfg, palette.shape, function (path) {
          path.arc(0, 0, radius, mid + notch, mid + Math.PI / 2 - notch);
        });
      }
    } else if (kind === 'cross-circle') {
      const radius = cfg.gap + cfg.length;
      strokeSpec(ctx, cfg, palette.shape, circlePath(Math.max(4, radius)));
      strokeSpec(ctx, cfg, palette.arm, armsPath(cfg, 'plus'));
    } else if (kind === 'sniper') {
      const radius = Math.max(8, cfg.gap + cfg.length * 0.7);
      strokeSpec(ctx, cfg, palette.shape, circlePath(radius));
      strokeSpec(ctx, cfg, palette.arm, armsPath(cfg, 'plus'));
      strokeSpec(ctx, cfg, palette.arm, function (path) {
        for (let i = 0; i < 4; i += 1) {
          const angle = Math.PI / 4 + (i * Math.PI) / 2;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          path.moveTo(cos * (radius + 3), sin * (radius + 3));
          path.lineTo(cos * (radius + 3 + cfg.length * 0.35), sin * (radius + 3 + cfg.length * 0.35));
        }
      });
    } else if (kind === 'box-cross') {
      const radius = cfg.gap + cfg.length;
      strokeSpec(ctx, cfg, palette.shape, rectPath(radius));
      strokeSpec(ctx, cfg, palette.arm, armsPath(cfg, 'plus'));
    } else if (kind === 'diamond') {
      fillSpec(ctx, cfg, palette.shape, polygonPath(4, Math.max(3, cfg.length), -Math.PI / 2));
    } else if (kind === 'diamond-outline') {
      strokeSpec(ctx, cfg, palette.shape, polygonPath(4, Math.max(4, cfg.length), -Math.PI / 2));
    } else if (kind === 'square') {
      fillSpec(ctx, cfg, palette.shape, rectPath(Math.max(3, cfg.length)));
    } else if (kind === 'square-outline') {
      strokeSpec(ctx, cfg, palette.shape, rectPath(Math.max(4, cfg.length)));
    } else if (kind === 'triangle') {
      strokeSpec(ctx, cfg, palette.shape, polygonPath(3, Math.max(5, cfg.length), -Math.PI / 2));
    } else if (kind === 'hexagon') {
      strokeSpec(ctx, cfg, palette.shape, polygonPath(6, Math.max(5, cfg.length), Math.PI / 6));
    } else if (kind === 'star') {
      const outer = Math.max(6, cfg.length);
      fillSpec(ctx, cfg, palette.shape, starPath(outer, outer * 0.42));
    } else if (kind === 'brackets') {
      strokeSpec(ctx, cfg, palette.arm, bracketsPath(cfg), { join: 'miter' });
    } else if (kind === 'chevron') {
      strokeSpec(ctx, cfg, palette.arm, chevronPath(cfg), { cap: 'round', join: 'round' });
    }
    if (cfg.centerDot) drawDot(ctx, cfg, palette.dot);
  }

  return {
    STYLES: STYLES,
    byId: byId,
    drawKind: drawKind,
    getStyle: function (id) {
      return byId[id] || null;
    },
    categories: [
      { id: 'all', label: 'All' },
      { id: 'favorites', label: 'Favorites' },
      { id: 'classic', label: 'Classic' },
      { id: 'dot', label: 'Dot' },
      { id: 'circle', label: 'Circle' },
      { id: 'tactical', label: 'Tactical' },
      { id: 'geometric', label: 'Geometric' },
      { id: 'minimal', label: 'Minimal' }
    ]
  };
});
