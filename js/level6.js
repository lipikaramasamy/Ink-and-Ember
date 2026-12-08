/**
 * INK & EMBER — Level 6: Blotting Storm
 *
 * Storm-damaged parchment workshop featuring dark grey vellum, storm clouds,
 * occasional distant lightning, horizontal & vertical moving ink hazards with
 * warning cues, narrow & moving platforms, dual pyrometers, and dual-battery dashing.
 */
(function (app) {
  "use strict";

  const EXIT_PORTAL = { x: 924, y: 244 };
  const CRITICAL_DANGER_DURATION = 4.5;

  const OBJECTIVES = [
    "Cross the storm-damaged workshop",
    "Avoid the horizontal & vertical ink hazards",
    "Navigate the narrow & moving storm platforms",
    "Reach and activate Pyrometer I (Cobalt)",
    "Match Cobalt & stabilize Kiln I (40°–64°)",
    "Reach and calibrate Pyrometer II (Crimson, 44°–60°)",
    "Protect both Fragile Cores from critical heat",
    "Enter the unlocked Exit Portal on the upper right"
  ];

  function createPlatforms() {
    return [
      // Main storm-damaged stone floor (safe Start at left)
      { x: 20, y: 532, w: 960, h: 48, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Narrow wooden step 1
      { x: 145, y: 452, w: 92, h: 18, material: "wood", isMoving: false, dx: 0, dy: 0 },
      // Moving Platform 1: horizontal storm ferry
      {
        x: 275,
        y: 392,
        w: 96,
        h: 18,
        material: "wood",
        isMoving: true,
        axis: "x",
        min: 255,
        max: 375,
        speed: 78,
        dir: 1,
        dx: 0,
        dy: 0,
        landingPulse: 0
      },
      // Station 1 safe resting platform
      { x: 430, y: 356, w: 145, h: 22, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Moving Platform 2: vertical lift
      {
        x: 615,
        y: 356,
        w: 92,
        h: 18,
        material: "wood",
        isMoving: true,
        axis: "y",
        min: 274,
        max: 434,
        speed: 62,
        dir: -1,
        dx: 0,
        dy: 0,
        landingPulse: 0
      },
      // Station 2 upper resting platform
      { x: 725, y: 286, w: 150, h: 22, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Narrow Exit Portal ledge
      { x: 882, y: 244, w: 86, h: 20, material: "stone", isMoving: false, dx: 0, dy: 0 }
    ];
  }

  function createStations() {
    return [
      {
        id: 0,
        name: "Storm Kiln I",
        x: 478,
        y: 356,
        coreX: 545,
        coreY: 356,
        targetColor: "cobalt",
        targetLabel: "Cobalt Ink",
        targetHex: "#3d7ab8",
        safeMin: 40,
        safeMax: 64,
        holdRequired: 1.5,
        temperature: 76,
        criticalTimer: 0,
        selectedColor: null,
        holdTimer: 0,
        completed: false
      },
      {
        id: 1,
        name: "Storm Kiln II",
        x: 775,
        y: 286,
        coreX: 845,
        coreY: 286,
        targetColor: "crimson",
        targetLabel: "Crimson Ember",
        targetHex: "#c94438",
        safeMin: 44,
        safeMax: 60,
        holdRequired: 2.5,
        temperature: 22,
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
        x: 310,
        y: 532,
        w: 32,
        h: 15,
        min: 210,
        max: 490,
        speed: 108,
        dir: 1,
        pauseTimer: 0
      },
      {
        axis: "x",
        x: 730,
        y: 532,
        w: 32,
        h: 15,
        min: 570,
        max: 870,
        speed: 102,
        dir: -1,
        pauseTimer: 0
      },
      {
        axis: "y",
        x: 594,
        y: 310,
        w: 24,
        h: 24,
        min: 265,
        max: 455,
        speed: 88,
        dir: 1,
        pauseTimer: 0
      }
    ];
  }

  function createStormMotes() {
    const motes = [];
    for (let i = 0; i < 14; i++) {
      motes.push({
        x: (i * 73) % 980,
        y: (i * 43) % 540,
        vx: -24 - (i % 3) * 10,
        vy: 14 + (i % 4) * 6,
        radius: 1.4 + (i % 2) * 0.7
      });
    }
    return motes;
  }

  function createLevel6Controller(options) {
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
      motes: createStormMotes(),
      bursts: [],
      nearbyStationId: -1,
      openStationId: -1,
      portalUnlocked: false,
      completed: false,
      failed: false,
      failureReason: "",
      lightningTimer: 3.5,
      lightningAlpha: 0,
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

    function spawnStabilizeBurst(x, y, hex) {
      for (let i = 0; i < 14; i++) {
        const angle = (Math.PI * 2 * i) / 14;
        const speed = 48 + (i % 3) * 22;
        state.bursts.push({
          x,
          y: y - 40,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18,
          color: hex,
          life: 0.7,
          maxLife: 0.7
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
        hudStepBadgeEl.textContent = `L6 • KILNS ${done}/2 • OBJ ${
          state.completed ? OBJECTIVES.length : state.stepIndex + 1
        }/${OBJECTIVES.length}`;
      }
      if (hudObjectiveEl) {
        hudObjectiveEl.textContent = state.completed
          ? "Level 6 Complete! You weathered the Blotting Storm."
          : state.failed
            ? "Storm Trial Failed! Restart to try again."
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
            victoryTitleEl.textContent = "LEVEL 06 — BLOTTING STORM";
          }
          if (victoryCopyEl) {
            victoryCopyEl.textContent =
              "You braved the storm-damaged workshop, dodged vertical and horizontal ink hazards, calibrated both storm kilns, and unlocked Level 7!";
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
          const left = Math.max(0, CRITICAL_DANGER_DURATION - (st.criticalTimer || 0));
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
          pyroFeedbackEl.textContent = `${st.name} Stabilized!`;
          pyroFeedbackEl.className = "pyro-feedback is-ok";
        } else if (!st.selectedColor) {
          pyroFeedbackEl.textContent = `Match ${st.targetLabel} on ${st.name}.`;
          pyroFeedbackEl.className = "pyro-feedback";
        } else if (st.selectedColor !== st.targetColor) {
          pyroFeedbackEl.textContent = `Colour mismatch! Requires ${st.targetLabel}.`;
          pyroFeedbackEl.className = "pyro-feedback is-error";
        } else if (!isStationTempSafe(st)) {
          pyroFeedbackEl.textContent = `Matched! Set temp to ${st.safeMin}°–${st.safeMax}° and hold ${st.holdRequired}s.`;
          pyroFeedbackEl.className = "pyro-feedback is-warn";
        } else {
          const remaining = Math.max(0, st.holdRequired - st.holdTimer);
          pyroFeedbackEl.textContent = `Stabilizing ${st.name}... (${remaining.toFixed(1)}s)`;
          pyroFeedbackEl.className = "pyro-feedback is-ok";
        }
      }
    }

    function openStationModal(stationId) {
      if (!state.active || state.completed || state.failed) {
        return;
      }
      state.openStationId = stationId;
      if (stationId === 0 && state.stepIndex < 4) {
        state.stepIndex = 4;
      } else if (stationId === 1 && state.stepIndex < 5) {
        state.stepIndex = 5;
      }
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
      state.lightningTimer = 3.5;
      state.lightningAlpha = 0;
      state.time = 0;

      if (player) {
        player.x = 68;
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
        triggerFailure("You fell below the storm-damaged workshop.");
        return;
      }

      // Distant lightning timing
      state.lightningTimer -= step;
      if (state.lightningTimer <= 0) {
        state.lightningAlpha = 0.24;
        state.lightningTimer = 5.5 + (Math.sin(state.time) + 1) * 1.5;
      }
      if (state.lightningAlpha > 0) {
        state.lightningAlpha = Math.max(0, state.lightningAlpha - step * 0.9);
      }

      // Drifting storm ink motes
      for (const m of state.motes) {
        m.x += m.vx * step;
        m.y += m.vy * step;
        if (m.x < 20) {
          m.x = 980;
        }
        if (m.y > 540) {
          m.y = 30;
        }
      }

      // Update bursts
      for (let i = state.bursts.length - 1; i >= 0; i--) {
        const b = state.bursts[i];
        b.life -= step;
        b.x += b.vx * step;
        b.y += b.vy * step;
        b.vy += 90 * step;
        if (b.life <= 0) {
          state.bursts.splice(i, 1);
        }
      }

      // Station stabilization & critical danger timers
      for (const st of state.stations) {
        if (
          app.Pyrometer &&
          app.Pyrometer.updateCoreIntegrity &&
          app.Pyrometer.updateCoreIntegrity(st, step, { warningDrain: 1.8 })
        ) {
          triggerFailure(`${st.name} Core integrity reached 0%.`);
          return;
        }
        if (st.completed) {
          continue;
        }
        if (isStationTempCritical(st)) {
          st.criticalTimer = (st.criticalTimer || 0) + step;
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
            spawnStabilizeBurst(st.x, st.y, st.targetHex);
          }
        } else {
          st.holdTimer = 0;
        }
      }

      // Update horizontal & vertical ink hazards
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

      // Check hazard collision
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
      if (player.x > 160 && state.stepIndex < 1) {
        state.stepIndex = 1;
      }
      if (player.grounded && player.groundPlatform && player.groundPlatform.isMoving && state.stepIndex < 2) {
        state.stepIndex = 2;
      }

      state.nearbyStationId = -1;
      for (const st of state.stations) {
        if (
          Math.abs(player.x - st.x) < 62 &&
          Math.abs(player.y - st.y) < 46
        ) {
          state.nearbyStationId = st.id;
          if (st.id === 0 && state.stepIndex < 3) {
            state.stepIndex = 3;
          } else if (st.id === 1 && state.stepIndex < 5) {
            state.stepIndex = 5;
          }
          break;
        }
      }

      if (state.stations[0].completed && state.stepIndex < 5) {
        state.stepIndex = 5;
      }
      if (state.stations[0].completed && state.stations[1].completed) {
        state.portalUnlocked = true;
        state.stepIndex = 7;
      }

      if (state.portalUnlocked) {
        if (
          Math.abs(player.x - EXIT_PORTAL.x) < 38 &&
          Math.abs(player.y - EXIT_PORTAL.y) < 50
        ) {
          state.completed = true;
          state.openStationId = -1;
          if (typeof onCompleteLevel === "function") {
            onCompleteLevel(6);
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

      // Dark grey storm-damaged parchment wash
      ctx.save();
      ctx.fillStyle = "rgba(38, 40, 46, 0.24)";
      ctx.fillRect(0, 0, 1000, 600);

      // Distant lightning flash
      if (vfxEnabled && state.lightningAlpha > 0) {
        ctx.fillStyle = `rgba(224, 214, 246, ${state.lightningAlpha})`;
        ctx.fillRect(0, 0, 1000, 600);
      }

      // Storm clouds along upper workshop ceiling
      ctx.fillStyle = "rgba(32, 33, 38, 0.32)";
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 270 + t * 14) % 1120) - 60;
        ctx.beginPath();
        ctx.ellipse(cx, 54 + (i % 2) * 14, 95, 24, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Drifting storm ink particles
      if (vfxEnabled) {
        ctx.fillStyle = "rgba(28, 22, 18, 0.35)";
        for (const m of state.motes) {
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.fillStyle = "rgba(245, 235, 214, 0.72)";
      ctx.font = 'bold 11px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText("START", 68, 554);
      ctx.restore();

      drawHazards(ctx, t, vfxEnabled);
      for (const st of state.stations) {
        drawStation(ctx, st, t, vfxEnabled);
        drawCore(ctx, st, t, vfxEnabled);
      }
      drawBursts(ctx);
      drawExitPortal(ctx, t, vfxEnabled);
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

        ctx.fillStyle = "rgba(217, 107, 39, 0.8)";
        ctx.beginPath();
        ctx.arc(h.x, h.y - h.h * 0.5, 3, 0, Math.PI * 2);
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
      ctx.fillRect(px - 18, py - 30, 36, 30);
      ctx.strokeRect(px - 18, py - 30, 36, 30);

      ctx.fillStyle = st.completed ? "#6fcf7f" : "#c49a52";
      ctx.fillRect(px - 21, py - 34, 42, 5);

      if (vfxEnabled) {
        const glow = ctx.createRadialGradient(px, py - 44, 2, px, py - 44, 28);
        glow.addColorStop(0, st.targetHex);
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py - 44, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = st.completed ? "#6fcf7f" : st.targetHex;
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py - 44, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = st.completed ? "#235c36" : "#241911";
      ctx.font = 'bold 10px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(st.completed ? "STABLE" : st.name.toUpperCase(), px, py - 60);
      ctx.restore();
    }

    function drawCore(ctx, st, t, vfxEnabled) {
      const safe = isStationTempSafe(st) || st.completed;
      const critical = !st.completed && isStationTempCritical(st);
      const shakeX = safe ? 0 : Math.sin(t * (critical ? 34 : 24) + st.id) * (critical ? 2.5 : 1.4);
      const cx = st.coreX + shakeX;
      const cy = st.coreY;

      ctx.save();
      if (vfxEnabled) {
        ctx.fillStyle = safe
          ? "rgba(111, 207, 127, 0.34)"
          : "rgba(217, 72, 48, 0.45)";
        ctx.beginPath();
        ctx.arc(cx, cy - 18, critical ? 22 : 17, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = safe ? "#7fd696" : "#e36446";
      ctx.strokeStyle = "#241911";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 32);
      ctx.lineTo(cx + 9, cy - 18);
      ctx.lineTo(cx, cy - 4);
      ctx.lineTo(cx - 9, cy - 18);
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
          halo.addColorStop(0, `rgba(255, 224, 140, ${0.6 * pulse})`);
          halo.addColorStop(1, "rgba(217, 107, 39, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(ex, ey - 34, 48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(242, 169, 66, ${0.9 * pulse})`;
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

  app.Level6 = {
    create: createLevel6Controller
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
