/**
 * INK & EMBER — Level 3: The Colour Forge
 *
 * Magical colour-forging workshop featuring blue/violet/teal/orange ambiance,
 * three pyrometer stations (Red, Blue, Yellow), three fragile cores,
 * controlled celebration particles, moving ink hazards, and dual-battery dashing.
 */
(function (app) {
  "use strict";

  const LEVEL_PLATFORMS = [
    // Main stone forge floor
    { x: 20, y: 532, w: 960, h: 48, material: "stone" },
    // Station 1 platform (Red)
    { x: 145, y: 452, w: 165, h: 20, material: "wood" },
    // Station 2 platform (Blue)
    { x: 375, y: 374, w: 200, h: 22, material: "stone" },
    // Lower-right stepping platform
    { x: 635, y: 450, w: 145, h: 20, material: "wood" },
    // Station 3 platform (Yellow)
    { x: 655, y: 368, w: 155, h: 20, material: "stone" },
    // Exit Portal platform
    { x: 840, y: 312, w: 130, h: 22, material: "stone" }
  ];

  const EXIT_PORTAL = { x: 905, y: 312 };
  const CRITICAL_DANGER_DURATION = 5.0;

  const OBJECTIVES = [
    "Explore the Colour Forge & navigate the platforms",
    "Approach the first Pyrometer Station (Red)",
    "Interact & match the Red filament + safe kiln zone",
    "Complete the Blue & Yellow colour stations",
    "Regulate every kiln into its safe temperature zone",
    "All three Fragile Cores protected! Head to the Exit",
    "Enter the glowing Exit Portal on the upper right"
  ];

  function createStations() {
    return [
      {
        id: 0,
        name: "Forge Station I",
        x: 245,
        y: 452,
        coreX: 175,
        coreY: 452,
        targetColor: "red",
        targetLabel: "Red",
        targetHex: "#d94438",
        safeMin: 40,
        safeMax: 64,
        temperature: 76,
        selectedColor: null,
        completed: false
      },
      {
        id: 1,
        name: "Forge Station II",
        x: 455,
        y: 374,
        coreX: 540,
        coreY: 374,
        targetColor: "blue",
        targetLabel: "Blue",
        targetHex: "#3b7dd8",
        safeMin: 32,
        safeMax: 56,
        temperature: 22,
        criticalTimer: 0,
        selectedColor: null,
        completed: false
      },
      {
        id: 2,
        name: "Forge Station III",
        x: 715,
        y: 368,
        coreX: 785,
        coreY: 368,
        targetColor: "yellow",
        targetLabel: "Yellow",
        targetHex: "#e8b931",
        safeMin: 48,
        safeMax: 72,
        temperature: 78,
        criticalTimer: 0,
        selectedColor: null,
        completed: false
      }
    ];
  }

  function createHazards() {
    return [
      {
        x: 340,
        y: 532,
        w: 32,
        h: 15,
        minX: 280,
        maxX: 535,
        speed: 92,
        dir: 1,
        pauseTimer: 0
      },
      {
        x: 720,
        y: 532,
        w: 30,
        h: 15,
        minX: 605,
        maxX: 830,
        speed: 88,
        dir: -1,
        pauseTimer: 0
      }
    ];
  }

  function createLevel3Controller(options) {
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

    function triggerFailure(reason) {
      state.failed = true;
      state.failureReason = reason;
      state.openStationId = -1;
      updateHud();
    }

    function completedCount() {
      return state.stations.filter((s) => s.completed).length;
    }

    function spawnCelebrationBurst(x, y, hex) {
      for (let i = 0; i < 12; i++) {
        const angle = (Math.PI * 2 * i) / 12;
        const speed = 45 + (i % 3) * 24;
        state.bursts.push({
          x,
          y: y - 42,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18,
          color: hex,
          life: 0.65,
          maxLife: 0.65
        });
      }
      if (state.bursts.length > 36) {
        state.bursts.splice(0, state.bursts.length - 36);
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
        hudStepBadgeEl.textContent = `L3 • STATIONS ${done}/3 • OBJ ${
          state.completed ? OBJECTIVES.length : state.stepIndex + 1
        }/${OBJECTIVES.length}`;
      }
      if (hudObjectiveEl) {
        hudObjectiveEl.textContent = state.completed
          ? "Level 3 Complete! All 3 Colour Stations forged."
          : state.failed
            ? "Overwhelmed by ink spill! Restart to try again."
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
        pyroModalEl.classList.toggle("is-level3-colors", state.active);
      }

      if (victoryModalEl) {
        victoryModalEl.classList.toggle("is-open", state.completed);
        victoryModalEl.setAttribute("aria-hidden", String(!state.completed));
        if (state.completed) {
          if (victoryTitleEl) {
            victoryTitleEl.textContent = "LEVEL 03 — THE COLOUR FORGE";
          }
          if (victoryCopyEl) {
            victoryCopyEl.textContent =
              "All 3 Colour Stations (Red, Blue, Yellow) forged, all kilns regulated, and all 3 Fragile Cores protected! Level 4 is now unlocked.";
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
      if (app.Pyrometer && app.Pyrometer.updateRegulationProgress) {
        app.Pyrometer.updateRegulationProgress(null);
      }
      const st = state.stations[state.openStationId];
      if (!st) {
        return;
      }
      if (app.Pyrometer && app.Pyrometer.updateSelectedColorHud) {
        app.Pyrometer.updateSelectedColorHud(st.selectedColor);
      }

      if (pyroTargetPillEl) {
        pyroTargetPillEl.innerHTML = `<span class="swatch swatch--${st.targetColor}"></span> ${st.targetLabel} Filament`;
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
        pyroTempValueEl.textContent = `${st.temperature}°`;
      }
      if (pyroCoreStatusEl) {
        if (isStationTempSafe(st)) {
          pyroCoreStatusEl.textContent = `${st.name} Core: Protected & Stable`;
          pyroCoreStatusEl.className = "core-status is-safe";
        } else if (isStationTempCritical(st) && !st.completed) {
          const left = Math.max(0, CRITICAL_DANGER_DURATION - (st.criticalTimer || 0));
          pyroCoreStatusEl.textContent = `CRITICAL! Core fails in ${left.toFixed(1)}s`;
          pyroCoreStatusEl.className = "core-status is-unsafe";
        } else {
          pyroCoreStatusEl.textContent =
            st.temperature > st.safeMax
              ? `${st.name} Core: Overheating! Cool kiln`
              : `${st.name} Core: Too Cold! Heat kiln`;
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
        if (!st.selectedColor) {
          pyroFeedbackEl.textContent = `Select ${st.targetLabel} to match ${st.name}.`;
          pyroFeedbackEl.className = "pyro-feedback";
        } else if (st.selectedColor !== st.targetColor) {
          pyroFeedbackEl.textContent = `Incorrect colour! This station requires ${st.targetLabel}.`;
          pyroFeedbackEl.className = "pyro-feedback is-error";
        } else if (!isStationTempSafe(st)) {
          pyroFeedbackEl.textContent = `${st.targetLabel} matched! Set temperature to ${st.safeMin}°–${st.safeMax}°.`;
          pyroFeedbackEl.className = "pyro-feedback is-warn";
        } else {
          pyroFeedbackEl.textContent = `${st.name} Complete! Core protected.`;
          pyroFeedbackEl.className = "pyro-feedback is-ok";
        }
      }
    }

    function evaluateStation(st) {
      if (!st) {
        return;
      }
      const wasDone = st.completed;
      if (st.selectedColor === st.targetColor && isStationTempSafe(st)) {
        st.completed = true;
        if (!wasDone) {
          spawnCelebrationBurst(st.x, st.y, st.targetHex);
        }
      }

      const done = completedCount();
      if (done === 1 && state.stepIndex < 3) {
        state.stepIndex = 3;
      } else if (done === 2 && state.stepIndex < 4) {
        state.stepIndex = 4;
      } else if (done === 3) {
        state.portalUnlocked = true;
        state.stepIndex = 6;
      }
      updateHud();
    }

    function openStationModal(stationId) {
      if (!state.active || state.completed || state.failed) {
        return;
      }
      state.openStationId = stationId;
      if (state.stepIndex < 2) {
        state.stepIndex = 2;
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
      if (pyroModalEl) {
        pyroModalEl.classList.toggle("is-level3-colors", state.active);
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
        player.x = 74;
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

    function update(dt, player) {
      if (!state.active || !player || state.completed || state.failed) {
        return;
      }

      const step = Math.min(dt, 0.05);
      state.time += step;

      if (player.y > 605) {
        triggerFailure("You fell below the forge boundary.");
        return;
      }

      for (const st of state.stations) {
        if (
          app.Pyrometer &&
          app.Pyrometer.updateCoreIntegrity &&
          app.Pyrometer.updateCoreIntegrity(st, step, { warningDrain: 1.6 })
        ) {
          triggerFailure(`${st.name} Core integrity reached 0%.`);
          return;
        }
        if (!st.completed && isStationTempCritical(st)) {
          st.criticalTimer = (st.criticalTimer || 0) + step;
          if (st.criticalTimer >= CRITICAL_DANGER_DURATION) {
            triggerFailure(`${st.name} Core shattered from critical temperature.`);
            return;
          }
        } else {
          st.criticalTimer = 0;
        }
      }

      // Update celebration bursts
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

      // Check nearby station
      state.nearbyStationId = -1;
      for (const st of state.stations) {
        const isNear = app.Pyrometer
          ? app.Pyrometer.isPlayerNear(
              { x: st.x, y: st.y, radiusX: 62, radiusY: 46 },
              player
            )
          : Math.abs(player.x - st.x) < 62 && Math.abs(player.y - st.y) < 46;
        if (isNear) {
          state.nearbyStationId = st.id;
          if (state.stepIndex < 1) {
            state.stepIndex = 1;
          }
          break;
        }
      }

      if (state.portalUnlocked) {
        if (
          Math.abs(player.x - EXIT_PORTAL.x) < 38 &&
          Math.abs(player.y - EXIT_PORTAL.y) < 50
        ) {
          state.completed = true;
          state.openStationId = -1;
          if (typeof onCompleteLevel === "function") {
            onCompleteLevel(3);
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

      // Colour Forge atmosphere (blue, violet, teal, warm orange)
      ctx.save();
      if (vfxEnabled) {
        const forgeWash = ctx.createLinearGradient(0, 0, 1000, 600);
        forgeWash.addColorStop(0, "rgba(44, 72, 130, 0.14)");
        forgeWash.addColorStop(0.5, "rgba(96, 56, 132, 0.12)");
        forgeWash.addColorStop(1, "rgba(38, 122, 128, 0.14)");
        ctx.fillStyle = forgeWash;
        ctx.fillRect(0, 0, 1000, 600);
      }

      // Decorative crystal clusters in workshop corners
      drawCrystalCluster(ctx, 74, 532, "#3b7dd8");
      drawCrystalCluster(ctx, 926, 532, "#7e57c2");

      // Start marker
      ctx.fillStyle = "rgba(74, 50, 34, 0.7)";
      ctx.font = 'bold 11px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText("START", 74, 554);
      ctx.restore();

      // Draw hazards, stations, cores, celebration bursts, and exit
      drawHazards(ctx, t, vfxEnabled);
      for (const st of state.stations) {
        drawStation(ctx, st, t, vfxEnabled);
        drawCore(ctx, st, t, vfxEnabled);
      }
      drawBursts(ctx);
      drawExitPortal(ctx, t, vfxEnabled);
    }

    function drawCrystalCluster(ctx, x, y, color) {
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.lineTo(x - 6, y - 24);
      ctx.lineTo(x, y);
      ctx.lineTo(x + 6, y - 32);
      ctx.lineTo(x + 13, y);
      ctx.closePath();
      ctx.fill();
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

    function drawStation(ctx, st, t, vfxEnabled) {
      if (app.Pyrometer && typeof app.Pyrometer.drawMachine === "function") {
        app.Pyrometer.drawMachine(
          ctx,
          {
            id: st.id,
            x: st.x,
            y: st.y,
            coreX: st.coreX,
            coreY: st.coreY,
            targetColor: st.targetColor,
            targetHex: st.targetHex,
            selectedColor: st.selectedColor,
            isOpen: state.openStationId === st.id,
            completed: st.completed
          },
          t,
          {
            vfxEnabled,
            isNear: state.nearbyStationId === st.id
          }
        );
        return;
      }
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

      // Glowing filament dome
      if (vfxEnabled) {
        const pulse = 0.85 + Math.sin(t * 4 + st.id) * 0.15;
        const glow = ctx.createRadialGradient(px, py - 44, 2, px, py - 44, 28);
        glow.addColorStop(0, st.targetHex);
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = 0.5 * pulse;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py - 44, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = st.targetHex;
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py - 44, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = st.completed ? "#235c36" : "#241911";
      ctx.font = 'bold 10px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(
        st.completed ? "DONE" : st.targetLabel.toUpperCase(),
        px,
        py - 60
      );
      ctx.restore();
    }

    function drawCore(ctx, st, t, vfxEnabled) {
      const safe = isStationTempSafe(st);
      const shakeX = safe ? 0 : Math.sin(t * 28 + st.id) * 1.8;
      const cx = st.coreX + shakeX;
      const cy = st.coreY;

      ctx.save();
      if (vfxEnabled) {
        ctx.fillStyle = safe
          ? "rgba(111, 207, 127, 0.28)"
          : "rgba(217, 72, 48, 0.35)";
        ctx.beginPath();
        ctx.arc(cx, cy - 16, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = safe ? "#7fd696" : "#e36446";
      ctx.strokeStyle = "#241911";
      ctx.lineWidth = 1.5;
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
          halo.addColorStop(0, `rgba(92, 224, 210, ${0.55 * pulse})`);
          halo.addColorStop(1, "rgba(126, 87, 194, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(ex, ey - 34, 48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(118, 226, 205, ${0.88 * pulse})`;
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
            if (st) {
              st.selectedColor = btn.dataset.pyroColor;
              evaluateStation(st);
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
          if (st) {
            st.temperature = Math.max(0, st.temperature - 8);
            evaluateStation(st);
          }
        });
      }
      if (btnTempUp) {
        btnTempUp.addEventListener("click", () => {
          if (!state.active || state.openStationId === -1) {
            return;
          }
          const st = state.stations[state.openStationId];
          if (st) {
            st.temperature = Math.min(100, st.temperature + 8);
            evaluateStation(st);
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
          !state.completed &&
          !state.failed
        ) {
          if (state.nearbyStationId !== -1) {
            if (state.openStationId !== -1) {
              closeStationModal();
            } else {
              openStationModal(state.nearbyStationId);
            }
          } else if (
            app.Pyrometer &&
            typeof app.Pyrometer.showFeedbackToast === "function"
          ) {
            app.Pyrometer.showFeedbackToast(
              "Move closer to a Colour Station to interact."
            );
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
      isPanelOpen: () => state.openStationId !== -1,
      isCompleted: () => state.completed,
      isFailed: () => state.failed
    };
  }

  app.Level3 = {
    create: createLevel3Controller,
    PLATFORMS: LEVEL_PLATFORMS
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
