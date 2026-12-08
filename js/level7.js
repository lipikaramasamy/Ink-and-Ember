/**
 * INK & EMBER — Level 7: Dual Energy
 *
 * Ancient dual-energy chamber featuring contrasting blue & orange lighting,
 * two ordered energy generators with separate battery requirements,
 * crystal bridges unlocked by each generator, recharge pads,
 * advanced pyrometer + fragile core protection, and moving ink hazards.
 */
(function (app) {
  "use strict";

  const EXIT_PORTAL = { x: 928, y: 262 };
  const PYROMETER = {
    x: 822,
    y: 262,
    targetColor: "amber",
    targetLabel: "Amber Glow",
    targetHex: "#f29f38",
    safeMin: 42,
    safeMax: 58,
    holdRequired: 2.0
  };
  const FRAGILE_CORE = { x: 874, y: 262 };
  const GEN_1 = { x: 180, y: 456, cost: 35 };
  const GEN_2 = { x: 740, y: 450, cost: 35 };
  const RECHARGE_PADS = [
    { x: 105, y: 532, w: 46 },
    { x: 805, y: 450, w: 46 }
  ];
  const CRITICAL_DANGER_DURATION = 4.5;

  const OBJECTIVES = [
    "Enter the dual-energy chamber",
    "Activate Generator I (Blue) using 35% Battery I",
    "Activate Generator II (Orange) using 35% Battery II",
    "Recharge batteries on the glowing energy pads",
    "Cross the newly activated crystal platforms",
    "Reach & activate the Pyrometer on the upper ledge",
    "Match Amber & hold safe kiln zone (42°–58°)",
    "Fragile Core protected! Head to the Exit Portal",
    "Enter the unlocked Exit Portal on the upper right"
  ];

  function createAllPlatforms() {
    return [
      // Main stone chamber floor
      { x: 20, y: 532, w: 960, h: 48, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Left platform (Generator I)
      { x: 125, y: 456, w: 140, h: 20, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Right platform (Generator II & Recharge Pad II)
      { x: 675, y: 450, w: 165, h: 20, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Lower Crystal Bridge (activated by Generator I)
      {
        x: 335,
        y: 416,
        w: 130,
        h: 18,
        material: "wood",
        isCrystal: true,
        requiresGen: 1,
        isMoving: false,
        dx: 0,
        dy: 0
      },
      // Moving Energy Lift (activated by Generator I)
      {
        x: 505,
        y: 398,
        w: 96,
        h: 18,
        material: "wood",
        isCrystal: true,
        requiresGen: 1,
        isMoving: true,
        axis: "y",
        min: 316,
        max: 404,
        speed: 58,
        dir: -1,
        dx: 0,
        dy: 0,
        landingPulse: 0
      },
      // Upper Crystal Bridge (activated by Generator II)
      {
        x: 618,
        y: 298,
        w: 122,
        h: 18,
        material: "wood",
        isCrystal: true,
        requiresGen: 2,
        isMoving: false,
        dx: 0,
        dy: 0
      },
      // Upper Pyrometer & Exit Portal platform
      { x: 775, y: 262, w: 185, h: 22, material: "stone", isMoving: false, dx: 0, dy: 0 }
    ];
  }

  function createHazards() {
    return [
      {
        x: 360,
        y: 532,
        w: 32,
        h: 15,
        minX: 285,
        maxX: 485,
        speed: 96,
        dir: 1,
        pauseTimer: 0
      },
      {
        x: 720,
        y: 532,
        w: 32,
        h: 15,
        minX: 565,
        maxX: 865,
        speed: 100,
        dir: -1,
        pauseTimer: 0
      }
    ];
  }

  function createLevel7Controller(options) {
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
      allPlatforms: createAllPlatforms(),
      hazards: createHazards(),
      gen1Active: false,
      gen2Active: false,
      nearbyTarget: null, // "gen1" | "gen2" | "pyro" | null
      statusBanner: "",
      statusBannerTimer: 0,
      panelOpen: false,
      selectedColor: null,
      temperature: 78,
      coreIntegrity: 100,
      holdTimer: 0,
      criticalTimer: 0,
      machineCalibrated: false,
      portalUnlocked: false,
      completed: false,
      failed: false,
      failureReason: "",
      time: 0
    };

    function isPlatformActive(plat) {
      if (!plat.requiresGen) {
        return true;
      }
      if (plat.requiresGen === 1) {
        return state.gen1Active;
      }
      if (plat.requiresGen === 2) {
        return state.gen2Active;
      }
      return true;
    }

    function getActivePlatforms() {
      return state.allPlatforms.filter(isPlatformActive);
    }

    function isTempSafe() {
      return (
        state.temperature >= PYROMETER.safeMin &&
        state.temperature <= PYROMETER.safeMax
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

    function setBanner(msg) {
      state.statusBanner = msg;
      state.statusBannerTimer = 2.6;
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
        bat1FillEl.classList.toggle("is-low", b1 < 35);
      }
      if (bat2FillEl) {
        bat2FillEl.style.width = `${b2}%`;
        bat2FillEl.classList.toggle("is-low", b2 < 35);
      }
      if (batWarnEl) {
        batWarnEl.classList.toggle("is-visible", b1 < 35 && b2 < 35);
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
          safeMin: PYROMETER.safeMin,
          safeMax: PYROMETER.safeMax,
          completed: state.machineCalibrated
        });
      }
      updateBatteryHud(player);

      const gensDone = (state.gen1Active ? 1 : 0) + (state.gen2Active ? 1 : 0);
      if (hudStepBadgeEl) {
        hudStepBadgeEl.textContent = `L7 • GENS ${gensDone}/2 • OBJ ${
          state.completed ? OBJECTIVES.length : state.stepIndex + 1
        }/${OBJECTIVES.length}`;
      }
      if (hudObjectiveEl) {
        if (state.statusBannerTimer > 0 && state.statusBanner) {
          hudObjectiveEl.textContent = state.statusBanner;
        } else {
          hudObjectiveEl.textContent = state.completed
            ? "Level 7 Complete! Dual Energy mastered."
            : state.failed
              ? "Chamber Trial Failed! Restart to try again."
              : OBJECTIVES[state.stepIndex];
        }
      }

      if (hudPromptBtn) {
        const showPrompt =
          Boolean(state.nearbyTarget) &&
          !state.panelOpen &&
          !state.completed &&
          !state.failed;
        hudPromptBtn.classList.toggle("is-visible", showPrompt);
        if (state.nearbyTarget === "gen1") {
          hudPromptBtn.textContent = "[E] Activate Generator I (35% BAT I)";
        } else if (state.nearbyTarget === "gen2") {
          hudPromptBtn.textContent = "[E] Activate Generator II (35% BAT II)";
        } else if (state.nearbyTarget === "pyro") {
          hudPromptBtn.textContent = "[E] or Click to Inspect Pyrometer";
        }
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
            victoryTitleEl.textContent = "LEVEL 07 — DUAL ENERGY";
          }
          if (victoryCopyEl) {
            victoryCopyEl.textContent =
              "You powered both arcane generators, managed both batteries across the crystal bridges, calibrated the kiln, and unlocked Level 8!";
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

      updatePyrometerModalUi();
    }

    function updatePyrometerModalUi() {
      if (!state.active || !state.panelOpen) {
        return;
      }
      if (app.Pyrometer && app.Pyrometer.updateRegulationProgress) {
        app.Pyrometer.updateRegulationProgress({
          holdRequired: PYROMETER.holdRequired,
          holdTimer: state.holdTimer,
          completed: state.machineCalibrated
        });
      }
      if (pyroTargetPillEl) {
        pyroTargetPillEl.innerHTML = `<span class="swatch swatch--${PYROMETER.targetColor}"></span> ${PYROMETER.targetLabel}`;
      }
      if (pyroTempSafeZoneEl) {
        pyroTempSafeZoneEl.style.left = `${PYROMETER.safeMin}%`;
        pyroTempSafeZoneEl.style.width = `${PYROMETER.safeMax - PYROMETER.safeMin}%`;
      }
      if (pyroTempFillEl) {
        pyroTempFillEl.style.width = `${state.temperature}%`;
        pyroTempFillEl.classList.toggle("is-safe", isTempSafe());
      }
      if (pyroTempValueEl) {
        const zoneTag = isTempSafe()
          ? "SAFE"
          : isTempCritical()
            ? "CRITICAL"
            : "WARNING";
        pyroTempValueEl.textContent = `${state.temperature}° (${zoneTag})`;
      }
      if (pyroCoreStatusEl) {
        if (state.machineCalibrated) {
          pyroCoreStatusEl.textContent = "Fragile Core: Stabilized & Protected";
          pyroCoreStatusEl.className = "core-status is-safe";
        } else if (isTempSafe()) {
          pyroCoreStatusEl.textContent = "Fragile Core: Safe — Hold steady!";
          pyroCoreStatusEl.className = "core-status is-safe";
        } else if (isTempCritical()) {
          const left = Math.max(0, CRITICAL_DANGER_DURATION - state.criticalTimer);
          pyroCoreStatusEl.textContent = `CRITICAL! Core fails in ${left.toFixed(1)}s`;
          pyroCoreStatusEl.className = "core-status is-unsafe";
        } else {
          pyroCoreStatusEl.textContent = "Fragile Core: Unsafe temperature";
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
        if (state.machineCalibrated) {
          pyroFeedbackEl.textContent = "Pyrometer Calibrated! Exit Portal unlocked.";
          pyroFeedbackEl.className = "pyro-feedback is-ok";
        } else if (!state.selectedColor) {
          pyroFeedbackEl.textContent = `Select ${PYROMETER.targetLabel} to begin calibration.`;
          pyroFeedbackEl.className = "pyro-feedback";
        } else if (state.selectedColor !== PYROMETER.targetColor) {
          pyroFeedbackEl.textContent = `Colour mismatch! Requires ${PYROMETER.targetLabel}.`;
          pyroFeedbackEl.className = "pyro-feedback is-error";
        } else if (!isTempSafe()) {
          pyroFeedbackEl.textContent = `Matched! Bring temp into ${PYROMETER.safeMin}°–${PYROMETER.safeMax}° and hold 2s.`;
          pyroFeedbackEl.className = "pyro-feedback is-warn";
        } else {
          const rem = Math.max(0, PYROMETER.holdRequired - state.holdTimer);
          pyroFeedbackEl.textContent = `Stabilizing kiln... (${rem.toFixed(1)}s)`;
          pyroFeedbackEl.className = "pyro-feedback is-ok";
        }
      }
    }

    function interactNearby(player) {
      if (!state.active || !player || state.completed || state.failed) {
        return;
      }

      if (state.nearbyTarget === "gen1") {
        if (state.gen1Active) {
          setBanner("Generator I is already active!");
        } else if (player.batteries[0] < GEN_1.cost) {
          setBanner("Need 35% Battery I! Stand on a Recharge Pad.");
        } else {
          player.batteries[0] -= GEN_1.cost;
          state.gen1Active = true;
          state.stepIndex = Math.max(state.stepIndex, 2);
          setBanner("Generator I Active! Lower Crystal Bridge powered.");
        }
        updateHud(player);
        return;
      }

      if (state.nearbyTarget === "gen2") {
        if (!state.gen1Active) {
          setBanner("Activate Generator I (Blue) before Generator II!");
        } else if (state.gen2Active) {
          setBanner("Generator II is already active!");
        } else if (player.batteries[1] < GEN_2.cost) {
          setBanner("Need 35% Battery II! Stand on Recharge Pad II.");
        } else {
          player.batteries[1] -= GEN_2.cost;
          state.gen2Active = true;
          state.stepIndex = Math.max(state.stepIndex, 4);
          setBanner("Generator II Active! Upper Crystal Bridge powered.");
        }
        updateHud(player);
        return;
      }

      if (state.nearbyTarget === "pyro") {
        state.panelOpen = !state.panelOpen;
        if (state.panelOpen) {
          state.stepIndex = Math.max(state.stepIndex, 6);
        }
        updateHud(player);
      }
    }

    function setActive(isActive) {
      state.active = Boolean(isActive);
      if (!state.active && hudPromptBtn) {
        hudPromptBtn.textContent = "[E] or Click to Inspect Pyrometer";
      }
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
      state.allPlatforms = createAllPlatforms();
      state.hazards = createHazards();
      state.gen1Active = false;
      state.gen2Active = false;
      state.nearbyTarget = null;
      state.statusBanner = "";
      state.statusBannerTimer = 0;
      state.panelOpen = false;
      state.selectedColor = null;
      state.temperature = 78;
      state.coreIntegrity = 100;
      state.holdTimer = 0;
      state.criticalTimer = 0;
      state.machineCalibrated = false;
      state.portalUnlocked = false;
      state.completed = false;
      state.failed = false;
      state.failureReason = "";
      state.time = 0;

      if (player) {
        player.x = 70;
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

      updateHud(player);
    }

    function updatePlatforms(dt) {
      if (!state.active || state.completed || state.failed) {
        return;
      }
      const step = Math.min(dt, 0.05);

      for (const plat of state.allPlatforms) {
        plat.dx = 0;
        plat.dy = 0;
        if (!plat.isMoving || !isPlatformActive(plat)) {
          continue;
        }
        if (plat.landingPulse > 0) {
          plat.landingPulse = Math.max(0, plat.landingPulse - step * 3);
        }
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

    function update(dt, player) {
      if (!state.active || !player || state.completed || state.failed) {
        return;
      }

      const step = Math.min(dt, 0.05);
      state.time += step;

      if (state.statusBannerTimer > 0) {
        state.statusBannerTimer = Math.max(0, state.statusBannerTimer - step);
      }

      if (player.y > 605) {
        triggerFailure("You fell below the dual-energy chamber.");
        return;
      }

      // Bonus battery recharge when standing on a Recharge Pad
      if (player.grounded) {
        for (const pad of RECHARGE_PADS) {
          if (
            Math.abs(player.x - pad.x) < pad.w * 0.6 &&
            Math.abs(player.y - pad.y) < 10
          ) {
            player.batteries[0] = Math.min(100, player.batteries[0] + 28 * step);
            player.batteries[1] = Math.min(100, player.batteries[1] + 28 * step);
          }
        }
      }

      // Pyrometer critical danger & 2.0s hold timer
      if (!state.machineCalibrated) {
        if (app.Pyrometer && app.Pyrometer.updateCoreIntegrity) {
          const coreProxy = {
            temperature: state.temperature,
            coreIntegrity: state.coreIntegrity,
            safeMin: PYROMETER.safeMin,
            safeMax: PYROMETER.safeMax,
            completed: state.machineCalibrated
          };
          const shattered = app.Pyrometer.updateCoreIntegrity(coreProxy, step, {
            warningDrain: 1.8
          });
          state.coreIntegrity = coreProxy.coreIntegrity;
          if (shattered) {
            triggerFailure("Fragile Core integrity reached 0%.");
            return;
          }
        }
        if (isTempCritical()) {
          state.criticalTimer += step;
          if (state.criticalTimer >= CRITICAL_DANGER_DURATION) {
            triggerFailure("Fragile Core shattered from prolonged critical temperature.");
            return;
          }
        } else {
          state.criticalTimer = 0;
        }

        if (state.selectedColor === PYROMETER.targetColor && isTempSafe()) {
          state.holdTimer += step;
          if (state.holdTimer >= PYROMETER.holdRequired) {
            state.machineCalibrated = true;
            if (state.gen1Active && state.gen2Active) {
              state.portalUnlocked = true;
              state.stepIndex = 8;
            }
          }
        } else {
          state.holdTimer = 0;
        }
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

      // Hazard collision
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

      // Nearby interactive object detection
      state.nearbyTarget = null;
      if (Math.abs(player.x - GEN_1.x) < 46 && Math.abs(player.y - GEN_1.y) < 42) {
        state.nearbyTarget = "gen1";
        if (!state.gen1Active && state.stepIndex < 1) {
          state.stepIndex = 1;
        }
      } else if (
        Math.abs(player.x - GEN_2.x) < 46 &&
        Math.abs(player.y - GEN_2.y) < 42
      ) {
        state.nearbyTarget = "gen2";
      } else if (
        Math.abs(player.x - PYROMETER.x) < 55 &&
        Math.abs(player.y - PYROMETER.y) < 42
      ) {
        state.nearbyTarget = "pyro";
        if (state.stepIndex < 5) {
          state.stepIndex = 5;
        }
      }

      if (state.gen1Active && state.gen2Active && state.machineCalibrated) {
        state.portalUnlocked = true;
        state.stepIndex = 8;
      }

      if (state.portalUnlocked) {
        if (
          Math.abs(player.x - EXIT_PORTAL.x) < 36 &&
          Math.abs(player.y - EXIT_PORTAL.y) < 48
        ) {
          state.completed = true;
          state.panelOpen = false;
          if (typeof onCompleteLevel === "function") {
            onCompleteLevel(7);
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
          safeMin: PYROMETER.safeMin,
          safeMax: PYROMETER.safeMax,
          completed: state.machineCalibrated
        });
      }
      const t = state.time;

      // Contrasting blue (left) and orange (right) chamber lighting
      if (vfxEnabled) {
        ctx.save();
        const dualGlow = ctx.createLinearGradient(0, 0, 1000, 0);
        dualGlow.addColorStop(0, "rgba(61, 122, 184, 0.16)");
        dualGlow.addColorStop(0.5, "rgba(44, 34, 28, 0.08)");
        dualGlow.addColorStop(1, "rgba(232, 126, 50, 0.16)");
        ctx.fillStyle = dualGlow;
        ctx.fillRect(0, 0, 1000, 600);
        ctx.restore();
      }

      // Draw ghost outlines for unactivated crystal platforms
      ctx.save();
      for (const plat of state.allPlatforms) {
        if (!plat.isCrystal) {
          continue;
        }
        const active = isPlatformActive(plat);
        if (!active) {
          ctx.strokeStyle =
            plat.requiresGen === 1
              ? "rgba(61, 122, 184, 0.45)"
              : "rgba(232, 126, 50, 0.45)";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 5]);
          ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
          ctx.setLineDash([]);
        } else if (vfxEnabled) {
          ctx.fillStyle =
            plat.requiresGen === 1
              ? "rgba(61, 122, 184, 0.25)"
              : "rgba(232, 126, 50, 0.25)";
          ctx.fillRect(plat.x - 2, plat.y - 2, plat.w + 4, plat.h + 4);
        }
      }

      // Draw Recharge Pads
      for (const pad of RECHARGE_PADS) {
        const pulse = 0.7 + Math.sin(t * 4) * 0.25;
        ctx.fillStyle = `rgba(111, 207, 127, ${0.4 * pulse})`;
        ctx.fillRect(pad.x - pad.w * 0.5, pad.y - 5, pad.w, 5);
        ctx.fillStyle = "#2f5d3a";
        ctx.font = 'bold 9px Georgia, "Palatino Linotype", serif';
        ctx.textAlign = "center";
        ctx.fillText("RECHARGE", pad.x, pad.y - 10);
      }

      ctx.fillStyle = "rgba(74, 50, 34, 0.7)";
      ctx.font = 'bold 11px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText("START", 70, 554);
      ctx.restore();

      drawGenerator(ctx, GEN_1.x, GEN_1.y, "GEN I", "#3d7ab8", state.gen1Active, t, vfxEnabled);
      drawGenerator(ctx, GEN_2.x, GEN_2.y, "GEN II", "#e87e32", state.gen2Active, t, vfxEnabled);
      drawHazards(ctx, t, vfxEnabled);
      drawPyrometerMachine(ctx, t, vfxEnabled);
      drawFragileCore(ctx, t, vfxEnabled);
      drawExitPortal(ctx, t, vfxEnabled);
    }

    function drawGenerator(ctx, gx, gy, label, hex, active, t, vfxEnabled) {
      ctx.save();
      ctx.fillStyle = "#2f2116";
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.fillRect(gx - 20, gy - 46, 40, 46);
      ctx.strokeRect(gx - 20, gy - 46, 40, 46);

      ctx.fillStyle = "#c49a52";
      ctx.fillRect(gx - 24, gy - 48, 48, 6);

      if (active && vfxEnabled) {
        const glow = ctx.createRadialGradient(gx, gy - 24, 3, gx, gy - 24, 34);
        glow.addColorStop(0, hex);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.55 + Math.sin(t * 5) * 0.15;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(gx, gy - 24, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = active ? hex : "#1e1611";
      ctx.beginPath();
      ctx.arc(gx, gy - 24, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#c49a52";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = active ? "#235c36" : "#241911";
      ctx.font = 'bold 10px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(active ? `${label} ON` : label, gx, gy - 55);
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
          ctx.strokeStyle = `rgba(217, 107, 39, ${0.4 + Math.sin(t * 20) * 0.25})`;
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
      ctx.fillStyle = state.machineCalibrated ? "#2d4c3e" : "#3f2b1d";
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.fillRect(px - 16, py - 28, 32, 28);
      ctx.strokeRect(px - 16, py - 28, 32, 28);

      if (vfxEnabled) {
        const glow = ctx.createRadialGradient(px, py - 40, 2, px, py - 40, 24);
        glow.addColorStop(0, PYROMETER.targetHex);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py - 40, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = state.machineCalibrated ? "#6fcf7f" : PYROMETER.targetHex;
      ctx.beginPath();
      ctx.arc(px, py - 40, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = state.machineCalibrated ? "#235c36" : "#241911";
      ctx.font = 'bold 9px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(state.machineCalibrated ? "STABLE" : "PYRO", px, py - 54);
      ctx.restore();
    }

    function drawFragileCore(ctx, t, vfxEnabled) {
      const safe = isTempSafe() || state.machineCalibrated;
      const critical = !state.machineCalibrated && isTempCritical();
      const shakeX = safe ? 0 : Math.sin(t * (critical ? 34 : 24)) * (critical ? 2.4 : 1.4);
      const cx = FRAGILE_CORE.x + shakeX;
      const cy = FRAGILE_CORE.y;

      ctx.save();
      if (vfxEnabled) {
        ctx.fillStyle = safe
          ? "rgba(111, 207, 127, 0.34)"
          : "rgba(217, 72, 48, 0.45)";
        ctx.beginPath();
        ctx.arc(cx, cy - 16, 17, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = safe ? "#7fd696" : "#e36446";
      ctx.strokeStyle = "#241911";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 28);
      ctx.lineTo(cx + 8, cy - 16);
      ctx.lineTo(cx, cy - 4);
      ctx.lineTo(cx - 8, cy - 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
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
      ctx.moveTo(ex - 20, ey);
      ctx.lineTo(ex - 20, ey - 40);
      ctx.arc(ex, ey - 40, 20, Math.PI, 0, false);
      ctx.lineTo(ex + 20, ey);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (unlocked) {
        const pulse = 0.8 + Math.sin(t * 5) * 0.2;
        if (vfxEnabled) {
          const halo = ctx.createRadialGradient(ex, ey - 30, 4, ex, ey - 30, 42);
          halo.addColorStop(0, `rgba(255, 224, 140, ${0.6 * pulse})`);
          halo.addColorStop(1, "rgba(61, 122, 184, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(ex, ey - 30, 42, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(242, 169, 66, ${0.9 * pulse})`;
      } else {
        ctx.fillStyle = "#1e1611";
      }

      ctx.beginPath();
      ctx.moveTo(ex - 13, ey - 2);
      ctx.lineTo(ex - 13, ey - 38);
      ctx.arc(ex, ey - 38, 13, Math.PI, 0, false);
      ctx.lineTo(ex + 13, ey - 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = unlocked ? "#241911" : "#6e5641";
      ctx.font = 'bold 10px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(unlocked ? "EXIT OPEN" : "LOCKED", ex, ey - 68);
      ctx.restore();
    }

    function bindEvents() {
      let currentPlayerRef = null;
      const origUpdate = update;

      if (hudPromptBtn) {
        hudPromptBtn.addEventListener("click", () => {
          if (state.active && currentPlayerRef) {
            interactNearby(currentPlayerRef);
          }
        });
      }

      const btnClosePyro = document.getElementById("btnClosePyro");
      if (btnClosePyro) {
        btnClosePyro.addEventListener("click", () => {
          if (state.active) {
            state.panelOpen = false;
            updateHud(currentPlayerRef);
          }
        });
      }

      if (pyroModalEl) {
        pyroModalEl.querySelectorAll("[data-pyro-color]").forEach((btn) => {
          btn.addEventListener("click", () => {
            if (!state.active || !state.panelOpen || state.machineCalibrated) {
              return;
            }
            state.selectedColor = btn.dataset.pyroColor;
            state.holdTimer = 0;
            updateHud(currentPlayerRef);
          });
        });
      }

      const btnTempDown = document.getElementById("btnTempDown");
      const btnTempUp = document.getElementById("btnTempUp");
      if (btnTempDown) {
        btnTempDown.addEventListener("click", () => {
          if (!state.active || !state.panelOpen || state.machineCalibrated) {
            return;
          }
          state.temperature = Math.max(0, state.temperature - 6);
          updateHud(currentPlayerRef);
        });
      }
      if (btnTempUp) {
        btnTempUp.addEventListener("click", () => {
          if (!state.active || !state.panelOpen || state.machineCalibrated) {
            return;
          }
          state.temperature = Math.min(100, state.temperature + 6);
          updateHud(currentPlayerRef);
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
          state.nearbyTarget &&
          !state.completed &&
          !state.failed &&
          currentPlayerRef
        ) {
          interactNearby(currentPlayerRef);
        }
      });

      return function wrappedUpdate(dt, player) {
        currentPlayerRef = player;
        origUpdate(dt, player);
      };
    }

    const wrappedUpdate = bindEvents();

    return {
      get platforms() {
        return getActivePlatforms();
      },
      setActive,
      reset,
      updatePlatforms,
      update: wrappedUpdate,
      render,
      isPanelOpen: () => state.panelOpen,
      isCompleted: () => state.completed,
      isFailed: () => state.failed
    };
  }

  app.Level7 = {
    create: createLevel7Controller
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
