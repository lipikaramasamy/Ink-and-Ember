/**
 * INK & EMBER — Level 1: The First Spark
 *
 * Manages Level 1 layout, 8-step tutorial objectives, interactive pyrometer
 * colour-matching & kiln temperature regulation, fragile core reaction,
 * exit portal unlocking, and victory/restart flow.
 */
(function (app) {
  "use strict";

  const LEVEL_PLATFORMS = [
    // Main stone workshop floor
    { x: 20, y: 532, w: 960, h: 48, material: "stone" },
    // Step 1: left wooden shelf
    { x: 185, y: 458, w: 135, h: 20, material: "wood" },
    // Step 2: central stone platform (Pyrometer Machine)
    { x: 375, y: 392, w: 220, h: 22, material: "stone" },
    // Step 3: right wooden shelf
    { x: 655, y: 448, w: 135, h: 20, material: "wood" },
    // Step 4: upper right stone platform (Exit Portal)
    { x: 815, y: 376, w: 145, h: 22, material: "stone" }
  ];

  const PYROMETER = {
    x: 485,
    y: 392,
    targetColor: "amber",
    colors: [
      { id: "cobalt", label: "Cobalt", hex: "#3d7ab8" },
      { id: "amber", label: "Amber", hex: "#f29f38" },
      { id: "crimson", label: "Crimson", hex: "#c94438" }
    ]
  };

  const FRAGILE_CORE = {
    x: 745,
    y: 532
  };

  const EXIT_PORTAL = {
    x: 895,
    y: 376
  };

  const TEMP_SAFE_MIN = 42;
  const TEMP_SAFE_MAX = 68;
  const CRITICAL_DANGER_DURATION = 5.0;

  const OBJECTIVES = [
    "Move left and right (A / D or Arrow Keys)",
    "Jump onto the wooden platform (Space / W / Up)",
    "Reach the Pyrometer Machine on the center stone",
    "Interact with the Pyrometer Machine (Press E or Click)",
    "Match the displayed Amber filament colour",
    "Regulate kiln temperature into the safe zone (42°–68°)",
    "Stabilize temperature to protect the Fragile Core",
    "Reach the unlocked Exit Portal on the upper right"
  ];

  function createLevel1Controller(options) {
    const opts = options || {};
    const onCompleteLevel = opts.onCompleteLevel;
    const onReturnMenu = opts.onReturnMenu;

    const hudObjectiveEl = document.getElementById("hudObjectiveText");
    const hudStepBadgeEl = document.getElementById("hudStepBadge");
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
      active: true,
      stepIndex: 0,
      movedDistance: 0,
      lastPlayerX: 92,
      nearPyrometer: false,
      panelOpen: false,
      selectedColor: null,
      temperature: 76,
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

    function updateHud() {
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
      if (hudStepBadgeEl) {
        const displayStep = state.completed
          ? OBJECTIVES.length
          : state.stepIndex + 1;
        hudStepBadgeEl.textContent = `OBJECTIVE ${displayStep}/${OBJECTIVES.length}`;
      }
      if (hudObjectiveEl) {
        hudObjectiveEl.textContent = state.completed
          ? "Level Complete! Step through the portal or continue."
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
      if (gameOverModalEl) {
        gameOverModalEl.classList.toggle("is-open", state.failed);
        gameOverModalEl.setAttribute("aria-hidden", String(!state.failed));
        if (state.failed && gameOverReasonEl) {
          gameOverReasonEl.textContent = state.failureReason;
        }
      }
      if (victoryModalEl) {
        victoryModalEl.classList.toggle("is-open", state.completed);
        victoryModalEl.setAttribute("aria-hidden", String(!state.completed));
        if (state.completed) {
          if (victoryTitleEl) {
            victoryTitleEl.textContent = "LEVEL 01 — THE FIRST SPARK";
          }
          if (victoryCopyEl) {
            victoryCopyEl.textContent =
              "You mastered movement, calibrated the Pyrometer filament, stabilized the kiln, and protected the Fragile Core. The studio's first spark burns bright!";
          }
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
          '<span class="swatch swatch--amber"></span> Amber Glow';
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
          const cid = btn.dataset.pyroColor;
          btn.classList.toggle("is-chosen", cid === state.selectedColor);
        });
      }

      if (pyroFeedbackEl) {
        if (!state.selectedColor) {
          pyroFeedbackEl.textContent =
            "Select the colour matching the glowing Amber filament.";
          pyroFeedbackEl.className = "pyro-feedback";
        } else if (!isColorMatched()) {
          pyroFeedbackEl.textContent =
            "Colour mismatch! Look at the Amber filament.";
          pyroFeedbackEl.className = "pyro-feedback is-error";
        } else if (!isTempSafe()) {
          pyroFeedbackEl.textContent =
            "Colour matched! Now adjust temperature into 42°–68°.";
          pyroFeedbackEl.className = "pyro-feedback is-warn";
        } else {
          pyroFeedbackEl.textContent =
            "Calibrated! Core protected & Exit Portal unlocked.";
          pyroFeedbackEl.className = "pyro-feedback is-ok";
        }
      }
    }

    function evaluateCalibration() {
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
      if (state.completed) {
        return;
      }
      state.panelOpen = true;
      advanceStepTo(4);
      updateHud();
    }

    function closePyrometerPanel() {
      state.panelOpen = false;
      updateHud();
    }

    function reset(player) {
      state.stepIndex = 0;
      state.movedDistance = 0;
      state.lastPlayerX = 92;
      state.nearPyrometer = false;
      state.panelOpen = false;
      state.selectedColor = null;
      state.temperature = 76;
      state.coreIntegrity = 100;
      state.criticalTimer = 0;
      state.machineCalibrated = false;
      state.portalUnlocked = false;
      state.completed = false;
      state.failed = false;
      state.failureReason = "";
      state.time = 0;

      if (player) {
        player.x = 92;
        player.y = 532;
        player.vx = 0;
        player.vy = 0;
        player.grounded = true;
        player.groundPlatform = null;
        player.facing = 1;
        player.state = "idle";
        player.defeatEmbers = [];
      }

      updateHud();
    }

    function setActive(isActive) {
      state.active = Boolean(isActive);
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
          warningDrain: 1.5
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

      // Objective 1: Move left and right
      const dx = Math.abs(player.x - state.lastPlayerX);
      state.lastPlayerX = player.x;
      state.movedDistance += dx;
      if (state.movedDistance >= 24) {
        advanceStepTo(1);
      }

      // Objective 2: Jump onto an elevated platform
      if (state.stepIndex >= 1 && player.grounded && player.y < 520) {
        advanceStepTo(2);
      }

      // Objective 3: Reach the Pyrometer Machine
      const pyroMachine = {
        id: 0,
        x: PYROMETER.x,
        y: PYROMETER.y,
        radiusX: 68,
        radiusY: 48
      };
      state.nearPyrometer = app.Pyrometer
        ? app.Pyrometer.isPlayerNear(pyroMachine, player)
        : Math.abs(player.x - PYROMETER.x) < 68 &&
          Math.abs(player.y - PYROMETER.y) < 48;

      if (state.stepIndex >= 2 && state.nearPyrometer) {
        advanceStepTo(3);
      }

      // Objective 8: Reach the unlocked Exit Portal
      if (state.portalUnlocked) {
        const distExitX = Math.abs(player.x - EXIT_PORTAL.x);
        const distExitY = Math.abs(player.y - EXIT_PORTAL.y);
        if (distExitX < 38 && distExitY < 50) {
          state.completed = true;
          state.panelOpen = false;
          if (typeof onCompleteLevel === "function") {
            onCompleteLevel(1);
          }
        }
      }

      updateHud();
    }

    /**
     * Draw Level 1 interactive objects (Start marker, Pyrometer, Fragile Core, Exit Portal).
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

      // 1. Subtle Starting Area Rune
      ctx.save();
      ctx.fillStyle = "rgba(74, 50, 34, 0.65)";
      ctx.font = 'bold 11px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText("START", 92, 554);
      ctx.restore();

      // 2. Magical Pyrometer Machine on center stone platform
      drawPyrometerMachine(ctx, t, vfxEnabled);

      // 3. Fragile Core near the right kiln
      drawFragileCore(ctx, t, vfxEnabled);

      // 4. Exit Portal on upper right stone platform
      drawExitPortal(ctx, t, vfxEnabled);
    }

    function drawPyrometerMachine(ctx, t, vfxEnabled) {
      if (app.Pyrometer && typeof app.Pyrometer.drawMachine === "function") {
        app.Pyrometer.drawMachine(
          ctx,
          {
            id: 0,
            x: PYROMETER.x,
            y: PYROMETER.y,
            coreX: FRAGILE_CORE.x,
            coreY: FRAGILE_CORE.y,
            targetColor: PYROMETER.targetColor,
            targetHex: "#f29f38",
            selectedColor: state.selectedColor,
            isOpen: state.panelOpen,
            completed: state.machineCalibrated
          },
          t,
          {
            vfxEnabled,
            isNear: state.nearPyrometer
          }
        );
        return;
      }
      const px = PYROMETER.x;
      const py = PYROMETER.y;

      ctx.save();
      // Pedestal
      ctx.fillStyle = "#3f2b1d";
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.fillRect(px - 20, py - 34, 40, 34);
      ctx.strokeRect(px - 20, py - 34, 40, 34);

      // Antique gold trim
      ctx.fillStyle = "#c49a52";
      ctx.fillRect(px - 23, py - 38, 46, 6);

      // Glass filament dome
      ctx.fillStyle = "rgba(32, 24, 18, 0.85)";
      ctx.beginPath();
      ctx.arc(px, py - 50, 15, Math.PI, 0, false);
      ctx.lineTo(px + 15, py - 38);
      ctx.lineTo(px - 15, py - 38);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#c49a52";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Required filament colour (Amber Glow)
      const pulse = 0.85 + Math.sin(t * 4.2) * 0.15;
      if (vfxEnabled) {
        const glow = ctx.createRadialGradient(
          px,
          py - 49,
          2,
          px,
          py - 49,
          32
        );
        glow.addColorStop(0, `rgba(242, 159, 56, ${0.65 * pulse})`);
        glow.addColorStop(1, "rgba(242, 159, 56, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py - 49, 32, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = state.machineCalibrated ? "#6fcf7f" : "#f29f38";
      ctx.beginPath();
      ctx.arc(px, py - 49, 6.5, 0, Math.PI * 2);
      ctx.fill();

      // Label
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
      // Cradle base
      ctx.fillStyle = "#35261b";
      ctx.fillRect(cx - 14, cy - 10, 28, 10);
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 14, cy - 10, 28, 10);

      // Core aura
      if (vfxEnabled) {
        const aura = ctx.createRadialGradient(cx, cy - 26, 2, cx, cy - 26, 28);
        if (safe) {
          aura.addColorStop(0, "rgba(111, 207, 127, 0.45)");
          aura.addColorStop(1, "rgba(111, 207, 127, 0)");
        } else {
          aura.addColorStop(0, "rgba(217, 72, 48, 0.55)");
          aura.addColorStop(1, "rgba(217, 72, 48, 0)");
        }
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy - 26, 28, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crystalline diamond vessel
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
      // Stone archway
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

      // Inner portal field
      if (unlocked) {
        const pulse = 0.8 + Math.sin(t * 5) * 0.2;
        if (vfxEnabled) {
          const halo = ctx.createRadialGradient(
            ex,
            ey - 34,
            4,
            ex,
            ey - 34,
            46
          );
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
          hudPromptBtn.blur();
          if (state.active) {
            openPyrometerPanel();
          }
        });
      }

      const btnClosePyro = document.getElementById("btnClosePyro");
      if (btnClosePyro) {
        btnClosePyro.addEventListener("click", () => {
          btnClosePyro.blur();
          if (state.active) {
            closePyrometerPanel();
          }
        });
      }

      if (pyroModalEl) {
        pyroModalEl.querySelectorAll("[data-pyro-color]").forEach((btn) => {
          btn.addEventListener("click", () => {
            btn.blur();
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
          btnTempDown.blur();
          if (!state.active) {
            return;
          }
          state.temperature = Math.max(0, state.temperature - 8);
          evaluateCalibration();
        });
      }
      if (btnTempUp) {
        btnTempUp.addEventListener("click", () => {
          btnTempUp.blur();
          if (!state.active) {
            return;
          }
          state.temperature = Math.min(100, state.temperature + 8);
          evaluateCalibration();
        });
      }

      const btnRestart = document.getElementById("btnRestartLevel");
      if (btnRestart) {
        btnRestart.addEventListener("click", () => {
          btnRestart.blur();
          if (typeof opts.onRequestRestart === "function") {
            opts.onRequestRestart();
          }
        });
      }

      const btnVictoryReplay = document.getElementById("btnVictoryReplay");
      if (btnVictoryReplay) {
        btnVictoryReplay.addEventListener("click", () => {
          btnVictoryReplay.blur();
          if (typeof opts.onRequestRestart === "function") {
            opts.onRequestRestart();
          }
        });
      }

      const btnVictoryContinue = document.getElementById("btnVictoryContinue");
      if (btnVictoryContinue) {
        btnVictoryContinue.addEventListener("click", () => {
          btnVictoryContinue.blur();
          if (typeof opts.onContinueAfterVictory === "function") {
            opts.onContinueAfterVictory();
          }
        });
      }

      const btnHudMenu = document.getElementById("btnHudMenu");
      if (btnHudMenu) {
        btnHudMenu.addEventListener("click", () => {
          btnHudMenu.blur();
          if (typeof onReturnMenu === "function") {
            onReturnMenu();
          }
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
          !state.completed &&
          !state.failed
        ) {
          if (state.nearPyrometer) {
            if (state.panelOpen) {
              closePyrometerPanel();
            } else {
              openPyrometerPanel();
            }
          } else if (
            app.Pyrometer &&
            typeof app.Pyrometer.showFeedbackToast === "function"
          ) {
            app.Pyrometer.showFeedbackToast(
              "Move closer to the Pyrometer to interact."
            );
          }
        }
      });
    }

    bindEvents();
    updateHud();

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

  app.Level1 = {
    create: createLevel1Controller,
    PLATFORMS: LEVEL_PLATFORMS
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
