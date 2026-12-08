/**
 * INK & EMBER — Layered Parchment Studio Game Environment
 *
 * Renders the 2D ancient parchment studio world in 1000x600 logical
 * coordinates with separated background layers, parallax-ready offsets,
 * animated ember particles, and warm kiln/lantern lighting.
 */
(function (app) {
  "use strict";

  const PARALLAX = {
    far: 0.15,
    mid: 0.45,
    fore: 1.0
  };

  let cachedGrainPattern = null;
  const embers = [];
  const wisps = [];
  let particlesInitialized = false;
  const particleRng = createRng(9187);

  /**
   * Deterministic pseudo-random generator for consistent studio textures.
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
   * Cached offscreen vellum grain & fibre pattern.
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

    for (let i = 0; i < 600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.5 + rand() * 1.1;
      tCtx.fillStyle =
        rand() > 0.42
          ? "rgba(74, 50, 34, 0.045)"
          : "rgba(255, 249, 236, 0.06)";
      tCtx.fillRect(x, y, r, r);
    }

    tCtx.lineWidth = 0.7;
    for (let i = 0; i < 24; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 8 + rand() * 16;
      const angle = rand() * Math.PI * 2;
      tCtx.strokeStyle =
        rand() > 0.5
          ? "rgba(74, 50, 34, 0.032)"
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
   * Reset a single ember particle near the kilns or studio floor.
   */
  function resetEmber(p, width, height, randomProgress) {
    const spawnNearLeftKiln = particleRng() < 0.35;
    const spawnNearRightKiln = !spawnNearLeftKiln && particleRng() < 0.54;

    if (spawnNearLeftKiln) {
      p.x = 178 + (particleRng() - 0.5) * 90;
    } else if (spawnNearRightKiln) {
      p.x = width - 178 + (particleRng() - 0.5) * 90;
    } else {
      p.x = 70 + particleRng() * (width - 140);
    }

    p.y = height - 76 - (randomProgress ? particleRng() * 340 : particleRng() * 24);
    p.vx = (particleRng() - 0.5) * 10;
    p.vy = -(14 + particleRng() * 18);
    p.radius = 1.4 + particleRng() * 2.0;
    p.maxAlpha = 0.42 + particleRng() * 0.45;
    p.lifetime = 4.5 + particleRng() * 4.5;
    p.age = randomProgress ? particleRng() * p.lifetime : 0;
    p.phase = particleRng() * Math.PI * 2;
    p.driftSpeed = 1.1 + particleRng() * 1.6;
    p.alpha = 0;
  }

  /**
   * Reset a soft steam / magical ink wisp near the kiln chimneys or pipes.
   */
  function resetWisp(w, width, height, randomProgress) {
    const sources = [
      { x: 178, y: 185 },
      { x: width - 178, y: 185 },
      { x: 195, y: 245 },
      { x: width - 210, y: 270 }
    ];
    const src = sources[Math.floor(particleRng() * sources.length)];

    w.x = src.x + (particleRng() - 0.5) * 18;
    w.y = src.y - (randomProgress ? particleRng() * 80 : 0);
    w.vx = (particleRng() - 0.5) * 6;
    w.vy = -(8 + particleRng() * 8);
    w.baseRadius = 9 + particleRng() * 7;
    w.maxAlpha = 0.08 + particleRng() * 0.06;
    w.lifetime = 3.2 + particleRng() * 2.2;
    w.age = randomProgress ? particleRng() * w.lifetime : 0;
    w.phase = particleRng() * Math.PI * 2;
    w.isInkTint = particleRng() > 0.55;
    w.alpha = 0;
    w.radius = w.baseRadius;
  }

  /**
   * Initialize controlled pools of ember particles and steam/ink wisps.
   */
  function initParticles(width, height) {
    if (particlesInitialized) {
      return;
    }
    particlesInitialized = true;

    const emberCount = 24;
    for (let i = 0; i < emberCount; i++) {
      const p = {};
      resetEmber(p, width, height, true);
      embers.push(p);
    }

    const wispCount = 10;
    for (let i = 0; i < wispCount; i++) {
      const w = {};
      resetWisp(w, width, height, true);
      wisps.push(w);
    }
  }

  /**
   * Update ember and wisp particles using delta-time.
   * @param {number} dt Seconds since last frame
   * @param {number} width
   * @param {number} height
   */
  function updateParticles(dt, width, height) {
    initParticles(width, height);
    const step = Math.min(dt, 0.05);

    for (const p of embers) {
      p.age += step;
      if (p.age >= p.lifetime || p.y < 36) {
        resetEmber(p, width, height, false);
        continue;
      }

      const lifeRatio = p.age / p.lifetime;
      const fadeEnvelope = Math.sin(lifeRatio * Math.PI);
      const glowPulse = 0.82 + Math.sin(p.phase * 2.2) * 0.18;
      p.alpha = p.maxAlpha * fadeEnvelope * glowPulse;

      p.phase += step * p.driftSpeed;
      p.x += (p.vx + Math.sin(p.phase) * 11) * step;
      p.y += p.vy * step;

      if (p.x < 36) {
        p.x = width - 44;
      } else if (p.x > width - 36) {
        p.x = 44;
      }
    }

    for (const w of wisps) {
      w.age += step;
      if (w.age >= w.lifetime || w.y < 32) {
        resetWisp(w, width, height, false);
        continue;
      }

      const lifeRatio = w.age / w.lifetime;
      const fadeEnvelope = Math.sin(lifeRatio * Math.PI);
      w.alpha = w.maxAlpha * fadeEnvelope;
      w.radius = w.baseRadius * (1 + lifeRatio * 0.95);

      w.phase += step * 1.4;
      w.x += (w.vx + Math.sin(w.phase) * 5) * step;
      w.y += w.vy * step;
    }
  }

  /**
   * Layer 1: Far Background — Layered parchment walls, alcoves, and vellum grain.
   */
  function renderFarBackground(ctx, width, height, cameraX) {
    ctx.save();

    // Base warm parchment wall gradient
    const baseGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      80,
      width * 0.5,
      height * 0.5,
      670
    );
    baseGrad.addColorStop(0, "#f5ebd6");
    baseGrad.addColorStop(0.55, "#ead7b4");
    baseGrad.addColorStop(0.86, "#d5ba8e");
    baseGrad.addColorStop(1, "#be9c6b");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // Apply far parallax offset for distant wall panels & arches
    ctx.translate(-(cameraX || 0) * PARALLAX.far, 0);

    // Layered parchment wall panels with vertical seams
    const panelWidth = 250;
    ctx.strokeStyle = "rgba(74, 50, 34, 0.12)";
    ctx.lineWidth = 1.5;
    for (let x = panelWidth; x < width; x += panelWidth) {
      ctx.beginPath();
      ctx.moveTo(x, 28);
      ctx.lineTo(x, height - 48);
      ctx.stroke();
    }

    // Subtle recessed studio arches in far background
    const arches = [155, 500, 845];
    for (const ax of arches) {
      ctx.fillStyle = "rgba(166, 124, 55, 0.08)";
      ctx.beginPath();
      ctx.moveTo(ax - 75, height - 75);
      ctx.lineTo(ax - 75, 195);
      ctx.arc(ax, 195, 75, Math.PI, 0, false);
      ctx.lineTo(ax + 75, height - 75);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(74, 50, 34, 0.14)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Paper grain texture overlay
    const grain = getPaperGrainPattern(ctx);
    if (grain) {
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }

  /**
   * Draw an ancient decorative stone/timber pillar.
   */
  function drawAncientPillar(ctx, x, topY, bottomY, colWidth) {
    const grad = ctx.createLinearGradient(x, 0, x + colWidth, 0);
    grad.addColorStop(0, "#5a402c");
    grad.addColorStop(0.35, "#78573d");
    grad.addColorStop(0.75, "#4e3625");
    grad.addColorStop(1, "#382619");

    ctx.fillStyle = grad;
    ctx.fillRect(x, topY, colWidth, bottomY - topY);

    // Capital & plinth caps
    ctx.fillStyle = "#3f2b1d";
    ctx.fillRect(x - 6, topY, colWidth + 12, 14);
    ctx.fillRect(x - 7, bottomY - 16, colWidth + 14, 16);

    // Subtle fluted ink lines
    ctx.strokeStyle = "rgba(28, 22, 18, 0.38)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + colWidth * 0.32, topY + 18);
    ctx.lineTo(x + colWidth * 0.32, bottomY - 20);
    ctx.moveTo(x + colWidth * 0.68, topY + 18);
    ctx.lineTo(x + colWidth * 0.68, bottomY - 20);
    ctx.stroke();

    ctx.strokeStyle = "#261a11";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, topY, colWidth, bottomY - topY);
  }

  /**
   * Draw a magical kiln furnace structure in the middle background.
   */
  function drawMagicalKiln(ctx, cx, baseY, time) {
    const kilnW = 104;
    const kilnH = 126;
    const left = cx - kilnW / 2;
    const top = baseY - kilnH;

    // Chimney flue rising behind kiln
    ctx.fillStyle = "#463122";
    ctx.fillRect(cx - 14, top - 110, 28, 114);
    ctx.strokeStyle = "#261a11";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 14, top - 110, 28, 114);

    // Domed ceramic kiln body
    const bodyGrad = ctx.createLinearGradient(left, top, left + kilnW, baseY);
    bodyGrad.addColorStop(0, "#6d4b33");
    bodyGrad.addColorStop(0.5, "#533826");
    bodyGrad.addColorStop(1, "#362317");

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(left, baseY);
    ctx.lineTo(left + 6, top + 42);
    ctx.quadraticCurveTo(cx, top - 12, left + kilnW - 6, top + 42);
    ctx.lineTo(left + kilnW, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#241911";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Iron bands & antique gold rivets
    ctx.fillStyle = "#2b1d14";
    ctx.fillRect(left + 4, top + 52, kilnW - 8, 8);
    ctx.fillStyle = "#c49a52";
    for (let rx = left + 14; rx <= left + kilnW - 14; rx += 22) {
      ctx.beginPath();
      ctx.arc(rx, top + 56, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing furnace mouth with gentle breathing pulse
    const pulse =
      0.86 +
      Math.sin(time * 2.4 + cx) * 0.09 +
      Math.sin(time * 5.7 + cx * 0.3) * 0.05;
    const hearthGrad = ctx.createRadialGradient(
      cx,
      baseY - 24,
      4,
      cx,
      baseY - 24,
      32
    );
    hearthGrad.addColorStop(0, `rgba(255, 226, 156, ${0.96 * pulse})`);
    hearthGrad.addColorStop(0.45, `rgba(232, 114, 38, ${0.86 * pulse})`);
    hearthGrad.addColorStop(1, "rgba(130, 42, 14, 0.92)");

    ctx.fillStyle = hearthGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 20, baseY - 4);
    ctx.lineTo(cx - 20, baseY - 28);
    ctx.arc(cx, baseY - 28, 20, Math.PI, 0, false);
    ctx.lineTo(cx + 20, baseY - 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#241911";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /**
   * Draw decorative studio pipes and brass valves.
   */
  function drawMechanicalPipes(ctx, width) {
    ctx.save();
    ctx.strokeStyle = "#3f2b1d";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";

    // Upper left pipe run
    ctx.beginPath();
    ctx.moveTo(26, 138);
    ctx.lineTo(195, 138);
    ctx.lineTo(195, 240);
    ctx.stroke();

    // Upper right pipe run
    ctx.beginPath();
    ctx.moveTo(width - 26, 156);
    ctx.lineTo(width - 210, 156);
    ctx.lineTo(width - 210, 265);
    ctx.stroke();

    // Highlight edge along pipes
    ctx.strokeStyle = "rgba(196, 154, 82, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, 135);
    ctx.lineTo(192, 135);
    ctx.moveTo(width - 28, 153);
    ctx.lineTo(width - 207, 153);
    ctx.stroke();

    // Small brass pressure gauge
    ctx.fillStyle = "#c49a52";
    ctx.beginPath();
    ctx.arc(135, 138, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f5ebd6";
    ctx.beginPath();
    ctx.arc(135, 138, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#241911";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(135, 138);
    ctx.lineTo(139, 134);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Draw a hanging studio lantern with subtle sway.
   */
  function drawHangingLantern(ctx, x, chainTopY, chainLen, time, phase) {
    const sway = Math.sin(time * 1.4 + phase) * 3;
    const lx = x + sway;
    const ly = chainTopY + chainLen;

    ctx.save();
    // Chain
    ctx.strokeStyle = "#2c1e14";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, chainTopY);
    ctx.lineTo(lx, ly);
    ctx.stroke();

    // Lantern cap & base
    ctx.fillStyle = "#2f1f14";
    ctx.beginPath();
    ctx.moveTo(lx - 11, ly + 4);
    ctx.lineTo(lx, ly - 5);
    ctx.lineTo(lx + 11, ly + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(lx - 9, ly + 22, 18, 5);

    // Warm glass core with subtle organic candle flicker
    const pulse =
      0.84 +
      Math.sin(time * 3.7 + phase) * 0.09 +
      Math.sin(time * 8.3 + phase * 1.7) * 0.07;
    ctx.fillStyle = `rgba(245, 165, 66, ${0.92 * pulse})`;
    ctx.fillRect(lx - 6, ly + 4, 12, 18);
    ctx.strokeStyle = "#241911";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(lx - 6, ly + 4, 12, 18);

    ctx.restore();
    return { x: lx, y: ly + 13, pulse };
  }

  /**
   * Layer 2: Middle Background — Pillars, kilns, mechanical pipes, and lanterns.
   */
  function renderMiddleBackground(ctx, width, height, cameraX, time) {
    ctx.save();
    ctx.translate(-(cameraX || 0) * PARALLAX.mid, 0);

    drawMechanicalPipes(ctx, width);

    // Ancient framing pillars
    drawAncientPillar(ctx, 52, 34, height - 66, 32);
    drawAncientPillar(ctx, width - 84, 34, height - 66, 32);
    drawAncientPillar(ctx, 298, 42, height - 66, 22);
    drawAncientPillar(ctx, width - 320, 42, height - 66, 22);

    // Magical kilns tucked in studio wings (leaving center clean)
    drawMagicalKiln(ctx, 178, height - 66, time);
    drawMagicalKiln(ctx, width - 178, height - 66, time);

    // Hanging lanterns
    const lanterns = [
      drawHangingLantern(ctx, 240, 26, 72, time, 0.2),
      drawHangingLantern(ctx, width - 240, 26, 84, time, 1.8),
      drawHangingLantern(ctx, width * 0.5, 26, 52, time, 3.1)
    ];

    ctx.restore();
    return lanterns;
  }

  /**
   * Draw a stone-and-timber platform in the foreground.
   */
  function drawPlatform(ctx, x, y, w, h, material) {
    ctx.save();

    if (material === "stone") {
      const stoneGrad = ctx.createLinearGradient(x, y, x, y + h);
      stoneGrad.addColorStop(0, "#6d5b49");
      stoneGrad.addColorStop(0.35, "#514235");
      stoneGrad.addColorStop(1, "#352a21");
      ctx.fillStyle = stoneGrad;
      ctx.fillRect(x, y, w, h);

      // Stone block seams
      ctx.strokeStyle = "rgba(28, 22, 18, 0.45)";
      ctx.lineWidth = 1.2;
      for (let bx = x + 64; bx < x + w - 20; bx += 64) {
        ctx.beginPath();
        ctx.moveTo(bx, y + 6);
        ctx.lineTo(bx, y + h);
        ctx.stroke();
      }
    } else {
      const woodGrad = ctx.createLinearGradient(x, y, x, y + h);
      woodGrad.addColorStop(0, "#7c5436");
      woodGrad.addColorStop(0.5, "#5e3d25");
      woodGrad.addColorStop(1, "#3f2818");
      ctx.fillStyle = woodGrad;
      ctx.fillRect(x, y, w, h);

      // Subtle wood grain & end brackets
      ctx.strokeStyle = "rgba(28, 22, 18, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + h * 0.5);
      ctx.lineTo(x + w - 8, y + h * 0.5);
      ctx.stroke();

      ctx.fillStyle = "#2f1f14";
      ctx.fillRect(x, y, 8, h);
      ctx.fillRect(x + w - 8, y, 8, h);
    }

    // Top ink rim highlight
    ctx.fillStyle = "rgba(245, 235, 214, 0.16)";
    ctx.fillRect(x + 2, y + 1, w - 4, 2);

    if (material === "wood") {
      // One-way shelf visual cue: crisp top & side ink rim, lighter open underside
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.stroke();

      ctx.strokeStyle = "rgba(28, 22, 18, 0.4)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x + 8, y + h);
      ctx.lineTo(x + w - 8, y + h);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
    }

    ctx.restore();
  }

  /**
   * Draw tapered calligraphic ink-stroke flourish.
   */
  function drawTaperedStroke(ctx, x0, y0, cx, cy, x1, y1, maxWidth, color) {
    const steps = 18;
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

      ctx.lineWidth = Math.max(0.6, Math.sin(tm * Math.PI) * maxWidth);
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px1, py1);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Layer 3: Foreground Environment — Platforms, ink decorations, and manuscript border.
   */
  function renderForegroundEnvironment(ctx, width, height, cameraX, platforms) {
    ctx.save();
    ctx.translate(-(cameraX || 0) * PARALLAX.fore, 0);

    const activePlatforms =
      Array.isArray(platforms) && platforms.length > 0
        ? platforms
        : app.Platforms
          ? app.Platforms.DEFAULT_PLATFORMS
          : [];

    for (const plat of activePlatforms) {
      drawPlatform(ctx, plat.x, plat.y, plat.w, plat.h, plat.material);
    }

    // Calligraphic ink-stroke flourishes near outer corners
    drawTaperedStroke(ctx, 44, 88, 66, 52, 140, 44, 3.0, "rgba(28, 22, 18, 0.55)");
    drawTaperedStroke(
      ctx,
      width - 44,
      92,
      width - 66,
      52,
      width - 140,
      44,
      3.0,
      "rgba(28, 22, 18, 0.55)"
    );

    ctx.restore();

    // Manuscript border frame (fixed to viewport)
    const outer = 18;
    const goldInset = 24;
    ctx.save();
    ctx.strokeStyle = "#2f1f14";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(outer, outer, width - outer * 2, height - outer * 2);

    ctx.strokeStyle = "rgba(196, 154, 82, 0.6)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(
      goldInset,
      goldInset,
      width - goldInset * 2,
      height - goldInset * 2
    );
    ctx.restore();
  }

  /**
   * Layer 4: Decorative Particles — Soft steam/ink wisps and glowing orange embers.
   */
  function renderDecorativeParticles(ctx, width, height, cameraX, vfxEnabled) {
    if (!vfxEnabled) {
      return;
    }

    initParticles(width, height);
    ctx.save();
    ctx.translate(-(cameraX || 0) * PARALLAX.mid, 0);

    // Soft steam & magical ink wisps
    for (const w of wisps) {
      if (w.alpha <= 0.005) {
        continue;
      }
      const wGrad = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.radius);
      if (w.isInkTint) {
        wGrad.addColorStop(0, `rgba(74, 50, 34, ${w.alpha})`);
        wGrad.addColorStop(0.6, `rgba(110, 82, 52, ${w.alpha * 0.45})`);
        wGrad.addColorStop(1, "rgba(74, 50, 34, 0)");
      } else {
        wGrad.addColorStop(0, `rgba(250, 236, 212, ${w.alpha * 1.2})`);
        wGrad.addColorStop(0.6, `rgba(232, 198, 152, ${w.alpha * 0.5})`);
        wGrad.addColorStop(1, "rgba(232, 198, 152, 0)");
      }

      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing orange ember motes
    for (const p of embers) {
      if (p.alpha <= 0.01) {
        continue;
      }
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 3.6);
      glow.addColorStop(0, `rgba(255, 224, 148, ${p.alpha})`);
      glow.addColorStop(0.45, `rgba(217, 107, 39, ${p.alpha * 0.72})`);
      glow.addColorStop(1, "rgba(217, 107, 39, 0)");

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Layer 5: Lighting Effects — Warm kiln glow, lantern light pools, and vignette.
   */
  function renderLightingEffects(
    ctx,
    width,
    height,
    cameraX,
    time,
    lanterns,
    vfxEnabled
  ) {
    ctx.save();

    if (vfxEnabled) {
      ctx.save();
      ctx.translate(-(cameraX || 0) * PARALLAX.mid, 0);

      // Warm orange kiln hearth light pools with gentle breathing pulse
      const kilnPositions = [178, width - 178];
      for (const kx of kilnPositions) {
        const pulse =
          0.88 +
          Math.sin(time * 2.4 + kx) * 0.08 +
          Math.sin(time * 5.1 + kx * 0.5) * 0.04;
        const kilnGlow = ctx.createRadialGradient(
          kx,
          height - 92,
          10,
          kx,
          height - 92,
          180
        );
        kilnGlow.addColorStop(0, `rgba(232, 114, 38, ${0.26 * pulse})`);
        kilnGlow.addColorStop(0.55, `rgba(217, 107, 39, ${0.1 * pulse})`);
        kilnGlow.addColorStop(1, "rgba(217, 107, 39, 0)");
        ctx.fillStyle = kilnGlow;
        ctx.beginPath();
        ctx.arc(kx, height - 92, 180, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hanging lantern light pools
      if (Array.isArray(lanterns)) {
        for (const l of lanterns) {
          const lGlow = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, 115);
          lGlow.addColorStop(0, `rgba(245, 175, 78, ${0.22 * l.pulse})`);
          lGlow.addColorStop(0.55, `rgba(217, 107, 39, ${0.07 * l.pulse})`);
          lGlow.addColorStop(1, "rgba(217, 107, 39, 0)");
          ctx.fillStyle = lGlow;
          ctx.beginPath();
          ctx.arc(l.x, l.y, 115, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    // Subtle aged-paper edge vignette
    const vignette = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.32,
      width * 0.5,
      height * 0.5,
      width * 0.64
    );
    vignette.addColorStop(0, "rgba(28, 22, 18, 0)");
    vignette.addColorStop(1, "rgba(28, 22, 18, 0.28)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);

    ctx.restore();
  }

  /**
   * Render all environment layers in depth order.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   * @param {{ time?: number, cameraX?: number, vfxEnabled?: boolean }} options
   */
  function renderEnvironment(ctx, width, height, options) {
    const opts = options || {};
    const time = opts.time || 0;
    const cameraX = opts.cameraX || 0;
    const vfxEnabled = opts.vfxEnabled !== false;

    renderFarBackground(ctx, width, height, cameraX);
    const lanterns = renderMiddleBackground(ctx, width, height, cameraX, time);
    renderForegroundEnvironment(ctx, width, height, cameraX, opts.platforms);
    renderDecorativeParticles(ctx, width, height, cameraX, vfxEnabled);
    renderLightingEffects(ctx, width, height, cameraX, time, lanterns, vfxEnabled);
  }

  app.Environment = {
    PARALLAX,
    updateParticles,
    renderFarBackground,
    renderMiddleBackground,
    renderForegroundEnvironment,
    renderDecorativeParticles,
    renderLightingEffects,
    render: renderEnvironment
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
