/**
 * INK & EMBER — Level 10: The Eternal Ember (Grand Finale)
 *
 * Epic Eternal Ember chamber uniting generator activation, energy bridges,
 * moving platforms, three distinct pyrometer/kiln stations & fragile cores,
 * moving ink hazards, dual-battery dashing, the Central Eternal Ember Furnace
 * final regulation sequence, and the grand victory celebration with golden confetti.
 */
(function (app) {
  "use strict";

  const EXIT_PORTAL = { x: 928, y: 248 };
  const GEN_1 = { x: 142, y: 454, cost: 35 };
  const CENTRAL_FURNACE = {
    id: 3,
    name: "Eternal Ember Furnace",
    x: 505,
    y: 344,
    targetColor: "amber",
    targetLabel: "Eternal Amber",
    targetHex: "#f29f38",
    safeMin: 46,
    safeMax: 58,
    holdRequired: 3.0,
    driftRate: 1.8
  };
  const CRITICAL_DANGER_DURATION = 4.5;
  const RECHARGE_PADS = [
    { x: 98, y: 532, w: 42 },
    { x: 450, y: 344, w: 40 }
  ];

  const OBJECTIVES = [
    "Enter the Eternal Ember Chamber",
    "Activate the Chamber Generator (35% BAT I) & Station I",
    "Cross the Energy Bridge & complete Station II (Amber)",
    "Complete Station III (Crimson) on the east spire",
    "Protect all three Fragile Cores",
    "Approach the Central Eternal Ember Furnace",
    "Hold the Eternal Furnace in 46°–58° for 3.0s",
    "Reach the unlocked Final Exit Portal!"
  ];

  function createPlatforms() {
    return [
      // Main chamber stone floor
      { x: 20, y: 532, w: 960, h: 48, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // West platform (Generator + Station I)
      { x: 115, y: 454, w: 135, h: 20, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Magical Energy Bridge (activated by Generator, holds Station II)
      {
        x: 270,
        y: 406,
        w: 125,
        h: 18,
        material: "wood",
        isCrystal: true,
        requiresGen: true,
        isMoving: false,
        dx: 0,
        dy: 0
      },
      // Central Furnace Platform (Recharge Pad II + Central Eternal Furnace)
      { x: 425, y: 344, w: 155, h: 22, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Moving Spire Lift (activated by Generator)
      {
        x: 625,
        y: 368,
        w: 84,
        h: 18,
        material: "wood",
        isCrystal: true,
        requiresGen: true,
        isMoving: true,
        axis: "y",
        min: 302,
        max: 392,
        speed: 62,
        dir: -1,
        dx: 0,
        dy: 0,
        landingPulse: 0
      },
      // East Spire Platform (Station III)
      { x: 730, y: 304, w: 135, h: 22, material: "stone", isMoving: false, dx: 0, dy: 0 },
      // Final Exit Portal Ledge
      { x: 888, y: 248, w: 84, h: 20, material: "stone", isMoving: false, dx: 0, dy: 0 }
    ];
  }

  function createStations() {
    return [
      {
        id: 0,
        name: "Ember Station I",
        x: 212,
        y: 454,
        coreX: 176,
        coreY: 454,
        targetColor: "cobalt",
        targetLabel: "Cobalt Ink",
        targetHex: "#3d7ab8",
        safeMin: 40,
        safeMax: 60,
        holdRequired: 1.5,
        driftRate: 0,
        temperature: 76,
        criticalTimer: 0,
        selectedColor: null,
        holdTimer: 0,
        completed: false
      },
      {
        id: 1,
        name: "Ember Station II",
        x: 324,
        y: 406,
        coreX: 372,
        coreY: 406,
        targetColor: "amber",
        targetLabel: "Amber Glow",
        targetHex: "#f29f38",
        safeMin: 44,
        safeMax: 60,
        holdRequired: 1.8,
        driftRate: 0,
        temperature: 22,
        criticalTimer: 0,
        selectedColor: null,
        holdTimer: 0,
        completed: false
      },
      {
        id: 2,
        name: "Ember Station III",
        x: 774,
        y: 304,
        coreX: 838,
        coreY: 304,
        targetColor: "crimson",
        targetLabel: "Crimson Ember",
        targetHex: "#c94438",
        safeMin: 46,
        safeMax: 62,
        holdRequired: 2.0,
        driftRate: -1.4,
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
        max: 455,
        speed: 108,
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
        max: 855,
        speed: 112,
        dir: -1,
        pauseTimer: 0
      },
      {
        axis: "y",
        x: 605,
        y: 310,
        w: 24,
        h: 24,
        min: 265,
        max: 455,
        speed: 94,
        dir: 1,
        pauseTimer: 0
      }
    ];
  }

  function createLevel10Controller(options) {
    const opts = options || {};
    const onCompleteLevel = opts.onCompleteLevel;
    const onReturnMenu = opts.onReturnMenu;
    const onOpenLevelSelect = opts.onOpenLevelSelect;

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
    const finalVictoryModalEl = document.getElementById("finalVictoryModal");
    const finalCompletedCountEl = document.getElementById("finalCompletedCount");
    const gameOverModalEl = document.getElementById("levelGameOverModal");
    const gameOverReasonEl = document.getElementById("gameOverReason");

    const state = {
      active: false,
      stepIndex: 0,
      allPlatforms: createPlatforms(),
      stations: createStations(),
      hazards: createHazards(),
      genActive: false,
      furnaceUnlocked: false,
      furnaceState: {
        id: CENTRAL_FURNACE.id,
        name: CENTRAL_FURNACE.name,
        targetColor: CENTRAL_FURNACE.targetColor,
        targetLabel: CENTRAL_FURNACE.targetLabel,
        safeMin: CENTRAL_FURNACE.safeMin,
        safeMax: CENTRAL_FURNACE.safeMax,
        holdRequired: CENTRAL_FURNACE.holdRequired,
        driftRate: CENTRAL_FURNACE.driftRate,
        temperature: 76,
        criticalTimer: 0,
        selectedColor: null,
        holdTimer: 0,
        completed: false
      },
      confetti: [],
      nearbyTarget: null, // "gen" | "station0" | "station1" | "station2" | "furnace" | null
      openTargetId: -1, // 0, 1, 2, or 3 (central furnace)
      statusBanner: "",
      statusBannerTimer: 0,
      portalUnlocked: false,
      completed: false,
      failed: false,
      failureReason: "",
      shakeTimer: 0,
      shakeIntensity: 0,
      time: 0
    };

    function isPlatformActive(plat) {
      return !plat.requiresGen || state.genActive;
    }

    function getActivePlatforms() {
      return state.allPlatforms.filter(isPlatformActive);
    }

    function getActiveModalStation() {
      if (state.openTargetId === 3) {
        return state.furnaceState;
      }
      if (state.openTargetId >= 0 && state.openTargetId <= 2) {
        return state.stations[state.openTargetId];
      }
      return null;
    }

    function isStationTempSafe(st) {
      return st.temperature >= st.safeMin && st.temperature <= st.safeMax;
    }

    function isStationTempCritical(st) {
      return st.temperature < 20 || st.temperature > 80;
    }

    function completedStationsCount() {
      return state.stations.filter((s) => s.completed).length;
    }

    function triggerFailure(reason) {
      state.failed = true;
      state.failureReason = reason;
      state.openTargetId = -1;
      updateHud();
    }

    function setBanner(msg) {
      state.statusBanner = msg;
      state.statusBannerTimer = 2.6;
    }

    function spawnCelebrationConfetti(x, y, count) {
      const palette = ["#f29f38", "#c49a52", "#ffbe5c", "#3d7ab8", "#e87e32", "#7fd696"];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (i % 3) * 0.2;
        const speed = 55 + (i % 4) * 28;
        state.confetti.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 45,
          color: palette[i % palette.length],
          size: 2.5 + (i % 3),
          life: 2.4,
          maxLife: 2.4
        });
      }
      if (state.confetti.length > 90) {
        state.confetti.splice(0, state.confetti.length - 90);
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
          getActiveModalStation() ||
          (state.furnaceUnlocked
            ? state.furnaceState
            : state.stations.find((s) => !s.completed) || state.stations[0]);
        app.Pyrometer.updateKilnHud(hudStation);
      }
      updateBatteryHud(player);

      const done = completedStationsCount();
      if (hudStepBadgeEl) {
        hudStepBadgeEl.textContent = `L10 • KILNS ${done}/3 • FURNACE ${
          state.furnaceState.completed ? "1/1" : "0/1"
        }`;
      }
      if (hudObjectiveEl) {
        if (state.statusBannerTimer > 0 && state.statusBanner) {
          hudObjectiveEl.textContent = state.statusBanner;
        } else {
          hudObjectiveEl.textContent = state.completed
            ? "YOU SAVED THE ETERNAL EMBER!"
            : state.failed
              ? "Eternal Chamber Trial Failed!"
              : OBJECTIVES[state.stepIndex];
        }
      }

      if (hudPromptBtn) {
        const showPrompt =
          Boolean(state.nearbyTarget) &&
          state.openTargetId === -1 &&
          !state.completed &&
          !state.failed;
        hudPromptBtn.classList.toggle("is-visible", showPrompt);
        if (state.nearbyTarget === "gen") {
          hudPromptBtn.textContent = "[E] Activate Energy Bridge (35% BAT I)";
        } else if (state.nearbyTarget === "furnace") {
          hudPromptBtn.textContent = "[E] Regulate Central Eternal Furnace";
        } else if (state.nearbyTarget) {
          hudPromptBtn.textContent = "[E] or Click to Inspect Pyrometer";
        }
      }

      const panelOpen = state.openTargetId !== -1;
      if (pyroModalEl) {
        pyroModalEl.classList.toggle("is-open", panelOpen);
        pyroModalEl.setAttribute("aria-hidden", String(!panelOpen));
        pyroModalEl.classList.remove("is-level3-colors");
      }

      if (finalVictoryModalEl) {
        finalVictoryModalEl.classList.toggle("is-open", state.completed);
        finalVictoryModalEl.setAttribute("aria-hidden", String(!state.completed));
        if (state.completed && finalCompletedCountEl) {
          finalCompletedCountEl.textContent = "10 / 10 Levels Completed";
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
      if (!state.active || state.openTargetId === -1) {
        return;
      }
      const st = getActiveModalStation();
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
      const rounded = Math.round(st.temperature);
      if (pyroTempFillEl) {
        pyroTempFillEl.style.width = `${rounded}%`;
        pyroTempFillEl.classList.toggle("is-safe", isStationTempSafe(st));
      }
      if (pyroTempValueEl) {
        const zoneTag = isStationTempSafe(st)
          ? "SAFE"
          : isStationTempCritical(st)
            ? "CRITICAL"
            : "WARNING";
        pyroTempValueEl.textContent = `${rounded}° (${zoneTag})`;
      }
      if (pyroCoreStatusEl) {
        if (st.completed) {
          pyroCoreStatusEl.textContent = `${st.name}: Stabilized & Protected`;
          pyroCoreStatusEl.className = "core-status is-safe";
        } else if (isStationTempSafe(st)) {
          pyroCoreStatusEl.textContent = `${st.name}: Safe — Hold steady!`;
          pyroCoreStatusEl.className = "core-status is-safe";
        } else if (isStationTempCritical(st)) {
          const left = Math.max(0, CRITICAL_DANGER_DURATION - st.criticalTimer);
          pyroCoreStatusEl.textContent = `CRITICAL! Fails in ${left.toFixed(1)}s`;
          pyroCoreStatusEl.className = "core-status is-unsafe";
        } else {
          pyroCoreStatusEl.textContent = `${st.name}: Unsafe temperature`;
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
          pyroFeedbackEl.textContent = `Matched! Hold ${st.safeMin}°–${st.safeMax}° for ${st.holdRequired}s.`;
          pyroFeedbackEl.className = "pyro-feedback is-warn";
        } else {
          const rem = Math.max(0, st.holdRequired - st.holdTimer);
          pyroFeedbackEl.textContent = `Stabilizing ${st.name}... (${rem.toFixed(1)}s)`;
          pyroFeedbackEl.className = "pyro-feedback is-ok";
        }
      }
    }

    function interactNearby(player) {
      if (!state.active || !player || state.completed || state.failed) {
        return;
      }

      if (state.nearbyTarget === "gen") {
        if (state.genActive) {
          setBanner("Generator is already powering the Energy Bridge!");
        } else if (player.batteries[0] < GEN_1.cost) {
          setBanner("Need 35% Battery I! Stand on the Recharge Pad.");
        } else {
          player.batteries[0] -= GEN_1.cost;
          state.genActive = true;
          setBanner("Energy Bridge & Spire Lift Activated!");
        }
        updateHud(player);
        return;
      }

      if (state.nearbyTarget === "furnace") {
        if (!state.furnaceUnlocked) {
          setBanner("Complete all 3 Pyrometer Stations before activating the Eternal Furnace!");
          updateHud(player);
          return;
        }
        state.openTargetId = state.openTargetId === 3 ? -1 : 3;
        updateHud(player);
        return;
      }

      if (state.nearbyTarget && state.nearbyTarget.startsWith("station")) {
        const id = Number(state.nearbyTarget.replace("station", ""));
        state.openTargetId = state.openTargetId === id ? -1 : id;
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
      if (!state.active && finalVictoryModalEl) {
        finalVictoryModalEl.classList.remove("is-open");
        finalVictoryModalEl.setAttribute("aria-hidden", "true");
      }
    }

    function reset(player) {
      state.stepIndex = 0;
      state.allPlatforms = createPlatforms();
      state.stations = createStations();
      state.hazards = createHazards();
      state.genActive = false;
      state.furnaceUnlocked = false;
      state.furnaceState = {
        id: CENTRAL_FURNACE.id,
        name: CENTRAL_FURNACE.name,
        targetColor: CENTRAL_FURNACE.targetColor,
        targetLabel: CENTRAL_FURNACE.targetLabel,
        safeMin: CENTRAL_FURNACE.safeMin,
        safeMax: CENTRAL_FURNACE.safeMax,
        holdRequired: CENTRAL_FURNACE.holdRequired,
        driftRate: CENTRAL_FURNACE.driftRate,
        temperature: 76,
        criticalTimer: 0,
        selectedColor: null,
        holdTimer: 0,
        completed: false
      };
      state.confetti = [];
      state.nearbyTarget = null;
      state.openTargetId = -1;
      state.statusBanner = "";
      state.statusBannerTimer = 0;
      state.portalUnlocked = false;
      state.completed = false;
      state.failed = false;
      state.failureReason = "";
      state.shakeTimer = 0;
      state.shakeIntensity = 0;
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

      if (finalVictoryModalEl) {
        finalVictoryModalEl.classList.remove("is-open");
        finalVictoryModalEl.setAttribute("aria-hidden", "true");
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
      if (!state.active || !player || state.failed) {
        return;
      }

      const step = Math.min(dt, 0.05);
      state.time += step;

      if (state.shakeTimer > 0) {
        state.shakeTimer = Math.max(0, state.shakeTimer - step);
        if (state.shakeTimer === 0) {
          state.shakeIntensity = 0;
        }
      }

      // Update golden confetti particles (keeps animating during Grand Victory!)
      for (let i = state.confetti.length - 1; i >= 0; i--) {
        const c = state.confetti[i];
        c.life -= step;
        c.x += c.vx * step;
        c.y += c.vy * step;
        c.vy += 110 * step;
        if (c.life <= 0) {
          state.confetti.splice(i, 1);
        }
      }

      if (state.completed) {
        // Gentle celebratory confetti shower during Grand Victory screen
        if (state.confetti.length < 35 && Math.random() < step * 18) {
          spawnCelebrationConfetti(200 + Math.random() * 600, 90, 4);
        }
        return;
      }

      if (state.statusBannerTimer > 0) {
        state.statusBannerTimer = Math.max(0, state.statusBannerTimer - step);
      }

      if (player.y > 605) {
        triggerFailure("You fell below the Eternal Ember chamber.");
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

      // Update 3 stations + Central Furnace when unlocked
      const activeList = state.furnaceUnlocked
        ? [...state.stations, state.furnaceState]
        : state.stations;

      for (const st of activeList) {
        if (
          app.Pyrometer &&
          app.Pyrometer.updateCoreIntegrity &&
          app.Pyrometer.updateCoreIntegrity(st, step, { warningDrain: 1.5 })
        ) {
          triggerFailure(`${st.name} integrity reached 0%.`);
          return;
        }
        if (st.completed) {
          continue;
        }
        if (state.openTargetId === st.id && st.driftRate !== 0) {
          st.temperature = Math.max(
            0,
            Math.min(100, st.temperature + st.driftRate * step)
          );
        }
        if (isStationTempCritical(st)) {
          st.criticalTimer += step;
          if (st.criticalTimer >= CRITICAL_DANGER_DURATION) {
            triggerFailure(`${st.name} shattered from prolonged critical temperature.`);
            return;
          }
        } else {
          st.criticalTimer = 0;
        }

        if (st.selectedColor === st.targetColor && isStationTempSafe(st)) {
          st.holdTimer += step;
          if (st.holdTimer >= st.holdRequired) {
            st.completed = true;
            if (st.id === 3) {
              state.portalUnlocked = true;
              state.stepIndex = 7;
              state.shakeIntensity = 3.0;
              state.shakeTimer = 0.25;
              spawnCelebrationConfetti(CENTRAL_FURNACE.x, CENTRAL_FURNACE.y - 40, 26);
              setBanner("ETERNAL EMBER STABILIZED! Final Exit Open!");
            }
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

      // Nearby target detection
      state.nearbyTarget = null;
      if (Math.abs(player.x - GEN_1.x) < 40 && Math.abs(player.y - GEN_1.y) < 42) {
        state.nearbyTarget = "gen";
      } else if (
        Math.abs(player.x - CENTRAL_FURNACE.x) < 52 &&
        Math.abs(player.y - CENTRAL_FURNACE.y) < 44
      ) {
        state.nearbyTarget = "furnace";
      } else {
        for (const st of state.stations) {
          if (
            Math.abs(player.x - st.x) < 46 &&
            Math.abs(player.y - st.y) < 44
          ) {
            state.nearbyTarget = `station${st.id}`;
            break;
          }
        }
      }

      // Objective progress
      const done = completedStationsCount();
      if (state.genActive && state.stepIndex < 1) {
        state.stepIndex = 1;
      }
      if (done === 1 && state.stepIndex < 2) {
        state.stepIndex = 2;
      } else if (done === 2 && state.stepIndex < 3) {
        state.stepIndex = 3;
      } else if (done === 3 && !state.furnaceUnlocked) {
        state.furnaceUnlocked = true;
        state.stepIndex = 5;
        setBanner("All 3 Stations Complete! Activate the Central Furnace.");
      }

      if (state.furnaceUnlocked && state.openTargetId === 3 && state.stepIndex < 6) {
        state.stepIndex = 6;
      }

      if (state.portalUnlocked) {
        if (
          Math.abs(player.x - EXIT_PORTAL.x) < 36 &&
          Math.abs(player.y - EXIT_PORTAL.y) < 48
        ) {
          state.completed = true;
          state.openTargetId = -1;
          spawnCelebrationConfetti(500, 260, 36);
          if (typeof onCompleteLevel === "function") {
            onCompleteLevel(10);
          }
        }
      }

      updateHud(player);
    }

    function getCameraShake() {
      if (state.shakeTimer <= 0 || state.shakeIntensity <= 0) {
        return { x: 0, y: 0 };
      }
      return {
        x: Math.sin(state.time * 62) * state.shakeIntensity,
        y: Math.cos(state.time * 54) * state.shakeIntensity * 0.6
      };
    }

    function render(ctx, vfxEnabled) {
      if (!state.active) {
        return;
      }
      if (app.Pyrometer && app.Pyrometer.updateKilnHud) {
        const hudStation =
          getActiveModalStation() ||
          (state.furnaceUnlocked
            ? state.furnaceState
            : state.stations.find((s) => !s.completed) || state.stations[0]);
        app.Pyrometer.updateKilnHud(hudStation);
      }
      const t = state.time;

      // Deep charcoal & glowing amber grand finale atmosphere
      ctx.save();
      ctx.fillStyle = "rgba(26, 20, 16, 0.24)";
      ctx.fillRect(0, 0, 1000, 600);

      // Gigantic Central Eternal Ember Furnace silhouette
      drawGrandFurnace(ctx, t, vfxEnabled);

      // Crystal bridge ghost outlines & Recharge pads
      for (const plat of state.allPlatforms) {
        if (!plat.isCrystal) {
          continue;
        }
        if (!isPlatformActive(plat)) {
          ctx.strokeStyle = "rgba(242, 159, 56, 0.45)";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 5]);
          ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
          ctx.setLineDash([]);
        } else if (vfxEnabled) {
          ctx.fillStyle = "rgba(242, 159, 56, 0.24)";
          ctx.fillRect(plat.x - 2, plat.y - 2, plat.w + 4, plat.h + 4);
        }
      }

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

      drawGenerator(ctx, t, vfxEnabled);
      drawHazards(ctx, t, vfxEnabled);
      for (const st of state.stations) {
        drawStation(ctx, st, t, vfxEnabled);
        drawCore(ctx, st, t, vfxEnabled);
      }
      drawCentralConsole(ctx, t, vfxEnabled);
      drawExitPortal(ctx, t, vfxEnabled);
      drawConfetti(ctx);
    }

    function drawGrandFurnace(ctx, t, vfxEnabled) {
      const fx = 500;
      const fy = 532;
      const pulse = 0.85 + Math.sin(t * 4.2) * 0.15;

      ctx.save();
      ctx.fillStyle = "#2b1d14";
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(fx - 76, fy);
      ctx.lineTo(fx - 58, fy - 165);
      ctx.quadraticCurveTo(fx, fy - 200, fx + 58, fy - 165);
      ctx.lineTo(fx + 76, fy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (vfxEnabled) {
        const halo = ctx.createRadialGradient(fx, fy - 62, 10, fx, fy - 62, 145);
        halo.addColorStop(
          0,
          state.furnaceState.completed
            ? `rgba(255, 224, 140, ${0.52 * pulse})`
            : `rgba(232, 114, 38, ${0.38 * pulse})`
        );
        halo.addColorStop(1, "rgba(217, 107, 39, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(fx, fy - 62, 145, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = state.furnaceState.completed
        ? "#ffbe5c"
        : `rgba(232, 114, 38, ${0.9 * pulse})`;
      ctx.beginPath();
      ctx.arc(fx, fy - 52, 28, Math.PI, 0, false);
      ctx.lineTo(fx + 28, fy - 10);
      ctx.lineTo(fx - 28, fy - 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawGenerator(ctx, t, vfxEnabled) {
      const gx = GEN_1.x;
      const gy = GEN_1.y;

      ctx.save();
      ctx.fillStyle = "#2f2116";
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.fillRect(gx - 16, gy - 36, 32, 36);
      ctx.strokeRect(gx - 16, gy - 36, 32, 36);

      if (state.genActive && vfxEnabled) {
        ctx.fillStyle = `rgba(242, 159, 56, ${0.45 + Math.sin(t * 5) * 0.15})`;
        ctx.beginPath();
        ctx.arc(gx, gy - 18, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = state.genActive ? "#f29f38" : "#1e1611";
      ctx.beginPath();
      ctx.arc(gx, gy - 18, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = state.genActive ? "#235c36" : "#241911";
      ctx.font = 'bold 9px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(state.genActive ? "GEN ON" : "GEN", gx, gy - 44);
      ctx.restore();
    }

    function drawCentralConsole(ctx, t, vfxEnabled) {
      const fx = CENTRAL_FURNACE.x;
      const fy = CENTRAL_FURNACE.y;
      const active = state.furnaceUnlocked;

      ctx.save();
      ctx.fillStyle = state.furnaceState.completed
        ? "#2d4c3e"
        : active
          ? "#5d3920"
          : "#2b1d14";
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.fillRect(fx - 18, fy - 30, 36, 30);
      ctx.strokeRect(fx - 18, fy - 30, 36, 30);

      if (active && vfxEnabled) {
        const pulse = 0.8 + Math.sin(t * 5) * 0.2;
        ctx.fillStyle = state.furnaceState.completed
          ? "rgba(111, 207, 127, 0.5)"
          : `rgba(242, 159, 56, ${0.55 * pulse})`;
        ctx.beginPath();
        ctx.arc(fx, fy - 42, 24, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = state.furnaceState.completed
        ? "#6fcf7f"
        : active
          ? "#f29f38"
          : "#5c4d3c";
      ctx.beginPath();
      ctx.arc(fx, fy - 42, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = state.furnaceState.completed ? "#235c36" : "#241911";
      ctx.font = 'bold 9px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(
        state.furnaceState.completed
          ? "ETERNAL"
          : active
            ? "FURNACE"
            : "SEALED",
        fx,
        fy - 56
      );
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
      ctx.fillRect(px - 15, py - 26, 30, 26);
      ctx.strokeRect(px - 15, py - 26, 30, 26);

      if (vfxEnabled) {
        const glow = ctx.createRadialGradient(px, py - 38, 2, px, py - 38, 24);
        glow.addColorStop(0, st.completed ? "#6fcf7f" : st.targetHex);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py - 38, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = st.completed ? "#6fcf7f" : st.targetHex;
      ctx.beginPath();
      ctx.arc(px, py - 38, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = st.completed ? "#235c36" : "#241911";
      ctx.font = 'bold 9px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText(st.completed ? "LIT" : `S${st.id + 1}`, px, py - 52);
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
        ctx.arc(cx, cy - 15, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = safe ? "#7fd696" : "#e36446";
      ctx.strokeStyle = "#241911";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 26);
      ctx.lineTo(cx + 8, cy - 15);
      ctx.lineTo(cx, cy - 4);
      ctx.lineTo(cx - 8, cy - 15);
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
          const halo = ctx.createRadialGradient(ex, ey - 30, 4, ex, ey - 30, 48);
          halo.addColorStop(0, `rgba(255, 224, 140, ${0.7 * pulse})`);
          halo.addColorStop(1, "rgba(217, 107, 39, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(ex, ey - 30, 48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(255, 198, 92, ${0.95 * pulse})`;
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

    function drawConfetti(ctx) {
      if (state.confetti.length === 0) {
        return;
      }
      ctx.save();
      for (const c of state.confetti) {
        ctx.globalAlpha = Math.max(0, c.life / c.maxLife);
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x - c.size * 0.5, c.y - c.size * 0.5, c.size, c.size * 1.4);
      }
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
            state.openTargetId = -1;
            updateHud(currentPlayerRef);
          }
        });
      }

      if (pyroModalEl) {
        pyroModalEl.querySelectorAll("[data-pyro-color]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const st = getActiveModalStation();
            if (!state.active || !st || st.completed) {
              return;
            }
            st.selectedColor = btn.dataset.pyroColor;
            st.holdTimer = 0;
            updateHud(currentPlayerRef);
          });
        });
      }

      const btnTempDown = document.getElementById("btnTempDown");
      const btnTempUp = document.getElementById("btnTempUp");
      if (btnTempDown) {
        btnTempDown.addEventListener("click", () => {
          const st = getActiveModalStation();
          if (!state.active || !st || st.completed) {
            return;
          }
          st.temperature = Math.max(0, st.temperature - 6);
          updateHud(currentPlayerRef);
        });
      }
      if (btnTempUp) {
        btnTempUp.addEventListener("click", () => {
          const st = getActiveModalStation();
          if (!state.active || !st || st.completed) {
            return;
          }
          st.temperature = Math.min(100, st.temperature + 6);
          updateHud(currentPlayerRef);
        });
      }

      const btnFinalPlayAgain = document.getElementById("btnFinalPlayAgain");
      if (btnFinalPlayAgain) {
        btnFinalPlayAgain.addEventListener("click", () => {
          btnFinalPlayAgain.blur();
          if (state.active && typeof opts.onRequestRestart === "function") {
            opts.onRequestRestart();
          }
        });
      }

      const btnFinalLevels = document.getElementById("btnFinalLevels");
      if (btnFinalLevels) {
        btnFinalLevels.addEventListener("click", () => {
          btnFinalLevels.blur();
          if (state.active && typeof onOpenLevelSelect === "function") {
            onOpenLevelSelect();
          }
        });
      }

      const btnFinalMenu = document.getElementById("btnFinalMenu");
      if (btnFinalMenu) {
        btnFinalMenu.addEventListener("click", () => {
          btnFinalMenu.blur();
          if (state.active && typeof onReturnMenu === "function") {
            onReturnMenu();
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
      getCameraShake,
      isPanelOpen: () => state.openTargetId !== -1,
      isCompleted: () => state.completed,
      isFailed: () => state.failed
    };
  }

  app.Level10 = {
    create: createLevel10Controller
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
