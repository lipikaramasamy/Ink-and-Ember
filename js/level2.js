/**
 * INK & EMBER — Level 2: Ink Pressure
 *
 * Darker parchment workshop with moving blotting ink spills,
 * dual-battery Shift dashing, Crimson pyrometer calibration,
 * kiln temperature regulation, Fragile Core protection, and Game Over/Victory.
 */
(function (app) {
  "use strict";

  const LEVEL_PLATFORMS = [
    // Main stone workshop floor
    { x: 20, y: 532, w: 960, h: 48, material: "stone" },
    // Step 1: left wooden platform
    { x: 160, y: 454, w: 145, h: 20, material: "wood" },
    // Step 2: center-left stone platform (patrolled by ink spill)
    { x: 350, y: 386, w: 155, h: 22, material: "stone" },
    // Step 3: center-right stone platform (Pyrometer Machine)
    { x: 550, y: 342, w: 185, h: 22, material: "stone" },
    // Step 4: lower-right wooden platform
    { x: 750, y: 438, w: 130, h: 20, material: "wood" },
    // Step 5: upper-right stone platform (Exit Portal)
    { x: 825, y: 350, w: 135, h: 22, material: "stone" }
  ];

  const PYROMETER = {
    x: 642,
    y: 342,
    targetColor: "crimson",
    targetLabel: "Crimson Ember",
    targetHex: "#c94438"
  };

  const FRAGILE_CORE = {
    x: 775,
    y: 532
  };

  const EXIT_PORTAL = {
    x: 895,
    y: 350
  };

  const TEMP_SAFE_MIN = 38;
  const TEMP_SAFE_MAX = 62;
  const CRITICAL_DANGER_DURATION = 5.0;

  const OBJECTIVES = [
    "Navigate the ink-stained platforms & avoid ink spills",
    "Use Shift to Dash across gaps & manage both batteries",
    "Reach the Pyrometer Machine on the upper-center stone",
    "Interact with the Pyrometer Machine (Press E or Click)",
    "Match the displayed Crimson filament colour",
    "Regulate kiln temperature into the safe zone (38°–62°)",
    "Stabilize temperature to protect the Fragile Core",
    "Reach the unlocked Exit Portal on the upper right"
  ];

  function createHazards() {
    return [
      {
        x: 310,
        y: 532,
        w: 34,
        h: 16,
        minX: 230,
        maxX: 520,
        speed: 95,
        dir: 1,
        pauseTimer: 0
      },
      {
        x: 415,
        y: 386,
        w: 28,
        h: 14,
        minX: 368,
        maxX: 488,
        speed: 72,
        dir: 1,
        pauseTimer: 0
      },
      {
        x: 635,
        y: 532,
        w: 30,
        h: 15,
        minX: 575,
        maxX: 720,
        speed: 85,
        dir: -1,
        pauseTimer: 0
      }
    ];
  }

  function createLevel2Controller(options) {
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
      nearPyrometer: false,
      panelOpen: false,
      selectedColor: null,
      temperature: 78,
      coreIntegrity: 100,
      criticalTimer: 0,
      machineCalibrated: false,
      portalUnlocked: false,
      completed: false,
      failed: false,
      failureReason: "",
      time: 0,
      hazards: createHazards()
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
        const lowEnergy = b1 < 50 && b2 < 50;
        batWarnEl.classList.toggle("is-visible", lowEnergy);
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
        hudStepBadgeEl.textContent = `L2 • OBJECTIVE ${displayStep}/${OBJECTIVES.length}`;
      }
      if (hudObjectiveEl) {
        hudObjectiveEl.textContent = state.completed
          ? "Level 2 Complete! Continue or replay."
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
      }
      if (victoryModalEl) {
        victoryModalEl.classList.toggle("is-open", state.completed);
        victoryModalEl.setAttribute("aria-hidden", String(!state.completed));
        if (state.completed) {
          if (victoryTitleEl) {
            victoryTitleEl.textContent = "LEVEL 02 — INK PRESSURE";
          }
          if (victoryCopyEl) {
            victoryCopyEl.textContent =
              "You dashed past the blotting ink spills, balanced both ember batteries, calibrated the Crimson filament, and kept the Fragile Core intact!";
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
          '<span class="swatch swatch--crimson"></span> Crimson Ember';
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
            "Select the colour matching the Crimson filament.";
          pyroFeedbackEl.className = "pyro-feedback";
        } else if (!isColorMatched()) {
          pyroFeedbackEl.textContent =
            "Colour mismatch! Match the Crimson filament.";
          pyroFeedbackEl.className = "pyro-feedback is-error";
        } else if (!isTempSafe()) {
          pyroFeedbackEl.textContent =
            "Colour matched! Regulate kiln temperature into 38°–62°.";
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
      if (!state.active && hudBatteriesEl) {
        hudBatteriesEl.classList.remove("is-visible");
      }
    }

    function reset(player) {
      state.stepIndex = 0;
      state.nearPyrometer = false;
      state.panelOpen = false;
      state.selectedColor = null;
      state.temperature = 78;
      state.coreIntegrity = 100;
      state.criticalTimer = 0;
      state.machineCalibrated = false;
      state.portalUnlocked = false;
      state.completed = false;
      state.failed = false;
      state.failureReason = "";
      state.time = 0;
      state.hazards = createHazards();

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

    function updateHazards(dt) {
      for (const h of state.hazards) {
        if (h.pauseTimer > 0) {
          h.pauseTimer = Math.max(0, h.pauseTimer - dt);
          continue;
        }

        h.x += h.dir * h.speed * dt;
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
    }

    function checkHazardCollision(player) {
      if (!player || !app.Platforms) {
        return false;
      }
      const box = app.Platforms.getPlayerBounds(player);
      for (const h of state.hazards) {
        const hLeft = h.x - h.w * 0.5 + 3;
        const hRight = h.x + h.w * 0.5 - 3;
        const hTop = h.y - h.h + 2;
        const hBottom = h.y;

        if (
          box.right > hLeft &&
          box.left < hRight &&
          box.bottom > hTop &&
          box.top < hBottom
        ) {
          return true;
        }
      }
      return false;
    }

    function update(dt, player) {
      if (!state.active || !player || state.completed || state.failed) {
        return;
      }

      const step = Math.min(dt, 0.05);
      state.time += step;

      if (player.y > 605) {
        triggerFailure("You fell below the workshop boundary.");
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

      updateHazards(step);

      if (checkHazardCollision(player)) {
        triggerFailure("Overwhelmed by an active blotting ink spill.");
        return;
      }

      // Objective progression
      if (player.y < 520 && player.grounded) {
        advanceStepTo(1);
      }
      if (player.dashUsedCount > 0) {
        advanceStepTo(2);
      }

      const distPyroX = Math.abs(player.x - PYROMETER.x);
      const distPyroY = Math.abs(player.y - PYROMETER.y);
      state.nearPyrometer = distPyroX < 68 && distPyroY < 48;

      if (state.nearPyrometer) {
        advanceStepTo(3);
      }

      if (state.portalUnlocked) {
        const distExitX = Math.abs(player.x - EXIT_PORTAL.x);
        const distExitY = Math.abs(player.y - EXIT_PORTAL.y);
        if (distExitX < 38 && distExitY < 50) {
          state.completed = true;
          state.panelOpen = false;
          if (typeof onCompleteLevel === "function") {
            onCompleteLevel(2);
          }
        }
      }

      updateHud(player);
    }

    /**
     * Render Level 2's darker workshop atmosphere, ink stains, hazards,
     * pyrometer, fragile core, and exit portal.
     */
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

      // Darker, higher-pressure workshop tint & burnt-orange kiln ambiance
      ctx.save();
      ctx.fillStyle = "rgba(28, 18, 12, 0.16)";
      ctx.fillRect(0, 0, 1000, 600);
      if (vfxEnabled) {
        const pressureGlow = ctx.createRadialGradient(500, 520, 40, 500, 440, 520);
        pressureGlow.addColorStop(0, "rgba(217, 107, 39, 0.14)");
        pressureGlow.addColorStop(1, "rgba(28, 18, 12, 0)");
        ctx.fillStyle = pressureGlow;
        ctx.fillRect(0, 0, 1000, 600);
      }
      ctx.restore();

      // Subtle ink-stain accents on platforms
      ctx.save();
      ctx.fillStyle = "rgba(28, 22, 18, 0.35)";
      for (const plat of LEVEL_PLATFORMS) {
        if (plat.y < 530) {
          ctx.fillRect(plat.x + 14, plat.y + 2, 26, 4);
          ctx.fillRect(plat.x + plat.w - 42, plat.y + 2, 22, 4);
        }
      }
      ctx.fillStyle = "rgba(74, 50, 34, 0.7)";
      ctx.font = 'bold 11px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText("START", 76, 554);
      ctx.restore();

      // Moving blotting ink spills & patrol tracks
      drawHazards(ctx, t, vfxEnabled);
      drawPyrometerMachine(ctx, t, vfxEnabled);
      drawFragileCore(ctx, t, vfxEnabled);
      drawExitPortal(ctx, t, vfxEnabled);
    }

    function drawHazards(ctx, t, vfxEnabled) {
      ctx.save();
      for (const h of state.hazards) {
        // Predictable dotted patrol track
        ctx.strokeStyle = "rgba(28, 22, 18, 0.25)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(h.minX, h.y - 2);
        ctx.lineTo(h.maxX, h.y - 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Telegraph warning ring when pausing before reversal
        if (h.pauseTimer > 0 && vfxEnabled) {
          const ringAlpha = 0.35 + Math.sin(t * 20) * 0.25;
          ctx.strokeStyle = `rgba(217, 107, 39, ${ringAlpha})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(h.x, h.y - 5, h.w * 0.72, h.h * 0.8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Blotting ink spill body
        ctx.fillStyle = "#16110e";
        ctx.beginPath();
        ctx.ellipse(h.x, h.y - h.h * 0.45, h.w * 0.5, h.h * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();

        // Toxic ember-ink highlight
        ctx.fillStyle = "rgba(201, 68, 56, 0.75)";
        ctx.beginPath();
        ctx.arc(h.x + h.dir * 5, h.y - h.h * 0.55, 3.2, 0, Math.PI * 2);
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

      const pulse = 0.85 + Math.sin(t * 4.5) * 0.15;
      if (vfxEnabled) {
        const glow = ctx.createRadialGradient(px, py - 49, 2, px, py - 49, 32);
        glow.addColorStop(0, `rgba(201, 68, 56, ${0.65 * pulse})`);
        glow.addColorStop(1, "rgba(201, 68, 56, 0)");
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
          const halo = ctx.createRadialGradient(ex, ey - 34, 4, ex, ey - 34, 46);
          halo.addColorStop(0, `rgba(255, 224, 140, ${0.55 * pulse})`);
          halo.addColorStop(1, "rgba(217, 107, 39, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(ex, ey - 34, 46, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(242, 169, 66, ${0.88 * pulse})`;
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
          btnGameOverRestart.blur();
          if (state.active && typeof opts.onRequestRestart === "function") {
            opts.onRequestRestart();
          }
        });
      }

      const btnGameOverMenu = document.getElementById("btnGameOverMenu");
      if (btnGameOverMenu) {
        btnGameOverMenu.addEventListener("click", () => {
          btnGameOverMenu.blur();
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
      platforms: LEVEL_PLATFORMS,
      setActive,
      reset,
      update,
      render,
      isPanelOpen: () => state.panelOpen,
      isCompleted: () => state.completed,
      isFailed: () => state.failed
    };
  }

  app.Level2 = {
    create: createLevel2Controller,
    PLATFORMS: LEVEL_PLATFORMS
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
