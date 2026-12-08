/**
 * INK & EMBER — Reusable Interactive Pyrometer Machine System
 *
 * Provides shared pyrometer machine creation, proximity-gated activation,
 * smooth activation/deactivation glow animation, Idle/Active/Regulating states,
 * selected-colour gem display, kiln connection indicator, and invalid-action toast.
 */
(function (app) {
  "use strict";

  const COLOR_HEX_MAP = {
    cobalt: "#3d7ab8",
    amber: "#f29f38",
    crimson: "#c94438",
    red: "#d94438",
    blue: "#3b7dd8",
    yellow: "#e8b931",
    green: "#3f9c5a"
  };

  const COLOR_LABELS = {
    cobalt: "Cobalt",
    amber: "Amber",
    crimson: "Crimson",
    red: "Red",
    blue: "Blue",
    yellow: "Yellow",
    green: "Green"
  };

  const COLOR_SYMBOLS = {
    cobalt: "◆",
    amber: "☀",
    crimson: "▲",
    red: "✦",
    blue: "●",
    yellow: "★",
    green: "❖"
  };

  const animCache = new Map();
  const successRingCache = new Map();
  let toastTimer = 0;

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

  /**
   * Return clear machine operating state: IDLE, ACTIVE, REGULATING, or CONNECTED.
   */
  function getOperatingState(machine) {
    if (!machine) {
      return "IDLE";
    }
    if (machine.completed) {
      return "CONNECTED";
    }
    if (machine.isOpen && machine.selectedColor === machine.targetColor) {
      return "REGULATING";
    }
    if (machine.isOpen) {
      return "ACTIVE";
    }
    return "IDLE";
  }

  /**
   * Show brief immediate feedback when the player attempts an invalid interaction.
   * @param {string} message
   */
  function showFeedbackToast(message) {
    const toastEl = document.getElementById("pyroToast");
    if (!toastEl) {
      return;
    }
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    toastTimer = setTimeout(() => {
      toastTimer = 0;
      toastEl.classList.remove("is-visible");
    }, 1800);
  }

  /**
   * Update a station's fragile core integrity based on kiln temperature.
   * Recovers in safe zone, drains gently in warning zone, drains rapidly in critical.
   * @param {object} station
   * @param {number} dt
   * @param {{ criticalDrain?: number, warningDrain?: number, recoverRate?: number }} [opts]
   * @returns {boolean} True if core integrity reached 0
   */
  function updateCoreIntegrity(station, dt, opts) {
    if (!station) {
      return false;
    }
    if (typeof station.coreIntegrity !== "number") {
      station.coreIntegrity = 100;
    }

    const cfg = opts || {};
    const recoverRate = typeof cfg.recoverRate === "number" ? cfg.recoverRate : 16;
    const warningDrain = typeof cfg.warningDrain === "number" ? cfg.warningDrain : 3.2;
    const criticalDrain = typeof cfg.criticalDrain === "number" ? cfg.criticalDrain : 22;

    if (station.completed) {
      station.coreIntegrity = Math.min(100, station.coreIntegrity + 30 * dt);
      return false;
    }

    const safeMin = typeof station.safeMin === "number" ? station.safeMin : 42;
    const safeMax = typeof station.safeMax === "number" ? station.safeMax : 68;
    const temp = typeof station.temperature === "number" ? station.temperature : 50;

    if (temp >= safeMin && temp <= safeMax) {
      station.coreIntegrity = Math.min(100, station.coreIntegrity + recoverRate * dt);
    } else if (temp < 20 || temp > 80) {
      station.coreIntegrity = Math.max(0, station.coreIntegrity - criticalDrain * dt);
    } else {
      station.coreIntegrity = Math.max(0, station.coreIntegrity - warningDrain * dt);
    }

    return station.coreIntegrity <= 0;
  }

  /**
   * Update the live Core Integrity bar in the HUD.
   * @param {object|null} station
   */
  function updateCoreHud(station) {
    const gauge = document.getElementById("hudCoreGauge");
    const label = document.getElementById("hudCoreLabel");
    const fill = document.getElementById("hudCoreFill");
    const stateEl = document.getElementById("hudCoreState");
    if (!gauge || !label || !fill || !stateEl) {
      return;
    }

    if (!station) {
      gauge.classList.remove("is-visible");
      return;
    }

    gauge.classList.add("is-visible");
    const integrity = Math.round(
      typeof station.coreIntegrity === "number" ? station.coreIntegrity : 100
    );
    label.textContent = `CORE ${integrity}%`;
    fill.style.width = `${Math.max(0, Math.min(100, integrity))}%`;
    fill.classList.toggle("is-low", integrity < 35);
    fill.classList.toggle("is-safe", integrity >= 65);

    if (station.completed) {
      stateEl.textContent = "PROTECTED ✓";
      stateEl.className = "hud-core-state is-safe";
    } else if (integrity < 35) {
      stateEl.textContent = "LOW!";
      stateEl.className = "hud-core-state is-low";
    } else {
      stateEl.textContent = "STABLE";
      stateEl.className = "hud-core-state";
    }
  }

  /**
   * Update the live Kiln Temperature Gauge in the main HUD.
   * @param {object|null} station
   */
  function updateKilnHud(station) {
    updateCoreHud(station);
    const gauge = document.getElementById("hudKilnGauge");
    const label = document.getElementById("hudTempLabel");
    const safeEl = document.getElementById("hudTempSafe");
    const fillEl = document.getElementById("hudTempFill");
    const cueEl = document.getElementById("hudTempCue");
    if (!gauge || !label || !safeEl || !fillEl || !cueEl) {
      return;
    }

    if (!station || typeof station.temperature !== "number") {
      gauge.classList.remove("is-visible", "is-regulated");
      return;
    }

    gauge.classList.add("is-visible");
    gauge.classList.toggle("is-regulated", Boolean(station.completed));
    const temp = Math.round(station.temperature);
    const safeMin = typeof station.safeMin === "number" ? station.safeMin : 42;
    const safeMax = typeof station.safeMax === "number" ? station.safeMax : 68;
    const inSafe = temp >= safeMin && temp <= safeMax;

    label.textContent = `KILN ${temp}° (${safeMin}–${safeMax}°)`;
    safeEl.style.left = `${safeMin}%`;
    safeEl.style.width = `${Math.max(4, safeMax - safeMin)}%`;
    fillEl.style.width = `${Math.max(0, Math.min(100, temp))}%`;
    fillEl.classList.toggle("is-safe", inSafe || Boolean(station.completed));

    if (station.completed) {
      cueEl.textContent = "Kiln regulated • Core protected ✓";
      cueEl.className = "hud-kiln-cue is-safe";
    } else if (inSafe) {
      cueEl.textContent = "Temperature stable ✓";
      cueEl.className = "hud-kiln-cue is-safe";
    } else if (temp < safeMin) {
      cueEl.textContent = "Temperature too low ↑";
      cueEl.className = "hud-kiln-cue";
    } else {
      cueEl.textContent = "Temperature too high ↓";
      cueEl.className = "hud-kiln-cue";
    }
  }

  /**
   * Update the shared modal's visible Kiln Regulation Progress bar.
   * @param {object|null} machine
   */
  function updateRegulationProgress(machine) {
    const wrap = document.getElementById("pyroHoldWrap");
    const fill = document.getElementById("pyroHoldFill");
    if (!wrap || !fill) {
      return;
    }

    if (!machine) {
      wrap.classList.remove("is-visible");
      fill.style.width = "0%";
      return;
    }

    if ("selectedColor" in machine) {
      updateSelectedColorHud(machine.selectedColor);
    }

    wrap.classList.add("is-visible");
    const pct = machine.completed
      ? 100
      : machine.holdRequired && machine.holdRequired > 0
        ? Math.min(100, Math.round((machine.holdTimer / machine.holdRequired) * 100))
        : 0;
    fill.style.width = `${pct}%`;
    fill.classList.toggle("is-complete", Boolean(machine.completed));
  }

  /**
   * Render a glowing magical pyrometer machine with smooth activation animation,
   * operating state label, selected colour gem, kiln link line, and [E] cue.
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

    // Smooth activation / deactivation interpolation (0..1)
    const key = `${machine.id}:${px}:${py}`;
    const prevLevel = animCache.get(key) || 0;
    const targetLevel = machine.isOpen || machine.completed ? 1 : 0;
    const level = prevLevel + (targetLevel - prevLevel) * 0.16;
    animCache.set(key, level);

    // Track kiln completion success ring animation (0 -> 1)
    let ringState = successRingCache.get(key);
    if (!ringState) {
      ringState = { wasCompleted: Boolean(machine.completed), ring: 0 };
    }
    if (machine.completed && !ringState.wasCompleted) {
      ringState.ring = 1;
    }
    ringState.wasCompleted = Boolean(machine.completed);
    if (ringState.ring > 0) {
      ringState.ring = Math.max(0, ringState.ring - 0.03);
    }
    successRingCache.set(key, ringState);

    ctx.save();

    // Glowing kiln connection conduit when machine is connected/calibrated
    if (
      machine.completed &&
      typeof machine.coreX === "number" &&
      typeof machine.coreY === "number"
    ) {
      const linkAlpha = 0.45 + Math.sin(time * 4) * 0.15;
      ctx.strokeStyle = `rgba(111, 207, 127, ${linkAlpha})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(px, py - 16);
      ctx.lineTo(machine.coreX, machine.coreY - 16);
      ctx.stroke();
      ctx.setLineDash([]);
    }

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
      opState === "CONNECTED"
        ? "#2d4c3e"
        : opState === "REGULATING"
          ? "#694222"
          : opState === "ACTIVE"
            ? "#5d3920"
            : "#3f2b1d";
    ctx.strokeStyle = "#1c1612";
    ctx.lineWidth = 2;
    ctx.fillRect(px - 18, py - 32, 36, 32);
    ctx.strokeRect(px - 18, py - 32, 36, 32);

    // Selected filament colour gem on pedestal
    if (machine.selectedColor && COLOR_HEX_MAP[machine.selectedColor]) {
      ctx.fillStyle = COLOR_HEX_MAP[machine.selectedColor];
      ctx.beginPath();
      ctx.arc(px, py - 16, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Antique gold collar
    ctx.fillStyle = opState === "CONNECTED" ? "#6fcf7f" : "#c49a52";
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

    // Smoothly expanding glowing filament aura
    if (vfxEnabled) {
      const pulse = 0.85 + Math.sin(time * 4.2 + machine.id) * 0.15;
      const glowColor = opState === "CONNECTED" ? "#6fcf7f" : machine.targetHex;
      const radius = 26 + level * 12;
      const glow = ctx.createRadialGradient(px, py - 47, 2, px, py - 47, radius);
      glow.addColorStop(0, glowColor);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = (0.42 + level * 0.34) * pulse;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py - 47, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Filament core
    ctx.fillStyle = opState === "CONNECTED" ? "#6fcf7f" : machine.targetHex;
    ctx.beginPath();
    ctx.arc(px, py - 47, 7 + level * 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Radial kiln regulation progress arc around dome
    if (
      machine.holdRequired > 0 &&
      machine.holdTimer > 0 &&
      !machine.completed
    ) {
      const progress = Math.min(1, machine.holdTimer / machine.holdRequired);
      ctx.strokeStyle = "#6fcf7f";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(
        px,
        py - 47,
        16,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + Math.PI * 2 * progress
      );
      ctx.stroke();
    }

    // Expanding success ring when kiln regulation completes
    if (ringState.ring > 0) {
      ctx.strokeStyle = `rgba(111, 207, 127, ${ringState.ring})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py - 42, 18 + (1 - ringState.ring) * 28, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Highlight the pyrometer with a warm golden-emerald ring when colour matches
    if (
      machine.selectedColor &&
      machine.selectedColor === machine.targetColor &&
      !machine.completed
    ) {
      const matchAlpha = 0.55 + Math.sin(time * 5.5) * 0.2;
      ctx.strokeStyle = `rgba(111, 207, 127, ${matchAlpha})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(px, py - 47, 17, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Operating state label (IDLE / ACTIVE / REGULATING / CONNECTED)
    const stateLabel = opts.label || opState;
    ctx.fillStyle = opState === "CONNECTED" ? "#235c36" : "#241911";
    ctx.font = 'bold 10px Georgia, "Palatino Linotype", serif';
    ctx.textAlign = "center";
    const reqSymbol = machine.targetColor ? COLOR_SYMBOLS[machine.targetColor] || "" : "";
    ctx.fillText(reqSymbol ? `${reqSymbol} ${stateLabel}` : stateLabel, px, py - 66);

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

  /**
   * Update the compact selected-filament indicator in the HUD with accessible symbol.
   * @param {string|null} colorId
   */
  function updateSelectedColorHud(colorId) {
    const badge = document.getElementById("hudFilamentBadge");
    if (!badge) {
      return;
    }
    if (!colorId || !COLOR_HEX_MAP[colorId]) {
      badge.classList.remove("is-visible");
      badge.innerHTML = "";
      return;
    }
    const label = COLOR_LABELS[colorId] || colorId;
    const symbol = COLOR_SYMBOLS[colorId] || "";
    badge.classList.add("is-visible");
    badge.innerHTML = `<span class="swatch" style="background:${COLOR_HEX_MAP[colorId]}"></span> ${symbol} ${label}`;
  }

  /**
   * Bind keyboard colour cycling (C / 1-4) and HUD sync when Pyrometer modal is open.
   */
  function bindColorControls() {
    const modal = document.getElementById("pyrometerModal");
    if (!modal) {
      return;
    }

    function getVisibleColorButtons() {
      return Array.from(modal.querySelectorAll("[data-pyro-color]")).filter(
        (btn) => btn.offsetParent !== null
      );
    }

    modal.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-pyro-color]");
      if (btn) {
        updateSelectedColorHud(btn.dataset.pyroColor);
        const pill = document.getElementById("pyroTargetPill");
        if (pill) {
          pill.classList.remove("is-match-flash");
          void pill.offsetWidth;
          pill.classList.add("is-match-flash");
        }
      }
    });

    window.addEventListener("keydown", (event) => {
      if (!modal.classList.contains("is-open")) {
        return;
      }

      const key = event.key.toLowerCase();
      const buttons = getVisibleColorButtons();
      if (buttons.length === 0) {
        return;
      }

      if (key === "c") {
        event.preventDefault();
        const chosenIdx = buttons.findIndex((b) =>
          b.classList.contains("is-chosen")
        );
        const nextIdx = (chosenIdx + 1) % buttons.length;
        buttons[nextIdx].click();
        return;
      }

      if (key >= "1" && key <= "4") {
        const idx = Number(key) - 1;
        if (buttons[idx]) {
          event.preventDefault();
          buttons[idx].click();
        }
      }
    });
  }

  window.addEventListener("DOMContentLoaded", bindColorControls);

  app.Pyrometer = {
    createMachine,
    isPlayerNear,
    isTempSafe,
    isTempCritical,
    isColorMatched,
    getOperatingState,
    showFeedbackToast,
    updateRegulationProgress,
    updateSelectedColorHud,
    updateCoreIntegrity,
    updateCoreHud,
    updateKilnHud,
    drawMachine
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
