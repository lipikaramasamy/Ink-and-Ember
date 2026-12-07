/**
 * INK & EMBER — Ancient Parchment Studio Environment
 *
 * Renders a layered, high-craft manuscript environment in 1000x600
 * logical coordinates while keeping the central playable area clean.
 */
(function (app) {
  "use strict";

  let cachedGrainPattern = null;

  /**
   * Deterministic pseudo-random generator for consistent parchment details.
   * @param {number} initialSeed
   * @returns {() => number}
   */
  function createRng(initialSeed) {
    let seed = initialSeed;
    return function next() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  }

  /**
   * Layer 1: Subtle paper grain and fine vellum fibres (cached pattern).
   * @param {CanvasRenderingContext2D} ctx
   * @returns {CanvasPattern|null}
   */
  function getPaperGrainPattern(ctx) {
    if (cachedGrainPattern) {
      return cachedGrainPattern;
    }

    const size = 160;
    const tile = document.createElement("canvas");
    tile.width = size;
    tile.height = size;
    const tCtx = tile.getContext("2d");
    if (!tCtx) {
      return null;
    }

    const rand = createRng(4099);

    // Fine mineral specks
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.5 + rand() * 1.1;
      tCtx.fillStyle =
        rand() > 0.42
          ? "rgba(74, 50, 34, 0.045)"
          : "rgba(255, 249, 236, 0.065)";
      tCtx.fillRect(x, y, r, r);
    }

    // Subtle laid-paper fibres
    tCtx.lineWidth = 0.7;
    for (let i = 0; i < 28; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 8 + rand() * 18;
      const angle = rand() * Math.PI * 2;
      tCtx.strokeStyle =
        rand() > 0.5
          ? "rgba(74, 50, 34, 0.035)"
          : "rgba(196, 154, 82, 0.04)";
      tCtx.beginPath();
      tCtx.moveTo(x, y);
      tCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      tCtx.stroke();
    }

    cachedGrainPattern = ctx.createPattern(tile, "repeat");
    return cachedGrainPattern;
  }

  /**
   * Layer 1 & 2: Warm beige base gradient, natural parchment variations, and grain.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  function drawParchmentBase(ctx, width, height) {
    // Base warm beige parchment gradient
    const baseGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      90,
      width * 0.5,
      height * 0.5,
      660
    );
    baseGrad.addColorStop(0, "#f5ebd6");
    baseGrad.addColorStop(0.55, "#ead8b6");
    baseGrad.addColorStop(0.85, "#d8be94");
    baseGrad.addColorStop(1, "#c4a373");

    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // Natural parchment tonal variations (kept soft and organic)
    const blotches = [
      { x: 140, y: 110, r: 190, color: "rgba(166, 124, 55, 0.08)" },
      { x: 860, y: 120, r: 210, color: "rgba(74, 50, 34, 0.06)" },
      { x: 180, y: 490, r: 220, color: "rgba(166, 124, 55, 0.07)" },
      { x: 840, y: 480, r: 200, color: "rgba(74, 50, 34, 0.065)" },
      { x: 520, y: 80, r: 240, color: "rgba(217, 107, 39, 0.04)" }
    ];

    for (const b of blotches) {
      const grad = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.r);
      grad.addColorStop(0, b.color);
      grad.addColorStop(1, "rgba(216, 190, 148, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine paper grain overlay
    const grain = getPaperGrainPattern(ctx);
    if (grain) {
      ctx.save();
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Very faint manuscript margin rules (keeping center open)
    ctx.save();
    ctx.strokeStyle = "rgba(74, 50, 34, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(56, 42);
    ctx.lineTo(56, height - 42);
    ctx.moveTo(width - 56, 42);
    ctx.lineTo(width - 56, height - 42);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Layer 3: Warm studio lighting (burnt orange & antique gold ambient glow).
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  function drawWarmLighting(ctx, width, height) {
    ctx.save();

    // Soft overhead studio lantern warmth
    const topGlow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.14,
      20,
      width * 0.5,
      height * 0.25,
      460
    );
    topGlow.addColorStop(0, "rgba(217, 107, 39, 0.12)");
    topGlow.addColorStop(0.5, "rgba(196, 154, 82, 0.07)");
    topGlow.addColorStop(1, "rgba(196, 154, 82, 0)");
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, width, height);

    // Subtle lower-corner kiln ember reflection
    const cornerGlow = ctx.createRadialGradient(
      width * 0.08,
      height * 0.92,
      10,
      width * 0.08,
      height * 0.92,
      280
    );
    cornerGlow.addColorStop(0, "rgba(217, 107, 39, 0.11)");
    cornerGlow.addColorStop(1, "rgba(217, 107, 39, 0)");
    ctx.fillStyle = cornerGlow;
    ctx.fillRect(0, 0, width, height);

    ctx.restore();
  }

  /**
   * Draw a tapered calligraphic ink brushstroke along a quadratic curve.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x0
   * @param {number} y0
   * @param {number} cx
   * @param {number} cy
   * @param {number} x1
   * @param {number} y1
   * @param {number} maxWidth
   * @param {string} color
   */
  function drawTaperedStroke(ctx, x0, y0, cx, cy, x1, y1, maxWidth, color) {
    const steps = 20;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = "round";

    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const tm = (t0 + t1) * 0.5;

      const px0 = (1 - t0) * (1 - t0) * x0 + 2 * (1 - t0) * t0 * cx + t0 * t0 * x1;
      const py0 = (1 - t0) * (1 - t0) * y0 + 2 * (1 - t0) * t0 * cy + t0 * t0 * y1;
      const px1 = (1 - t1) * (1 - t1) * x0 + 2 * (1 - t1) * t1 * cx + t1 * t1 * x1;
      const py1 = (1 - t1) * (1 - t1) * y0 + 2 * (1 - t1) * t1 * cy + t1 * t1 * y1;

      // Smooth bell-shaped taper
      ctx.lineWidth = Math.max(0.6, Math.sin(tm * Math.PI) * maxWidth);
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px1, py1);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Layer 4: Artistic ink splashes and calligraphic edge strokes near margins.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  function drawEdgeInkDecorations(ctx, width, height) {
    // Calligraphic margin strokes (kept near outer edges)
    drawTaperedStroke(ctx, 44, 92, 68, 52, 148, 44, 3.2, "rgba(28, 22, 18, 0.55)");
    drawTaperedStroke(ctx, width - 44, 108, width - 64, 56, width - 156, 46, 2.8, "rgba(74, 50, 34, 0.45)");
    drawTaperedStroke(ctx, 48, height - 102, 72, height - 54, 165, height - 44, 3.0, "rgba(74, 50, 34, 0.48)");
    drawTaperedStroke(ctx, width - 48, height - 96, width - 74, height - 52, width - 150, height - 44, 3.2, "rgba(28, 22, 18, 0.52)");

    // Subtle artistic ink splashes tucked into outer corners
    const splashes = [
      {
        cx: 66,
        cy: 64,
        color: "rgba(28, 22, 18, 0.34)",
        blobs: [
          [0, 0, 5.5],
          [11, -6, 2.4],
          [-8, 9, 2.0],
          [16, 4, 1.3],
          [4, 14, 1.4]
        ]
      },
      {
        cx: width - 72,
        cy: height - 66,
        color: "rgba(74, 50, 34, 0.30)",
        blobs: [
          [0, 0, 6.0],
          [-12, 5, 2.6],
          [9, -10, 2.1],
          [-16, -6, 1.4],
          [-3, -15, 1.2]
        ]
      },
      {
        cx: width - 64,
        cy: 68,
        color: "rgba(217, 107, 39, 0.24)",
        blobs: [
          [0, 0, 4.2],
          [-9, -4, 1.8],
          [6, 10, 1.5]
        ]
      }
    ];

    ctx.save();
    for (const splash of splashes) {
      ctx.fillStyle = splash.color;
      for (const [dx, dy, r] of splash.blobs) {
        ctx.beginPath();
        ctx.arc(splash.cx + dx, splash.cy + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /**
   * Layer 5: Aged-paper edge shading, antique gold filigree, and dark brown ink borders.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  function drawAgedBordersAndCorners(ctx, width, height) {
    // Aged-paper edge vignette
    const edgeVignette = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.32,
      width * 0.5,
      height * 0.5,
      width * 0.63
    );
    edgeVignette.addColorStop(0, "rgba(47, 31, 20, 0)");
    edgeVignette.addColorStop(0.75, "rgba(47, 31, 20, 0.08)");
    edgeVignette.addColorStop(1, "rgba(28, 22, 18, 0.28)");

    ctx.fillStyle = edgeVignette;
    ctx.fillRect(0, 0, width, height);

    const outer = 18;
    const goldInset = 24;
    const inner = 29;

    ctx.save();

    // Primary dark brown ink frame
    ctx.strokeStyle = "#2f1f14";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(outer, outer, width - outer * 2, height - outer * 2);

    // Antique gold filigree hairline
    ctx.strokeStyle = "rgba(196, 154, 82, 0.65)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(
      goldInset,
      goldInset,
      width - goldInset * 2,
      height - goldInset * 2
    );

    // Inner muted black ink rule
    ctx.strokeStyle = "rgba(28, 22, 18, 0.42)";
    ctx.lineWidth = 1;
    ctx.strokeRect(inner, inner, width - inner * 2, height - inner * 2);

    // Manuscript corner brackets with antique gold & burnt orange accents
    const corners = [
      [outer, outer, 1, 1],
      [width - outer, outer, -1, 1],
      [outer, height - outer, 1, -1],
      [width - outer, height - outer, -1, -1]
    ];

    for (const [cx, cy, dx, dy] of corners) {
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + dx * 4, cy + dy * 22);
      ctx.lineTo(cx + dx * 4, cy + dy * 4);
      ctx.lineTo(cx + dx * 22, cy + dy * 4);
      ctx.stroke();

      // Small antique gold diamond stud at each corner
      const sx = cx + dx * 11;
      const sy = cy + dy * 11;
      ctx.fillStyle = "#c49a52";
      ctx.beginPath();
      ctx.moveTo(sx, sy - 3.5);
      ctx.lineTo(sx + 3.5, sy);
      ctx.lineTo(sx, sy + 3.5);
      ctx.lineTo(sx - 3.5, sy);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Render all parchment studio environment layers in order.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  function renderEnvironment(ctx, width, height) {
    drawParchmentBase(ctx, width, height);
    drawWarmLighting(ctx, width, height);
    drawEdgeInkDecorations(ctx, width, height);
    drawAgedBordersAndCorners(ctx, width, height);
  }

  app.Environment = {
    render: renderEnvironment
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
