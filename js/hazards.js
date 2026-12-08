/**
 * INK & EMBER — Animated Ink Spill Hazards
 *
 * Shared module for platform and floor ink spill hazards with configurable
 * positions, sizes, patrol paths, safe/warning/active state cycling,
 * glossy dark-ink rendering, and accurate collision detection.
 */
(function (app) {
  "use strict";

  const DEFAULT_CYCLE = {
    safeDuration: 2.0,
    warningDuration: 1.0,
    activeDuration: 3.4
  };

  /**
   * Normalize a hazard entry with default state-cycle timings.
   * @param {object} h
   * @param {number} index
   * @returns {object}
   */
  function normalizeHazard(h, index, cyclePreset) {
    const preset = cyclePreset || DEFAULT_CYCLE;
    const safeDuration =
      typeof h.safeDuration === "number"
        ? h.safeDuration
        : typeof preset.safeDuration === "number"
          ? preset.safeDuration
          : DEFAULT_CYCLE.safeDuration;
    const warningDuration =
      typeof h.warningDuration === "number"
        ? h.warningDuration
        : typeof preset.warningDuration === "number"
          ? preset.warningDuration
          : DEFAULT_CYCLE.warningDuration;
    const activeDuration =
      typeof h.activeDuration === "number"
        ? h.activeDuration
        : typeof preset.activeDuration === "number"
          ? preset.activeDuration
          : DEFAULT_CYCLE.activeDuration;
    const totalCycle = safeDuration + warningDuration + activeDuration;
    const stagger =
      typeof h.phaseOffset === "number"
        ? h.phaseOffset
        : (index * 1.45) % Math.max(0.1, totalCycle);

    const axis = h.axis || (typeof h.minY === "number" ? "y" : "x");
    const min =
      typeof h.min === "number"
        ? h.min
        : axis === "y"
          ? h.minY
          : h.minX;
    const max =
      typeof h.max === "number"
        ? h.max
        : axis === "y"
          ? h.maxY
          : h.maxX;

    return Object.assign({}, h, {
      axis,
      min,
      max,
      speed: typeof h.speed === "number" ? h.speed : 0,
      dir: typeof h.dir === "number" ? h.dir : 1,
      pauseTimer: typeof h.pauseTimer === "number" ? h.pauseTimer : 0,
      safeDuration,
      warningDuration,
      activeDuration,
      cycleTimer: stagger,
      hitCooldown: 0,
      inContact: false,
      state: h.alwaysActive ? "active" : computeState(stagger, safeDuration, warningDuration, activeDuration)
    });
  }

  function computeState(timer, safeDur, warnDur, activeDur) {
    const total = safeDur + warnDur + activeDur;
    if (total <= 0) {
      return "active";
    }
    const t = ((timer % total) + total) % total;
    if (t < activeDur) {
      return "active";
    }
    if (t < activeDur + safeDur) {
      return "safe";
    }
    return "warning";
  }

  /**
   * Initialize an array of hazard configs with an optional level cycle preset.
   * @param {Array<object>} hazards
   * @param {{ safeDuration?: number, warningDuration?: number, activeDuration?: number }} [cyclePreset]
   * @returns {Array<object>}
   */
  function initHazards(hazards, cyclePreset) {
    if (!Array.isArray(hazards)) {
      return [];
    }
    return hazards.map((h, idx) => normalizeHazard(h, idx, cyclePreset));
  }

  /**
   * Update movement and safe/warning/active state cycling for all hazards.
   * @param {Array<object>} hazards
   * @param {number} dt
   */
  function updateHazards(hazards, dt) {
    if (!Array.isArray(hazards)) {
      return;
    }

    const step = Math.min(Math.max(Number(dt) || 0, 0), 0.05);
    if (step <= 0) {
      return;
    }

    for (const h of hazards) {
      if (h.hitCooldown > 0) {
        h.hitCooldown = Math.max(0, h.hitCooldown - step);
      }

      // Advance state cycle unless locked active
      if (!h.alwaysActive) {
        const total = h.safeDuration + h.warningDuration + h.activeDuration;
        if (total > 0) {
          h.cycleTimer = (h.cycleTimer + step) % total;
          h.state = computeState(
            h.cycleTimer,
            h.safeDuration,
            h.warningDuration,
            h.activeDuration
          );
        }
      } else {
        h.state = "active";
      }

      // Advance patrol movement if configured
      if (!h.speed || typeof h.min !== "number" || typeof h.max !== "number") {
        continue;
      }

      if (h.pauseTimer > 0) {
        h.pauseTimer = Math.max(0, h.pauseTimer - step);
        continue;
      }

      if (h.axis === "y") {
        h.y += h.dir * h.speed * step;
        if (h.y >= h.max) {
          h.y = h.max;
          h.dir = -1;
          h.pauseTimer = 0.4;
        } else if (h.y <= h.min) {
          h.y = h.min;
          h.dir = 1;
          h.pauseTimer = 0.4;
        }
      } else {
        h.x += h.dir * h.speed * step;
        if (h.x >= h.max) {
          h.x = h.max;
          h.dir = -1;
          h.pauseTimer = 0.35;
        } else if (h.x <= h.min) {
          h.x = h.min;
          h.dir = 1;
          h.pauseTimer = 0.35;
        }
      }
    }
  }

  /**
   * Return accurate AABB collision bounds matching the visible ink spill.
   * @param {object} h
   */
  function getHazardBounds(h) {
    return {
      left: h.x - h.w * 0.5 + 2,
      right: h.x + h.w * 0.5 - 2,
      top: h.y - h.h + 2,
      bottom: h.y
    };
  }

  /**
   * Check whether the player touches any active (dangerous) ink spill.
   * Inactive ("safe") and telegraphing ("warning") spills do not harm the player.
   * @param {Array<object>} hazards
   * @param {object} player
   * @returns {boolean}
   */
  function checkHazardCollision(hazards, player) {
    if (!Array.isArray(hazards) || !player || !app.Platforms) {
      return false;
    }

    const box = app.Platforms.getPlayerBounds(player);
    let hit = false;
    for (const h of hazards) {
      if (h.state !== "active") {
        h.inContact = false;
        continue;
      }
      const hb = getHazardBounds(h);
      const overlaps =
        box.right > hb.left &&
        box.left < hb.right &&
        box.bottom > hb.top &&
        box.top < hb.bottom;

      if (!overlaps) {
        h.inContact = false;
        continue;
      }

      if (!h.inContact && !(h.hitCooldown > 0)) {
        h.inContact = true;
        h.hitCooldown = 0.45;
        hit = true;
      }
    }
    return hit;
  }

  /**
   * Render all ink spill hazards with distinct safe, warning, and active visuals.
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array<object>} hazards
   * @param {number} t Elapsed time in seconds
   * @param {boolean} vfxEnabled
   */
  function drawHazards(ctx, hazards, t, vfxEnabled) {
    if (!Array.isArray(hazards) || hazards.length === 0) {
      return;
    }

    ctx.save();
    for (const h of hazards) {
      // Predictable dotted patrol track for moving hazards
      if (h.speed > 0 && typeof h.min === "number" && typeof h.max === "number") {
        ctx.strokeStyle = "rgba(28, 22, 18, 0.24)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        if (h.axis === "y") {
          ctx.moveTo(h.x, h.min);
          ctx.lineTo(h.x, h.max);
        } else {
          ctx.moveTo(h.min, h.y - 2);
          ctx.lineTo(h.max, h.y - 2);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const cx = h.x;
      const cy = h.y - h.h * 0.45;
      const rx = h.w * 0.5;
      const ry = h.h * 0.55;

      if (h.state === "safe") {
        // Dormant / inactive ink residue (clearly safe)
        ctx.fillStyle = "rgba(38, 30, 26, 0.28)";
        ctx.beginPath();
        ctx.ellipse(cx, h.y - h.h * 0.25, rx * 0.92, ry * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(66, 52, 42, 0.36)";
        ctx.lineWidth = 1.25;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }

      if (h.state === "warning") {
        // Clear warning indicator before becoming active
        const pulse = 0.5 + 0.5 * Math.sin(t * 16);
        ctx.fillStyle = `rgba(30, 22, 18, ${0.46 + pulse * 0.2})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1, rx * 0.95, ry * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();

        if (vfxEnabled) {
          ctx.strokeStyle = `rgba(232, 126, 50, ${0.45 + pulse * 0.45})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx * (1.15 + pulse * 0.16), ry * (1.1 + pulse * 0.15), 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Warning spark badge
        ctx.fillStyle = `rgba(245, 193, 108, ${0.65 + pulse * 0.35})`;
        ctx.beginPath();
        ctx.arc(cx, h.y - h.h - 6 - pulse * 2, 2.8, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      // Active dangerous ink spill: animated dark ink + subtle glossy highlight
      if (h.pauseTimer > 0 && vfxEnabled) {
        const ringAlpha = 0.35 + Math.sin(t * 20) * 0.25;
        ctx.strokeStyle = `rgba(217, 107, 39, ${ringAlpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * 1.38, ry * 1.35, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const wobble = vfxEnabled ? Math.sin(t * 6 + cx * 0.05) * 0.8 : 0;

      // Dark ink outer rim
      ctx.fillStyle = "#120d0b";
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx + wobble * 0.5, ry - wobble * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glossy sheen across upper curve of the ink spill
      ctx.fillStyle = "rgba(186, 174, 165, 0.22)";
      ctx.beginPath();
      ctx.ellipse(
        cx - rx * 0.22,
        cy - ry * 0.32,
        rx * 0.48,
        ry * 0.22,
        -0.14,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Active ember-crimson danger core
      ctx.fillStyle = "rgba(201, 68, 56, 0.82)";
      ctx.beginPath();
      ctx.arc(cx + h.dir * 4, cy - ry * 0.12, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  app.Hazards = {
    DEFAULT_CYCLE,
    init: initHazards,
    update: updateHazards,
    checkCollision: checkHazardCollision,
    draw: drawHazards,
    getBounds: getHazardBounds
  };
})(window.InkAndEmber = window.InkAndEmber || {});
