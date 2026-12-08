/**
 * INK & EMBER — Level 9: Inkfall Citadel
 *
 * Massive ancient ink citadel featuring tall parchment towers, animated
 * dark ink waterfalls, three distinct sections connected by moving platforms,
 * three pyrometer stations & fragile cores, moving ink hazards, and dual batteries.
 */
(function (app) {
  "use strict";

  const EXIT_PORTAL = { x: 933, y: 238 };
  const CRITICAL_DANGER_DURATION = 4.5;
  const RECHARGE_PADS = [
    { x: 100, y: 532, w: 42 },
    { x: 468, y: 358, w: 40 }
  ];

  const OBJECTIVES = [
    "Enter Inkfall Citadel",
    "Cross the first inkfall bridge",
    "Complete Citadel Station I (Amber, 42°–62°)",
    "Navigate the moving citadel platforms",
    "Complete Citadel Station II (Cobalt, 38°–56°)",
    "Manage dual batteries & avoid ink hazards",
    "Complete Citadel Station III (Crimson, 46°–60°)",
    "All Fragile Cores safe! Head to the Citadel Exit",
    "Enter the glowing Citadel Exit Portal"
  ];

  function createPlatforms() {
    return [
      // Main citadel stone floor
      { x: 20, y: 532, w: 960, h: 48, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Section 1: West Inkfall Bridge (Station I)
      { x: 145, y: 454, w: 120, h: 18, material: "wood", isMoving: false, dx: 0, dy: 0 },
      // Moving Platform 1: Horizontal ferry over west inkfall
      {
        x: 300,
        y: 406,
        w: 92,
        h: 18,
        material: "wood",
        isMoving: true,
        axis: "x",
        min: 285,
        max: 395,
        speed: 72,
        dir: 1,
        dx: 0,
        dy: 0,
        landingPulse: 0
      },
      // Section 2: Central Citadel Tower (Station II & Recharge Pad II)
      { x: 445, y: 358, w: 155, h: 22, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Moving Platform 2: Vertical spire lift
      {
        x: 635,
        y: 352,
        w: 88,
        h: 18,
        material: "wood",
        isMoving: true,
        axis: "y",
        min: 286,
        max: 386,
        speed: 62,
        dir: -1,
        dx: 0,
        dy: 0,
        landingPulse: 0
      },
      // Section 3: East Citadel Spire (Station III)
      { x: 745, y: 292, w: 135, h: 22, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Final Citadel Exit Ledge
      { x: 892, y: 238, w: 82, h: 20, material: "stone", isMoving: false, dx: 0, dy: 0 }
    ];
  }

  function createStations() {
    return [
      {
        id: 0,
        name: "Citadel Station I",
        x: 208,
        y: 454,
        coreX: 162,
        coreY: 454,
        targetColor: "amber",
        targetLabel: "Amber Glow",
        targetHex: "#f29f38",
        safeMin: 42,
        safeMax: 62,
        holdRequired: 1.5,
        temperature: 76,
        criticalTimer: 0,
        selectedColor: null,
        holdTimer: 0,
        completed: false
      },
      {
        id: 1,
        name: "Citadel Station II",
        x: 515,
        y: 358,
        coreX: 572,
        coreY: 358,
        targetColor: "cobalt",
        targetLabel: "Cobalt Ink",
        targetHex: "#3d7ab8",
        safeMin: 38,
        safeMax: 56,
        holdRequired: 2.0,
        temperature: 22,
        criticalTimer: 0,
        selectedColor: null,
        holdTimer: 0,
        completed: false
      },
      {
        id: 2,
        name: "Citadel Station III",
        x: 790,
        y: 292,
        coreX: 852,
        coreY: 292,
        targetColor: "crimson",
        targetLabel: "Crimson Ember",
        targetHex: "#c94438",
        safeMin: 46,
        safeMax: 60,
        holdRequired: 2.0,
        temperature: 78,
        criticalTimer: 0,
        selectedColor: null,
        holdTimer: 0,
        completed: false
      }
    ];
  }

  function createHazards() {
    return [
      {
        axis: "x",
        x: 320,
        y: 532,
        w: 32,
        h: 15,
        min: 220,
        max: 460,
        speed: 105,
        dir: 1,
        pauseTimer: 0
      },
      {
        axis: "x",
        x: 720,
        y: 532,
        w: 32,
        h: 15,
        min: 560,
        max: 860,
        speed: 108,
        dir: -1,
        pauseTimer: 0
      },
      {
        axis: "y",
        x: 618,
        y: 310,
        w: 24,
        h: 24,
        min: 265,
        max: 455,
        speed: 92,
        dir: 1,
        pauseTimer: 0
      }
    ];
  }

  function createLevel9Controller(options) {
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
      stations: createStations(),
      hazards: createHazards(),
      bursts: [],
      nearbyStationId: -1,
      openStationId: -1,
      portalUnlocked: false,
      completed: false,
      failed: false,
      failureReason: "",
      time: 0
    };

    function isStationTempSafe(st) {
      return st.temperature >= st.safeMin && st.temperature <= st.safeMax;
    }

    function isStationTempCritical(st) {
      return st.temperature < 20 || st.temperature > 80;
    }

    function completedCount() {
      return state.stations.filter((s) => s.completed).length;
    }

    function triggerFailure(reason) {
      state.failed = true;
      state.failureReason = reason;
      state.openStationId = -1;
      updateHud();
    }

    function spawnUnlockBurst() {
      for (let i = 0; i < 18; i++) {
        const angle = (Math.PI * 2 * i) / 18;
        const speed = 55 + (i % 3) * 24;
        state.bursts.push({
          x: EXIT_PORTAL.x,
          y: EXIT_PORTAL.y - 30,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 15,
          color: i % 2 === 0 ? "#f29f38" : "#c49a52",
          life: 0.85,
          maxLife: 0.85
        });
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
        const hudStation =
          state.stations[state.openStationId] ||
          state.stations[state.nearbyStationId] ||
          state.stations.find((s) => !s.completed) ||
          state.stations[0];
        app.Pyrometer.updateKilnHud(hudStation);
      }
      updateBatteryHud(player);

      const done = completedCount();
      if (hudStepBadgeEl) {
        hudStepBadgeEl.textContent = `L9 • CITADEL ${done}/3 • OBJ ${
          state.completed ? OBJECTIVES.length : state.stepIndex + 1
        }/${OBJECTIVES.length}`;
      }
      if (hudObjectiveEl) {
        hudObjectiveEl.textContent = state.completed
          ? "Level 9 Complete! Final Level 10 unlocked."
          : state.failed
            ? "Citadel Trial Failed! Restart to try again."
            : OBJECTIVES[state.stepIndex];
      }
      if (hudPromptBtn) {
        const showPrompt =
          state.nearbyStationId !== -1 &&
          state.openStationId === -1 &&
          !state.completed &&
          !state.failed;
        hudPromptBtn.classList.toggle("is-visible", showPrompt);
      }

      const panelOpen = state.openStationId !== -1;
      if (pyroModalEl) {
        pyroModalEl.classList.toggle("is-open", panelOpen);
        pyroModalEl.setAttribute("aria-hidden", String(!panelOpen));
        pyroModalEl.classList.remove("is-level3-colors");
      }

      if (victoryModalEl) {
        victoryModalEl.classList.toggle("is-open", state.completed);
        victoryModalEl.setAttribute("aria-hidden", String(!state.completed));
        if (state.completed) {
          if (victoryTitleEl) {
            victoryTitleEl.textContent = "LEVEL 09 — INKFALL CITADEL";
          }
          if (victoryCopyEl) {
            victoryCopyEl.textContent =
              "You conquered the Inkfall Citadel, mastered every kiln and hazard, protected all three Fragile Cores, and unlocked the Final Trial: Level 10!";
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
      if (!state.active || state.openStationId === -1) {
        return;
      }
      const st = state.stations[state.openStationId];
      if (!st) {
        return;
      }
      if (app.Pyrometer && app.Pyrometer.updateRegulationProgress) {
        app.Pyrometer.updateRegulationProgress(st);
      }

      if (pyroTargetPillEl) {
        pyroTargetPillEl.innerHTML = `<span class="swatch swatch--${st.targetColor}"></span> ${st.targetLabel}`;
      }
      if (pyroTempSafeZoneEl) {
        pyroTempSafeZoneEl.style.left = `${st.safeMin}%`;
        pyroTempSafeZoneEl.style.width = `${st.safeMax - st.safeMin}%`;
      }
      if (pyroTempFillEl) {
        pyroTempFillEl.style.width = `${st.temperature}%`;
        pyroTempFillEl.classList.toggle("is-safe", isStationTempSafe(st));
      }
      if (pyroTempValueEl) {
        const zoneTag = isStationTempSafe(st)
          ? "SAFE"
          : isStationTempCritical(st)
            ? "CRITICAL"
            : "WARNING";
        pyroTempValueEl.textContent = `${st.temperature}° (${zoneTag})`;
      }
      if (pyroCoreStatusEl) {
        if (st.completed) {
          pyroCoreStatusEl.textContent = `${st.name} Core: Stabilized & Protected`;
          pyroCoreStatusEl.className = "core-status is-safe";
        } else if (isStationTempSafe(st)) {
          pyroCoreStatusEl.textContent = `${st.name} Core: Safe — Hold steady!`;
          pyroCoreStatusEl.className = "core-status is-safe";
        } else if (isStationTempCritical(st)) {
          const left = Math.max(0, CRITICAL_DANGER_DURATION - st.criticalTimer);
          pyroCoreStatusEl.textContent = `CRITICAL! ${st.name} Core fails in ${left.toFixed(1)}s`;
          pyroCoreStatusEl.className = "core-status is-unsafe";
        } else {
          pyroCoreStatusEl.textContent = `${st.name} Core: Unsafe temperature`;
          pyroCoreStatusEl.className = "core-status is-unsafe";
        }
      }

      if (pyroModalEl) {
        pyroModalEl.querySelectorAll("[data-pyro-color]").forEach((btn) => {
          btn.classList.toggle(
            "is-chosen",
            btn.dataset.pyroColor === st.selectedColor
          );
        });
      }

      if (pyroFeedbackEl) {
        if (st.completed) {
          pyroFeedbackEl.textContent = `${st.name} Complete!`;
          pyroFeedbackEl.className = "pyro-feedback is-ok";
        } else if (!st.selectedColor) {
          pyroFeedbackEl.textContent = `Match ${st.targetLabel} on ${st.name}.`;
          pyroFeedbackEl.className = "pyro-feedback";
        } else if (st.selectedColor !== st.targetColor) {
          pyroFeedbackEl.textContent = `Colour mismatch! Requires ${st.targetLabel}.`;
          pyroFeedbackEl.className = "pyro-feedback is-error";
        } else if (!isStationTempSafe(st)) {
          pyroFeedbackEl.textContent = `Matched! Hold ${st.safeMin}°–${st.safeMax}° for ${st.holdRequired}s.`;
          pyroFeedbackEl.className = "pyro-feedback is-warn";
        } else {
          const rem = Math.max(0, st.holdRequired - st.holdTimer);
          pyroFeedbackEl.textContent = `Stabilizing ${st.name}... (${rem.toFixed(1)}s)`;
          pyroFeedbackEl.className = "pyro-feedback is-ok";
        }
      }
    }

    function openStationModal(stationId) {
      if (!state.active || state.completed || state.failed) {
        return;
      }
      state.openStationId = stationId;
      updateHud();
    }

    function closeStationModal() {
      if (!state.active) {
        return;
      }
      if (app.Pyrometer && app.Pyrometer.updateKilnHud) {
        const hudStation =
          state.stations[state.openStationId] ||
          state.stations[state.nearbyStationId] ||
          state.stations.find((s) => !s.completed) ||
          state.stations[0];
        app.Pyrometer.updateKilnHud(hudStation);
      }
      state.openStationId = -1;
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
      state.stations = createStations();
      state.hazards = createHazards();
      state.bursts = [];
      state.nearbyStationId = -1;
      state.openStationId = -1;
      state.portalUnlocked = false;
      state.completed = false;
      state.failed = false;
      state.failureReason = "";
      state.time = 0;

      if (player) {
        player.x = 64;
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
        triggerFailure("You fell below Inkfall Citadel.");
        return;
      }

      // Recharge pads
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

      // Update celebration bursts
      for (let i = state.bursts.length - 1; i >= 0; i--) {
        const b = state.bursts[i];
        b.life -= step;
        b.x += b.vx * step;
        b.y += b.vy * step;
        b.vy += 80 * step;
        if (b.life <= 0) {
          state.bursts.splice(i, 1);
        }
      }

      // Station stabilization & critical timer
      for (const st of state.stations) {
        if (
          app.Pyrometer &&
          app.Pyrometer.updateCoreIntegrity &&
          app.Pyrometer.updateCoreIntegrity(st, step, { warningDrain: 1.6 })
        ) {
          triggerFailure(`${st.name} Core integrity reached 0%.`);
          return;
        }
        if (st.completed) {
          continue;
        }
        if (isStationTempCritical(st)) {
          st.criticalTimer += step;
          if (st.criticalTimer >= CRITICAL_DANGER_DURATION) {
            triggerFailure(`${st.name} Core shattered from prolonged critical temperature.`);
            return;
          }
        } else {
          st.criticalTimer = 0;
        }

        if (st.selectedColor === st.targetColor && isStationTempSafe(st)) {
          st.holdTimer += step;
          if (st.holdTimer >= st.holdRequired) {
            st.completed = true;
          }
        } else {
          st.holdTimer = 0;
        }
      }

      // Update hazards
      for (const h of state.hazards) {
        if (h.pauseTimer > 0) {
          h.pauseTimer = Math.max(0, h.pauseTimer - step);
          continue;
        }
        if (h.axis === "x") {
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
        } else if (h.axis === "y") {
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

      // Objective progression
      if (player.x > 130 && state.stepIndex < 1) {
        state.stepIndex = 1;
      }

      state.nearbyStationId = -1;
      for (const st of state.stations) {
        if (
          Math.abs(player.x - st.x) < 58 &&
          Math.abs(player.y - st.y) < 46
        ) {
          state.nearbyStationId = st.id;
          break;
        }
      }

      const done = completedCount();
      if (done === 1 && state.stepIndex < 3) {
        state.stepIndex = 3;
      } else if (done === 2 && state.stepIndex < 5) {
        state.stepIndex = 5;
      } else if (done === 3 && !state.portalUnlocked) {
        state.portalUnlocked = true;
        state.stepIndex = 8;
        spawnUnlockBurst();
      }

      if (state.portalUnlocked) {
        if (
          Math.abs(player.x - EXIT_PORTAL.x) < 36 &&
          Math.abs(player.y - EXIT_PORTAL.y) < 48
        ) {
          state.completed = true;
          state.openStationId = -1;
          if (typeof onCompleteLevel === "function") {
            onCompleteLevel(9);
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
        const hudStation =
          state.stations[state.openStationId] ||
          state.stations[state.nearbyStationId] ||
          state.stations.find((s) => !s.completed) ||
          state.stations[0];
        app.Pyrometer.updateKilnHud(hudStation);
      }
      const t = state.time;

      // Charcoal & dark purple citadel wash
      ctx.save();
      ctx.fillStyle = "rgba(42, 28, 54, 0.22)";
      ctx.fillRect(0, 0, 1000, 600);

      // Tall parchment citadel towers in far background
      ctx.fillStyle = "rgba(46, 32, 24, 0.24)";
      ctx.fillRect(150, 75, 58, 457);
      ctx.fillRect(480, 60, 72, 472);
      ctx.fillRect(780, 85, 64, 447);

      // Animated dark ink waterfalls cascading in background channels
      drawInkWaterfall(ctx, 292, t);
      drawInkWaterfall(ctx, 642, t);

      // Recharge pads
      for (const pad of RECHARGE_PADS) {
        const pulse = 0.7 + Math.sin(t * 4) * 0.25;
        ctx.fillStyle = `rgba(111, 207, 127, ${0.4 * pulse})`;
        ctx.fillRect(pad.x - pad.w * 0.5, pad.y - 5, pad.w, 5);
        ctx.fillStyle = "#2f5d3a";
        ctx.font = 'bold 9px Georgia, "Palatino Linotype", serif';
        ctx.textAlign = "center";
        ctx.fillText("RECHARGE", pad.x, pad.y - 10);
      }

      ctx.fillStyle = "rgba(245, 235, 214, 0.72)";
      ctx.font = 'bold 11px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText("START", 64, 554);
      ctx.restore();

      drawHazards(ctx, t, vfxEnabled);
      for (const st of state.stations) {
        drawStation(ctx, st, t, vfxEnabled);
        drawCore(ctx, st, t, vfxEnabled);
      }
      drawBursts(ctx);
      drawExitPortal(ctx, t, vfxEnabled);
    }

    function drawInkWaterfall(ctx, wx, t) {
      ctx.save();
      ctx.fillStyle = "rgba(20, 15, 22, 0.34)";
      ctx.fillRect(wx - 12, 50, 24, 482);

      // Animated cascading ink streaks
      ctx.fillStyle = "rgba(12, 8, 14, 0.45)";
      for (let i = 0; i < 6; i++) {
        const sy = 60 + ((i * 80 + t * 110) % 450);
        ctx.fillRect(wx - 7 + (i % 3) * 5, sy, 3, 28);
      }
      ctx.restore();
    }

    function drawHazards(ctx, t, vfxEnabled) {
      ctx.save();
      for (const h of state.hazards) {
        ctx.strokeStyle = "rgba(28, 22, 18, 0.28)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        if (h.axis === "x") {
          ctx.moveTo(h.min, h.y - 2);
          ctx.lineTo(h.max, h.y - 2);
        } else {
          ctx.moveTo(h.x, h.min);
          ctx.lineTo(h.x, h.max);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        if (h.pauseTimer > 0 && vfxEnabled) {
          ctx.strokeStyle = `rgba(217, 107, 39, ${0.4 + Math.sin(t * 20) * 0.25})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(h.x, h.y - h.h * 0.45, h.w * 0.75, h.h * 0.8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = "#14100e";
        ctx.beginPath();
        ctx.ellipse(h.x, h.y - h.h * 0.45, h.w * 0.5, h.h * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawStation(ctx, st, t, vfxEnabled) {
      const px = st.x;
      const py = st.y;

      ctx.save();
      ctx.fillStyle = st.completed ? "#2d4c3e" : "#3f2b1d";
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.fillRect(px - 16, py - 28, 32, 28);
      ctx.strokeRect(px - 16, py - 28, 32, 28);

      if (vfxEnabled) {
        const glow = ctx.createRadialGradient(px, py - 40, 2, px, py - 40, 26);
        glow.addColorStop(0, st.completed ? "#6fcf7f" : st.targetHex);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py - 40, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = st.completed ? "#6fcf7f" : st.targetHex;
      ctx.beginPath();
      ctx.arc(px, py - 40, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = st.completed ? "#235c36" : "#241911";
      ctx.font = 'bold 9px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(st.completed ? "LIT" : `STN ${st.id + 1}`, px, py - 54);
      ctx.restore();
    }

    function drawCore(ctx, st, t, vfxEnabled) {
      const safe = isStationTempSafe(st) || st.completed;
      const critical = !st.completed && isStationTempCritical(st);
      const shakeX = safe ? 0 : Math.sin(t * (critical ? 34 : 24) + st.id) * (critical ? 2.4 : 1.4);
      const cx = st.coreX + shakeX;
      const cy = st.coreY;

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

    function drawBursts(ctx) {
      if (state.bursts.length === 0) {
        return;
      }
      ctx.save();
      for (const b of state.bursts) {
        ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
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
          const halo = ctx.createRadialGradient(ex, ey - 30, 4, ex, ey - 30, 46);
          halo.addColorStop(0, `rgba(255, 224, 140, ${0.65 * pulse})`);
          halo.addColorStop(1, "rgba(126, 87, 194, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(ex, ey - 30, 46, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(242, 169, 66, ${0.92 * pulse})`;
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
      if (hudPromptBtn) {
        hudPromptBtn.addEventListener("click", () => {
          if (state.active && state.nearbyStationId !== -1) {
            openStationModal(state.nearbyStationId);
          }
        });
      }

      const btnClosePyro = document.getElementById("btnClosePyro");
      if (btnClosePyro) {
        btnClosePyro.addEventListener("click", () => {
          if (state.active) {
            closeStationModal();
          }
        });
      }

      if (pyroModalEl) {
        pyroModalEl.querySelectorAll("[data-pyro-color]").forEach((btn) => {
          btn.addEventListener("click", () => {
            if (!state.active || state.openStationId === -1) {
              return;
            }
            const st = state.stations[state.openStationId];
            if (st && !st.completed) {
              st.selectedColor = btn.dataset.pyroColor;
              st.holdTimer = 0;
              updateHud();
            }
          });
        });
      }

      const btnTempDown = document.getElementById("btnTempDown");
      const btnTempUp = document.getElementById("btnTempUp");
      if (btnTempDown) {
        btnTempDown.addEventListener("click", () => {
          if (!state.active || state.openStationId === -1) {
            return;
          }
          const st = state.stations[state.openStationId];
          if (st && !st.completed) {
            st.temperature = Math.max(0, st.temperature - 6);
            updateHud();
          }
        });
      }
      if (btnTempUp) {
        btnTempUp.addEventListener("click", () => {
          if (!state.active || state.openStationId === -1) {
            return;
          }
          const st = state.stations[state.openStationId];
          if (st && !st.completed) {
            st.temperature = Math.min(100, st.temperature + 6);
            updateHud();
          }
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
          state.nearbyStationId !== -1 &&
          !state.completed &&
          !state.failed
        ) {
          if (state.openStationId !== -1) {
            closeStationModal();
          } else {
            openStationModal(state.nearbyStationId);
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
      isPanelOpen: () => state.openStationId !== -1,
      isCompleted: () => state.completed,
      isFailed: () => state.failed
    };
  }

  app.Level9 = {
    create: createLevel9Controller
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
