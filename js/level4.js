/**
 * INK & EMBER — Level 4: Moving Manuscripts
 *
 * Ancient floating manuscript library featuring giant parchment scrolls,
 * horizontal & vertical moving rune platforms, moving ink hazards,
 * Cobalt pyrometer calibration, Fragile Core protection, and dual-battery dashing.
 */
(function (app) {
  "use strict";

  const PYROMETER = {
    x: 710,
    y: 334,
    targetColor: "cobalt",
    targetLabel: "Cobalt Ink",
    targetHex: "#3d7ab8"
  };

  const FRAGILE_CORE = { x: 782, y: 334 };
  const EXIT_PORTAL = { x: 175, y: 246 };

  const TEMP_SAFE_MIN = 44;
  const TEMP_SAFE_MAX = 68;
  const CRITICAL_DANGER_DURATION = 5.0;

  const OBJECTIVES = [
    "Cross the first moving manuscript platforms",
    "Ride the vertical scroll lift to the upper library",
    "Avoid the moving ink hazards on the floor",
    "Reach & activate the Pyrometer in the upper library",
    "Match the displayed Cobalt filament colour",
    "Regulate kiln temperature into the safe zone (44°–68°)",
    "Protect the Fragile Core & cross the upper scroll",
    "Enter the glowing Exit Portal on the upper left"
  ];

  function createPlatforms() {
    return [
      // Main library floor
      { x: 20, y: 532, w: 960, h: 48, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Upper library section (Pyrometer & Core)
      { x: 635, y: 334, w: 185, h: 22, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Exit Portal library alcove
      { x: 105, y: 246, w: 155, h: 22, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Moving Platform 1: Horizontal manuscript ferry
      {
        x: 210,
        y: 454,
        w: 118,
        h: 18,
        material: "wood",
        isMoving: true,
        axis: "x",
        min: 200,
        max: 375,
        speed: 68,
        dir: 1,
        dx: 0,
        dy: 0,
        landingPulse: 0
      },
      // Moving Platform 2: Vertical manuscript lift
      {
        x: 500,
        y: 446,
        w: 112,
        h: 18,
        material: "wood",
        isMoving: true,
        axis: "y",
        min: 338,
        max: 450,
        speed: 52,
        dir: -1,
        dx: 0,
        dy: 0,
        landingPulse: 0
      },
      // Moving Platform 3: Upper horizontal scroll bridge
      {
        x: 420,
        y: 268,
        w: 115,
        h: 18,
        material: "wood",
        isMoving: true,
        axis: "x",
        min: 285,
        max: 505,
        speed: 74,
        dir: -1,
        dx: 0,
        dy: 0,
        landingPulse: 0
      }
    ];
  }

  function createHazards() {
    return [
      {
        x: 330,
        y: 532,
        w: 32,
        h: 15,
        minX: 240,
        maxX: 540,
        speed: 90,
        dir: 1,
        pauseTimer: 0
      },
      {
        x: 780,
        y: 532,
        w: 30,
        h: 15,
        minX: 630,
        maxX: 890,
        speed: 86,
        dir: -1,
        pauseTimer: 0
      }
    ];
  }

  function createScrollMotes() {
    const motes = [];
    for (let i = 0; i < 12; i++) {
      motes.push({
        x: 110 + (i * 78) % 820,
        y: 120 + (i * 47) % 240,
        phase: i * 0.7,
        radius: 1.5 + (i % 3) * 0.6
      });
    }
    return motes;
  }

  function createLevel4Controller(options) {
    const opts = options || {};
    const onCompleteLevel = opts.onCompleteLevel;
    const onReturnMenu = opts.onReturnMenu;

    const hudObjectiveEl = document.getElementById("hudObjectiveText");
    const hudStepBadgeEl = document.getElementById("hudStepBadge");
    const hudBatteriesEl = document.getElementById("hudBatteries");
    const bat1FillEl = document.getElementById("battery1Fill");
    const bat2FillEl = document.getElementById("battery2Fill");
    const batWarnEl = document.getElementById("batteryWarning");
    const hudPromptBtn = document.getElementById("btnInteractPrompt");
    const pyroModalEl = document.getElementById("pyrometerModal");
    const pyroTargetPillEl = document.getElementById("pyroTargetPill");
    const pyroFeedbackEl = document.getElementById("pyroFeedback");
    const pyroTempFillEl = document.getElementById("pyroTempFill");
    const pyroTempSafeZoneEl = document.getElementById("pyroTempSafeZone");
    const pyroTempValueEl = document.getElementById("pyroTempValue");
    const pyroCoreStatusEl = document.getElementById("pyroCoreStatus");
    const victoryModalEl = document.getElementById("levelVictoryModal");
    const victoryTitleEl = document.getElementById("victoryLevelTitle");
    const victoryCopyEl = document.getElementById("victoryLevelCopy");
    const gameOverModalEl = document.getElementById("levelGameOverModal");
    const gameOverReasonEl = document.getElementById("gameOverReason");

    const state = {
      active: false,
      stepIndex: 0,
      platforms: createPlatforms(),
      hazards: createHazards(),
      motes: createScrollMotes(),
      nearPyrometer: false,
      panelOpen: false,
      selectedColor: null,
      temperature: 24,
      coreIntegrity: 100,
      criticalTimer: 0,
      machineCalibrated: false,
      portalUnlocked: false,
      completed: false,
      failed: false,
      failureReason: "",
      time: 0
    };

    function isTempSafe() {
      return (
        state.temperature >= TEMP_SAFE_MIN &&
        state.temperature <= TEMP_SAFE_MAX
      );
    }

    function isTempCritical() {
      return state.temperature < 20 || state.temperature > 80;
    }

    function triggerFailure(reason) {
      state.failed = true;
      state.failureReason = reason;
      state.panelOpen = false;
      updateHud();
    }

    function isColorMatched() {
      return state.selectedColor === PYROMETER.targetColor;
    }

    function advanceStepTo(nextIndex) {
      if (nextIndex > state.stepIndex) {
        state.stepIndex = Math.min(nextIndex, OBJECTIVES.length - 1);
      }
    }

    function updateBatteryHud(player) {
      if (!hudBatteriesEl) {
        return;
      }
      hudBatteriesEl.classList.toggle("is-visible", state.active);
      if (!state.active || !player || !Array.isArray(player.batteries)) {
        return;
      }
      const b1 = Math.round(player.batteries[0]);
      const b2 = Math.round(player.batteries[1]);
      if (bat1FillEl) {
        bat1FillEl.style.width = `${b1}%`;
        bat1FillEl.classList.toggle("is-low", b1 < 50);
      }
      if (bat2FillEl) {
        bat2FillEl.style.width = `${b2}%`;
        bat2FillEl.classList.toggle("is-low", b2 < 50);
      }
      if (batWarnEl) {
        batWarnEl.classList.toggle("is-visible", b1 < 50 && b2 < 50);
      }
    }

    function updateHud(player) {
      if (!state.active) {
        return;
      }
      if (app.Pyrometer && app.Pyrometer.updateKilnHud) {
        app.Pyrometer.updateKilnHud({
          temperature: state.temperature,
          coreIntegrity: state.coreIntegrity,
          safeMin: TEMP_SAFE_MIN,
          safeMax: TEMP_SAFE_MAX,
          completed: state.machineCalibrated
        });
      }
      if (app.Pyrometer && app.Pyrometer.updateRegulationProgress) {
        app.Pyrometer.updateRegulationProgress(null);
      }

      updateBatteryHud(player);

      if (hudStepBadgeEl) {
        const displayStep = state.completed
          ? OBJECTIVES.length
          : state.stepIndex + 1;
        hudStepBadgeEl.textContent = `L4 • OBJECTIVE ${displayStep}/${OBJECTIVES.length}`;
      }
      if (hudObjectiveEl) {
        hudObjectiveEl.textContent = state.completed
          ? "Level 4 Complete! Continue to Level 5 or replay."
          : state.failed
            ? "Overwhelmed by ink spill! Restart to try again."
            : OBJECTIVES[state.stepIndex];
      }
      if (hudPromptBtn) {
        const showPrompt =
          state.nearPyrometer &&
          !state.panelOpen &&
          !state.completed &&
          !state.failed;
        hudPromptBtn.classList.toggle("is-visible", showPrompt);
      }
      if (pyroModalEl) {
        pyroModalEl.classList.toggle("is-open", state.panelOpen);
        pyroModalEl.setAttribute("aria-hidden", String(!state.panelOpen));
        pyroModalEl.classList.remove("is-level3-colors");
      }
      if (victoryModalEl) {
        victoryModalEl.classList.toggle("is-open", state.completed);
        victoryModalEl.setAttribute("aria-hidden", String(!state.completed));
        if (state.completed) {
          if (victoryTitleEl) {
            victoryTitleEl.textContent = "LEVEL 04 — MOVING MANUSCRIPTS";
          }
          if (victoryCopyEl) {
            victoryCopyEl.textContent =
              "You rode the floating manuscript scrolls, matched the Cobalt filament, stabilized the upper library kiln, and unlocked Level 5!";
          }
        }
      }
      if (gameOverModalEl) {
        gameOverModalEl.classList.toggle("is-open", state.failed);
        gameOverModalEl.setAttribute("aria-hidden", String(!state.failed));
        if (state.failed && gameOverReasonEl) {
          gameOverReasonEl.textContent = state.failureReason;
        }
      }

      updatePyrometerPanelUi();
    }

    function updatePyrometerPanelUi() {
      if (!state.active) {
        return;
      }
      if (app.Pyrometer && app.Pyrometer.updateKilnHud) {
        app.Pyrometer.updateKilnHud({
          temperature: state.temperature,
          coreIntegrity: state.coreIntegrity,
          safeMin: TEMP_SAFE_MIN,
          safeMax: TEMP_SAFE_MAX,
          completed: state.machineCalibrated
        });
      }
      if (app.Pyrometer && app.Pyrometer.updateRegulationProgress) {
        app.Pyrometer.updateRegulationProgress(null);
      }
      if (pyroTargetPillEl) {
        pyroTargetPillEl.innerHTML =
          '<span class="swatch swatch--cobalt"></span> Cobalt Ink';
      }
      if (pyroTempSafeZoneEl) {
        pyroTempSafeZoneEl.style.left = `${TEMP_SAFE_MIN}%`;
        pyroTempSafeZoneEl.style.width = `${TEMP_SAFE_MAX - TEMP_SAFE_MIN}%`;
      }
      if (pyroTempFillEl) {
        pyroTempFillEl.style.width = `${state.temperature}%`;
        pyroTempFillEl.classList.toggle("is-safe", isTempSafe());
      }
      if (pyroTempValueEl) {
        pyroTempValueEl.textContent = `${state.temperature}°`;
      }
      if (pyroCoreStatusEl) {
        if (isTempSafe()) {
          pyroCoreStatusEl.textContent = "Fragile Core: Protected & Stable";
          pyroCoreStatusEl.className = "core-status is-safe";
        } else if (isTempCritical() && !state.machineCalibrated) {
          const left = Math.max(0, CRITICAL_DANGER_DURATION - state.criticalTimer);
          pyroCoreStatusEl.textContent = `CRITICAL! Core fails in ${left.toFixed(1)}s`;
          pyroCoreStatusEl.className = "core-status is-unsafe";
        } else {
          pyroCoreStatusEl.textContent =
            state.temperature > TEMP_SAFE_MAX
              ? "Fragile Core: Overheating! Cool kiln"
              : "Fragile Core: Too Cold! Heat kiln";
          pyroCoreStatusEl.className = "core-status is-unsafe";
        }
      }

      if (pyroModalEl) {
        pyroModalEl.querySelectorAll("[data-pyro-color]").forEach((btn) => {
          btn.classList.toggle(
            "is-chosen",
            btn.dataset.pyroColor === state.selectedColor
          );
        });
      }

      if (pyroFeedbackEl) {
        if (!state.selectedColor) {
          pyroFeedbackEl.textContent =
            "Select Cobalt to match the library filament.";
          pyroFeedbackEl.className = "pyro-feedback";
        } else if (!isColorMatched()) {
          pyroFeedbackEl.textContent =
            "Colour mismatch! Match the Cobalt filament.";
          pyroFeedbackEl.className = "pyro-feedback is-error";
        } else if (!isTempSafe()) {
          pyroFeedbackEl.textContent =
            "Cobalt matched! Heat kiln into 44°–68°.";
          pyroFeedbackEl.className = "pyro-feedback is-warn";
        } else {
          pyroFeedbackEl.textContent =
            "Calibrated! Core protected & Exit Portal unlocked.";
          pyroFeedbackEl.className = "pyro-feedback is-ok";
        }
      }
    }

    function evaluateCalibration() {
      if (!state.active) {
        return;
      }
      if (app.Pyrometer && app.Pyrometer.updateKilnHud) {
        app.Pyrometer.updateKilnHud({
          temperature: state.temperature,
          coreIntegrity: state.coreIntegrity,
          safeMin: TEMP_SAFE_MIN,
          safeMax: TEMP_SAFE_MAX,
          completed: state.machineCalibrated
        });
      }
      if (app.Pyrometer && app.Pyrometer.updateRegulationProgress) {
        app.Pyrometer.updateRegulationProgress(null);
      }
      if (isColorMatched() && isTempSafe()) {
        state.machineCalibrated = true;
        state.portalUnlocked = true;
        advanceStepTo(7);
      } else if (isColorMatched()) {
        advanceStepTo(5);
      }
      updateHud();
    }

    function openPyrometerPanel() {
      if (!state.active || state.completed || state.failed) {
        return;
      }
      state.panelOpen = true;
      advanceStepTo(4);
      updateHud();
    }

    function closePyrometerPanel() {
      if (!state.active) {
        return;
      }
      if (app.Pyrometer && app.Pyrometer.updateKilnHud) {
        app.Pyrometer.updateKilnHud({
          temperature: state.temperature,
          coreIntegrity: state.coreIntegrity,
          safeMin: TEMP_SAFE_MIN,
          safeMax: TEMP_SAFE_MAX,
          completed: state.machineCalibrated
        });
      }
      if (app.Pyrometer && app.Pyrometer.updateRegulationProgress) {
        app.Pyrometer.updateRegulationProgress(null);
      }
      state.panelOpen = false;
      updateHud();
    }

    function setActive(isActive) {
      state.active = Boolean(isActive);
      if (!state.active && pyroTempSafeZoneEl) {
        pyroTempSafeZoneEl.style.left = "";
        pyroTempSafeZoneEl.style.width = "";
      }
      if (!state.active && hudBatteriesEl) {
        hudBatteriesEl.classList.remove("is-visible");
      }
    }

    function reset(player) {
      state.stepIndex = 0;
      state.platforms = createPlatforms();
      state.hazards = createHazards();
      state.nearPyrometer = false;
      state.panelOpen = false;
      state.selectedColor = null;
      state.temperature = 24;
      state.coreIntegrity = 100;
      state.criticalTimer = 0;
      state.machineCalibrated = false;
      state.portalUnlocked = false;
      state.completed = false;
      state.failed = false;
      state.failureReason = "";
      state.time = 0;

      if (player) {
        player.x = 76;
        player.y = 532;
        player.vx = 0;
        player.vy = 0;
        player.grounded = true;
        player.groundPlatform = null;
        player.facing = 1;
        player.state = "idle";
        player.dashTimer = 0;
        player.dashUsedCount = 0;
        player.batteries = [100, 100];
        player.dashTrail = [];
        player.defeatEmbers = [];
      }

      if (gameOverModalEl) {
        gameOverModalEl.classList.remove("is-open");
        gameOverModalEl.setAttribute("aria-hidden", "true");
      }

      updateHud(player);
    }

    /**
     * Advance moving platforms BEFORE Player.update so player carry dx/dy is exact.
     */
    function updatePlatforms(dt) {
      if (!state.active || state.completed || state.failed) {
        return;
      }
      const step = Math.min(dt, 0.05);

      for (const plat of state.platforms) {
        plat.dx = 0;
        plat.dy = 0;
        if (!plat.isMoving) {
          continue;
        }

        if (plat.landingPulse > 0) {
          plat.landingPulse = Math.max(0, plat.landingPulse - step * 3);
        }

        if (plat.axis === "x") {
          const prevX = plat.x;
          plat.x += plat.dir * plat.speed * step;
          if (plat.x >= plat.max) {
            plat.x = plat.max;
            plat.dir = -1;
          } else if (plat.x <= plat.min) {
            plat.x = plat.min;
            plat.dir = 1;
          }
          plat.dx = plat.x - prevX;
        } else if (plat.axis === "y") {
          const prevY = plat.y;
          plat.y += plat.dir * plat.speed * step;
          if (plat.y >= plat.max) {
            plat.y = plat.max;
            plat.dir = -1;
          } else if (plat.y <= plat.min) {
            plat.y = plat.min;
            plat.dir = 1;
          }
          plat.dy = plat.y - prevY;
        }
      }
    }

    function update(dt, player) {
      if (!state.active || !player || state.completed || state.failed) {
        return;
      }

      const step = Math.min(dt, 0.05);
      state.time += step;

      if (player.y > 605) {
        triggerFailure("You fell below the library boundary.");
        return;
      }

      if (app.Pyrometer && app.Pyrometer.updateCoreIntegrity) {
        const coreProxy = {
          temperature: state.temperature,
          coreIntegrity: state.coreIntegrity,
          safeMin: TEMP_SAFE_MIN,
          safeMax: TEMP_SAFE_MAX,
          completed: state.machineCalibrated
        };
        const shattered = app.Pyrometer.updateCoreIntegrity(coreProxy, step, {
          warningDrain: 2.0
        });
        state.coreIntegrity = coreProxy.coreIntegrity;
        if (shattered) {
          triggerFailure("Fragile Core integrity reached 0%.");
          return;
        }
      }

      if (!state.machineCalibrated && isTempCritical()) {
        state.criticalTimer += step;
        if (state.criticalTimer >= CRITICAL_DANGER_DURATION) {
          triggerFailure("Fragile Core shattered from prolonged critical temperature.");
          return;
        }
      } else {
        state.criticalTimer = 0;
      }

      // Update moving ink hazards
      for (const h of state.hazards) {
        if (h.pauseTimer > 0) {
          h.pauseTimer = Math.max(0, h.pauseTimer - step);
          continue;
        }
        h.x += h.dir * h.speed * step;
        if (h.x >= h.maxX) {
          h.x = h.maxX;
          h.dir = -1;
          h.pauseTimer = 0.35;
        } else if (h.x <= h.minX) {
          h.x = h.minX;
          h.dir = 1;
          h.pauseTimer = 0.35;
        }
      }

      if (app.Platforms) {
        const box = app.Platforms.getPlayerBounds(player);
        for (const h of state.hazards) {
          const hLeft = h.x - h.w * 0.5 + 3;
          const hRight = h.x + h.w * 0.5 - 3;
          const hTop = h.y - h.h + 2;
          if (
            box.right > hLeft &&
            box.left < hRight &&
            box.bottom > hTop &&
            box.top < h.y
          ) {
            triggerFailure("Overwhelmed by an active blotting ink spill.");
            return;
          }
        }
      }

      // Track objective progress
      if (player.grounded && player.groundPlatform && player.groundPlatform.isMoving) {
        advanceStepTo(1);
      }
      if (player.grounded && player.y <= 340 && player.x >= 620) {
        advanceStepTo(2);
      }

      const distPyroX = Math.abs(player.x - PYROMETER.x);
      const distPyroY = Math.abs(player.y - PYROMETER.y);
      state.nearPyrometer = distPyroX < 68 && distPyroY < 48;

      if (state.nearPyrometer) {
        advanceStepTo(3);
      }

      if (state.portalUnlocked) {
        if (
          Math.abs(player.x - EXIT_PORTAL.x) < 38 &&
          Math.abs(player.y - EXIT_PORTAL.y) < 50
        ) {
          state.completed = true;
          state.panelOpen = false;
          if (typeof onCompleteLevel === "function") {
            onCompleteLevel(4);
          }
        }
      }

      updateHud(player);
    }

    function render(ctx, vfxEnabled) {
      if (!state.active) {
        return;
      }
      if (app.Pyrometer && app.Pyrometer.updateKilnHud) {
        app.Pyrometer.updateKilnHud({
          temperature: state.temperature,
          coreIntegrity: state.coreIntegrity,
          safeMin: TEMP_SAFE_MIN,
          safeMax: TEMP_SAFE_MAX,
          completed: state.machineCalibrated
        });
      }
      if (app.Pyrometer && app.Pyrometer.updateRegulationProgress) {
        app.Pyrometer.updateRegulationProgress(null);
      }
      const t = state.time;

      // Subtle violet & antique-gold library ambiance
      ctx.save();
      if (vfxEnabled) {
        const libraryGlow = ctx.createRadialGradient(500, 260, 40, 500, 280, 560);
        libraryGlow.addColorStop(0, "rgba(126, 87, 194, 0.12)");
        libraryGlow.addColorStop(1, "rgba(44, 28, 18, 0.10)");
        ctx.fillStyle = libraryGlow;
        ctx.fillRect(0, 0, 1000, 600);
      }

      // Giant decorative parchment scrolls in background
      drawGiantScroll(ctx, 130, 155, 86, 175);
      drawGiantScroll(ctx, 875, 165, 90, 185);

      // Magical scroll motes
      if (vfxEnabled) {
        for (const m of state.motes) {
          const alpha = 0.28 + Math.sin(t * 2.2 + m.phase) * 0.18;
          ctx.fillStyle = `rgba(196, 154, 82, ${alpha})`;
          ctx.beginPath();
          ctx.arc(
            m.x + Math.sin(t + m.phase) * 6,
            m.y + Math.cos(t * 0.8 + m.phase) * 5,
            m.radius,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }

      // Moving platform guide tracks & glowing runes
      for (const plat of state.platforms) {
        if (!plat.isMoving) {
          continue;
        }
        ctx.strokeStyle = "rgba(196, 154, 82, 0.32)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        if (plat.axis === "x") {
          ctx.moveTo(plat.min + plat.w * 0.5, plat.y + 9);
          ctx.lineTo(plat.max + plat.w * 0.5, plat.y + 9);
        } else {
          ctx.moveTo(plat.x + plat.w * 0.5, plat.min + 9);
          ctx.lineTo(plat.x + plat.w * 0.5, plat.max + 9);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Glowing rune accent + landing feedback pulse
        const runeAlpha = 0.5 + Math.sin(t * 3 + plat.x) * 0.2 + plat.landingPulse * 0.45;
        ctx.fillStyle = `rgba(148, 120, 224, ${Math.min(1, runeAlpha)})`;
        ctx.beginPath();
        ctx.arc(plat.x + plat.w * 0.5, plat.y + 9, 4 + plat.landingPulse * 3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = "rgba(74, 50, 34, 0.7)";
      ctx.font = 'bold 11px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText("START", 76, 554);
      ctx.restore();

      drawHazards(ctx, t, vfxEnabled);
      drawPyrometerMachine(ctx, t, vfxEnabled);
      drawFragileCore(ctx, t, vfxEnabled);
      drawExitPortal(ctx, t, vfxEnabled);
    }

    function drawGiantScroll(ctx, x, y, w, h) {
      ctx.save();
      ctx.fillStyle = "rgba(232, 212, 174, 0.36)";
      ctx.strokeStyle = "rgba(74, 50, 34, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(x - w * 0.5, y, w, h);
      ctx.strokeRect(x - w * 0.5, y, w, h);

      // Wooden scroll rods
      ctx.fillStyle = "rgba(92, 60, 36, 0.45)";
      ctx.fillRect(x - w * 0.5 - 6, y - 5, w + 12, 8);
      ctx.fillRect(x - w * 0.5 - 6, y + h - 3, w + 12, 8);
      ctx.restore();
    }

    function drawHazards(ctx, t, vfxEnabled) {
      ctx.save();
      for (const h of state.hazards) {
        ctx.strokeStyle = "rgba(28, 22, 18, 0.25)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(h.minX, h.y - 2);
        ctx.lineTo(h.maxX, h.y - 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (h.pauseTimer > 0 && vfxEnabled) {
          ctx.strokeStyle = `rgba(217, 107, 39, ${0.35 + Math.sin(t * 20) * 0.25})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(h.x, h.y - 5, h.w * 0.72, h.h * 0.8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = "#16110e";
        ctx.beginPath();
        ctx.ellipse(h.x, h.y - h.h * 0.45, h.w * 0.5, h.h * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawPyrometerMachine(ctx, t, vfxEnabled) {
      const px = PYROMETER.x;
      const py = PYROMETER.y;

      ctx.save();
      ctx.fillStyle = "#3f2b1d";
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.fillRect(px - 20, py - 34, 40, 34);
      ctx.strokeRect(px - 20, py - 34, 40, 34);

      ctx.fillStyle = "#c49a52";
      ctx.fillRect(px - 23, py - 38, 46, 6);

      ctx.fillStyle = "rgba(32, 24, 18, 0.88)";
      ctx.beginPath();
      ctx.arc(px, py - 50, 15, Math.PI, 0, false);
      ctx.lineTo(px + 15, py - 38);
      ctx.lineTo(px - 15, py - 38);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#c49a52";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      const pulse = 0.85 + Math.sin(t * 4.2) * 0.15;
      if (vfxEnabled) {
        const glow = ctx.createRadialGradient(px, py - 49, 2, px, py - 49, 32);
        glow.addColorStop(0, `rgba(61, 122, 184, ${0.65 * pulse})`);
        glow.addColorStop(1, "rgba(61, 122, 184, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py - 49, 32, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = state.machineCalibrated ? "#6fcf7f" : PYROMETER.targetHex;
      ctx.beginPath();
      ctx.arc(px, py - 49, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#241911";
      ctx.font = 'bold 11px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(
        state.machineCalibrated ? "CALIBRATED" : "PYROMETER",
        px,
        py - 72
      );
      ctx.restore();
    }

    function drawFragileCore(ctx, t, vfxEnabled) {
      const safe = isTempSafe();
      const shakeX = safe ? 0 : Math.sin(t * 28) * 2.2;
      const cx = FRAGILE_CORE.x + shakeX;
      const cy = FRAGILE_CORE.y;

      ctx.save();
      ctx.fillStyle = "#35261b";
      ctx.fillRect(cx - 14, cy - 10, 28, 10);
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 14, cy - 10, 28, 10);

      if (vfxEnabled) {
        const aura = ctx.createRadialGradient(cx, cy - 26, 2, cx, cy - 26, 28);
        aura.addColorStop(
          0,
          safe ? "rgba(111, 207, 127, 0.45)" : "rgba(217, 72, 48, 0.55)"
        );
        aura.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy - 26, 28, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = safe ? "#7fd696" : "#e36446";
      ctx.strokeStyle = "#241911";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 42);
      ctx.lineTo(cx + 11, cy - 26);
      ctx.lineTo(cx, cy - 11);
      ctx.lineTo(cx - 11, cy - 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = safe ? "#2f5d3a" : "#8c2818";
      ctx.font = 'bold 10px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(safe ? "CORE SAFE" : "CORE UNSAFE", cx, cy - 50);
      ctx.restore();
    }

    function drawExitPortal(ctx, t, vfxEnabled) {
      const ex = EXIT_PORTAL.x;
      const ey = EXIT_PORTAL.y;
      const unlocked = state.portalUnlocked;

      ctx.save();
      ctx.fillStyle = "#3f2b1d";
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ex - 24, ey);
      ctx.lineTo(ex - 24, ey - 46);
      ctx.arc(ex, ey - 46, 24, Math.PI, 0, false);
      ctx.lineTo(ex + 24, ey);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (unlocked) {
        const pulse = 0.8 + Math.sin(t * 5) * 0.2;
        if (vfxEnabled) {
          const halo = ctx.createRadialGradient(ex, ey - 34, 4, ex, ey - 34, 48);
          halo.addColorStop(0, `rgba(196, 154, 82, ${0.6 * pulse})`);
          halo.addColorStop(1, "rgba(126, 87, 194, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(ex, ey - 34, 48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(224, 184, 110, ${0.9 * pulse})`;
      } else {
        ctx.fillStyle = "#1e1611";
      }

      ctx.beginPath();
      ctx.moveTo(ex - 15, ey - 2);
      ctx.lineTo(ex - 15, ey - 44);
      ctx.arc(ex, ey - 44, 15, Math.PI, 0, false);
      ctx.lineTo(ex + 15, ey - 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = unlocked ? "#241911" : "#6e5641";
      ctx.font = 'bold 11px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(unlocked ? "EXIT OPEN" : "LOCKED", ex, ey - 78);
      ctx.restore();
    }

    function bindEvents() {
      if (hudPromptBtn) {
        hudPromptBtn.addEventListener("click", () => {
          if (state.active) {
            openPyrometerPanel();
          }
        });
      }

      const btnClosePyro = document.getElementById("btnClosePyro");
      if (btnClosePyro) {
        btnClosePyro.addEventListener("click", () => {
          if (state.active) {
            closePyrometerPanel();
          }
        });
      }

      if (pyroModalEl) {
        pyroModalEl.querySelectorAll("[data-pyro-color]").forEach((btn) => {
          btn.addEventListener("click", () => {
            if (!state.active) {
              return;
            }
            state.selectedColor = btn.dataset.pyroColor;
            evaluateCalibration();
          });
        });
      }

      const btnTempDown = document.getElementById("btnTempDown");
      const btnTempUp = document.getElementById("btnTempUp");
      if (btnTempDown) {
        btnTempDown.addEventListener("click", () => {
          if (!state.active) {
            return;
          }
          state.temperature = Math.max(0, state.temperature - 8);
          evaluateCalibration();
        });
      }
      if (btnTempUp) {
        btnTempUp.addEventListener("click", () => {
          if (!state.active) {
            return;
          }
          state.temperature = Math.min(100, state.temperature + 8);
          evaluateCalibration();
        });
      }

      const btnGameOverRestart = document.getElementById("btnGameOverRestart");
      if (btnGameOverRestart) {
        btnGameOverRestart.addEventListener("click", () => {
          if (state.active && typeof opts.onRequestRestart === "function") {
            opts.onRequestRestart();
          }
        });
      }

      const btnGameOverMenu = document.getElementById("btnGameOverMenu");
      if (btnGameOverMenu) {
        btnGameOverMenu.addEventListener("click", () => {
          if (state.active && typeof onReturnMenu === "function") {
            onReturnMenu();
          }
        });
      }

      window.addEventListener("keydown", (event) => {
        if (
          state.active &&
          event.key.toLowerCase() === "e" &&
          state.nearPyrometer &&
          !state.completed &&
          !state.failed
        ) {
          if (state.panelOpen) {
            closePyrometerPanel();
          } else {
            openPyrometerPanel();
          }
        }
      });
    }

    bindEvents();

    return {
      get platforms() {
        return state.platforms;
      },
      setActive,
      reset,
      updatePlatforms,
      update,
      render,
      isPanelOpen: () => state.panelOpen,
      isCompleted: () => state.completed,
      isFailed: () => state.failed
    };
  }

  app.Level4 = {
    create: createLevel4Controller
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
