/**
 * INK & EMBER — Reusable Interactive Pyrometer Machine System
 *
 * Provides shared pyrometer machine creation, proximity-gated activation,
 * operating state evaluation (STANDBY / ACTIVE / CALIBRATED), and
 * glowing parchment-fantasy Canvas rendering for single or multi-machine levels.
 */
(function (app) {
  "use strict";

  /**
   * Create a reusable pyrometer machine instance.
   * @param {object} config
   */
  function createMachine(config) {
    const cfg = config || {};
    return {
      id: cfg.id || 0,
      name: cfg.name || "Pyrometer",
      x: cfg.x || 0,
      y: cfg.y || 0,
      coreX: cfg.coreX,
      coreY: cfg.coreY,
      targetColor: cfg.targetColor || "amber",
      targetLabel: cfg.targetLabel || "Amber Glow",
      targetHex: cfg.targetHex || "#f29f38",
      safeMin: typeof cfg.safeMin === "number" ? cfg.safeMin : 42,
      safeMax: typeof cfg.safeMax === "number" ? cfg.safeMax : 68,
      holdRequired: typeof cfg.holdRequired === "number" ? cfg.holdRequired : 0,
      temperature: typeof cfg.temperature === "number" ? cfg.temperature : 76,
      selectedColor: null,
      holdTimer: 0,
      criticalTimer: 0,
      isOpen: false,
      completed: false,
      radiusX: cfg.radiusX || 62,
      radiusY: cfg.radiusY || 48
    };
  }

  /**
   * Enforce proximity-gated interaction so machines cannot be activated remotely.
   */
  function isPlayerNear(machine, player) {
    if (!machine || !player) {
      return false;
    }
    return (
      Math.abs(player.x - machine.x) < machine.radiusX &&
      Math.abs(player.y - machine.y) < machine.radiusY
    );
  }

  function isTempSafe(machine) {
    return (
      machine.temperature >= machine.safeMin &&
      machine.temperature <= machine.safeMax
    );
  }

  function isTempCritical(machine) {
    return machine.temperature < 20 || machine.temperature > 80;
  }

  function isColorMatched(machine) {
    return machine.selectedColor === machine.targetColor;
  }

  function getOperatingState(machine) {
    if (!machine) {
      return "STANDBY";
    }
    if (machine.completed) {
      return "CALIBRATED";
    }
    if (machine.isOpen) {
      return "ACTIVE";
    }
    return "STANDBY";
  }

  /**
   * Render a glowing magical pyrometer machine with operating state and [E] indicator.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} machine
   * @param {number} time
   * @param {{ vfxEnabled?: boolean, isNear?: boolean, label?: string }} [options]
   */
  function drawMachine(ctx, machine, time, options) {
    if (!machine) {
      return;
    }
    const opts = options || {};
    const vfxEnabled = opts.vfxEnabled !== false;
    const isNear = Boolean(opts.isNear);
    const px = machine.x;
    const py = machine.y;
    const opState = getOperatingState(machine);

    ctx.save();

    // Proximity activation ring on platform surface
    if (isNear && !machine.completed) {
      const ringAlpha = 0.45 + Math.sin(time * 6) * 0.25;
      ctx.strokeStyle = `rgba(224, 184, 110, ${ringAlpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py - 2, 28, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Brass-and-iron housing
    ctx.fillStyle =
      opState === "CALIBRATED"
        ? "#2d4c3e"
        : opState === "ACTIVE"
          ? "#5d3920"
          : "#3f2b1d";
    ctx.strokeStyle = "#1c1612";
    ctx.lineWidth = 2;
    ctx.fillRect(px - 18, py - 32, 36, 32);
    ctx.strokeRect(px - 18, py - 32, 36, 32);

    // Antique gold collar
    ctx.fillStyle = opState === "CALIBRATED" ? "#6fcf7f" : "#c49a52";
    ctx.fillRect(px - 21, py - 36, 42, 5);

    // Glass filament dome
    ctx.fillStyle = "rgba(32, 24, 18, 0.88)";
    ctx.beginPath();
    ctx.arc(px, py - 47, 14, Math.PI, 0, false);
    ctx.lineTo(px + 14, py - 36);
    ctx.lineTo(px - 14, py - 36);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#c49a52";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glowing filament aura
    if (vfxEnabled) {
      const pulse = 0.85 + Math.sin(time * 4.2 + machine.id) * 0.15;
      const glowColor = opState === "CALIBRATED" ? "#6fcf7f" : machine.targetHex;
      const glow = ctx.createRadialGradient(px, py - 47, 2, px, py - 47, 30);
      glow.addColorStop(0, glowColor);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = (opState === "ACTIVE" ? 0.72 : 0.5) * pulse;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py - 47, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Filament core
    ctx.fillStyle = opState === "CALIBRATED" ? "#6fcf7f" : machine.targetHex;
    ctx.beginPath();
    ctx.arc(px, py - 47, 7, 0, Math.PI * 2);
    ctx.fill();

    // Operating state / custom label
    const stateLabel =
      opts.label ||
      (opState === "CALIBRATED"
        ? "CALIBRATED"
        : opState === "ACTIVE"
          ? "ACTIVE"
          : "PYROMETER");
    ctx.fillStyle = opState === "CALIBRATED" ? "#235c36" : "#241911";
    ctx.font = 'bold 10px Georgia, "Palatino Linotype", serif';
    ctx.textAlign = "center";
    ctx.fillText(stateLabel, px, py - 66);

    // Clear in-world [E] interaction indicator when player is close
    if (isNear && !machine.completed) {
      const bob = Math.sin(time * 5) * 2;
      ctx.fillStyle = "#2f1f14";
      ctx.strokeStyle = "#e0b86e";
      ctx.lineWidth = 1.4;
      ctx.fillRect(px - 14, py - 92 + bob, 28, 16);
      ctx.strokeRect(px - 14, py - 92 + bob, 28, 16);

      ctx.fillStyle = "#f6ede0";
      ctx.font = 'bold 10px Georgia, "Palatino Linotype", serif';
      ctx.fillText("[E]", px, py - 81 + bob);
    }

    ctx.restore();
  }

  app.Pyrometer = {
    createMachine,
    isPlayerNear,
    isTempSafe,
    isTempCritical,
    isColorMatched,
    getOperatingState,
    drawMachine
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
