/**
 * INK & EMBER — Parchment Studio Renderer
 *
 * Renders the warm parchment background, subtle paper grain texture,
 * dark brown ink-inspired borders, and studio title presentation
 * in 1000x600 logical coordinates.
 */
(function (app) {
  "use strict";

  let cachedPaperPattern = null;

  /**
   * Build a subtle, deterministic offscreen paper-grain pattern once.
   * @param {CanvasRenderingContext2D} ctx
   * @returns {CanvasPattern|null}
   */
  function getPaperGrainPattern(ctx) {
    if (cachedPaperPattern) {
      return cachedPaperPattern;
    }

    const tileSize = 128;
    const tile = document.createElement("canvas");
    tile.width = tileSize;
    tile.height = tileSize;
    const tileCtx = tile.getContext("2d");

    if (!tileCtx) {
      return null;
    }

    // Deterministic pseudo-random specks and faint fibres for aged vellum
    let seed = 1337;
    function nextRandom() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }

    for (let i = 0; i < 420; i++) {
      const x = nextRandom() * tileSize;
      const y = nextRandom() * tileSize;
      const size = 0.6 + nextRandom() * 1.2;
      const isWarmSpeck = nextRandom() > 0.45;
      tileCtx.fillStyle = isWarmSpeck
        ? "rgba(110, 82, 52, 0.045)"
        : "rgba(255, 248, 232, 0.06)";
      tileCtx.fillRect(x, y, size, size);
    }

    tileCtx.strokeStyle = "rgba(104, 78, 50, 0.03)";
    tileCtx.lineWidth = 0.8;
    for (let i = 0; i < 18; i++) {
      const x = nextRandom() * tileSize;
      const y = nextRandom() * tileSize;
      const len = 8 + nextRandom() * 16;
      const angle = nextRandom() * Math.PI * 2;
      tileCtx.beginPath();
      tileCtx.moveTo(x, y);
      tileCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      tileCtx.stroke();
    }

    cachedPaperPattern = ctx.createPattern(tile, "repeat");
    return cachedPaperPattern;
  }

  /**
   * Draw warm parchment base gradient, vignette, and subtle paper grain.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  function drawParchmentBackground(ctx, width, height) {
    const baseGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.46,
      70,
      width * 0.5,
      height * 0.5,
      640
    );
    baseGrad.addColorStop(0, "#f8efe0");
    baseGrad.addColorStop(0.55, "#eeddc0");
    baseGrad.addColorStop(0.88, "#dcc29a");
    baseGrad.addColorStop(1, "#c8a97b");

    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    const grain = getPaperGrainPattern(ctx);
    if (grain) {
      ctx.save();
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Subtle edge vignette for depth
    const vignette = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.28,
      width * 0.5,
      height * 0.5,
      width * 0.62
    );
    vignette.addColorStop(0, "rgba(62, 41, 22, 0)");
    vignette.addColorStop(1, "rgba(62, 41, 22, 0.16)");

    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  /**
   * Draw dark brown ink-inspired double borders and clean corner accents.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  function drawInkBorders(ctx, width, height) {
    const outerInset = 22;
    const innerInset = 31;
    const cornerSize = 14;

    ctx.save();

    // Outer ink frame
    ctx.strokeStyle = "#2f2116";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(
      outerInset,
      outerInset,
      width - outerInset * 2,
      height - outerInset * 2
    );

    // Inner hairline ink frame
    ctx.strokeStyle = "rgba(62, 43, 28, 0.45)";
    ctx.lineWidth = 1;
    ctx.strokeRect(
      innerInset,
      innerInset,
      width - innerInset * 2,
      height - innerInset * 2
    );

    // Subtle ink corner brackets
    ctx.strokeStyle = "#3b281a";
    ctx.lineWidth = 2;
    const corners = [
      [outerInset, outerInset, 1, 1],
      [width - outerInset, outerInset, -1, 1],
      [outerInset, height - outerInset, 1, -1],
      [width - outerInset, height - outerInset, -1, -1]
    ];

    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 4, cy + dy * (cornerSize + 4));
      ctx.lineTo(cx + dx * 4, cy + dy * 4);
      ctx.lineTo(cx + dx * (cornerSize + 4), cy + dy * 4);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Draw the centered INK & EMBER title presentation.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  function drawTitlePresentation(ctx, width, height) {
    const centerX = width / 2;
    const centerY = height / 2;

    // Warm ember glow behind the title
    ctx.save();
    const emberHalo = ctx.createRadialGradient(
      centerX,
      centerY - 12,
      12,
      centerX,
      centerY - 12,
      190
    );
    emberHalo.addColorStop(0, "rgba(217, 107, 39, 0.22)");
    emberHalo.addColorStop(0.55, "rgba(217, 107, 39, 0.08)");
    emberHalo.addColorStop(1, "rgba(217, 107, 39, 0)");

    ctx.fillStyle = emberHalo;
    ctx.beginPath();
    ctx.arc(centerX, centerY - 12, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Title
    ctx.fillStyle = "#261a11";
    ctx.font = 'bold 56px Georgia, "Palatino Linotype", serif';
    ctx.fillText("INK & EMBER", centerX, centerY - 20);

    // Ember-ink divider
    const ruleGrad = ctx.createLinearGradient(
      centerX - 160,
      centerY + 20,
      centerX + 160,
      centerY + 20
    );
    ruleGrad.addColorStop(0, "rgba(62, 43, 28, 0)");
    ruleGrad.addColorStop(0.25, "#5c3d28");
    ruleGrad.addColorStop(0.5, "#d96b27");
    ruleGrad.addColorStop(0.75, "#5c3d28");
    ruleGrad.addColorStop(1, "rgba(62, 43, 28, 0)");

    ctx.strokeStyle = ruleGrad;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(centerX - 160, centerY + 20);
    ctx.lineTo(centerX + 160, centerY + 20);
    ctx.stroke();

    // Subtitle
    ctx.fillStyle = "#5c4532";
    ctx.font = 'italic 18px Georgia, "Palatino Linotype", serif';
    ctx.fillText(
      "Parchment Studio Canvas — 1000 × 600",
      centerX,
      centerY + 54
    );

    ctx.restore();
  }

  /**
   * Render the complete initial studio scene.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  function renderScene(ctx, width, height) {
    ctx.clearRect(0, 0, width, height);
    drawParchmentBackground(ctx, width, height);
    drawInkBorders(ctx, width, height);
    drawTitlePresentation(ctx, width, height);
  }

  app.Renderer = {
    renderScene
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
