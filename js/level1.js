/**
 * INK & EMBER — Level 1: The First Spark (Cinematic Tutorial Experience)
 *
 * Manages Level 1 layout, cinematic intro, parallax parchment workshop
 * environment, interactive tutorial cards, pyrometer & kiln awakening effects,
 * completion celebration, and Web Audio polish.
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

  const CANDLES = [
    { x: 205, y: 458, scale: 0.9 },
    { x: 302, y: 458, scale: 0.78 },
    { x: 405, y: 392, scale: 0.85 },
    { x: 565, y: 392, scale: 0.85 },
    { x: 675, y: 448, scale: 0.82 },
    { x: 836, y: 376, scale: 0.9 }
  ];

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

  const TUTORIAL_CARDS = [
    {
      step: "TUTORIAL 1 / 6",
      title: "Awaken Your Step",
      desc: "Move left and right across the workshop floor.",
      keysHtml:
        '<kbd class="l1-key is-pulsing">A</kbd><kbd class="l1-key is-pulsing">D</kbd><span class="l1-key-or">or</span><kbd class="l1-key">←</kbd><kbd class="l1-key">→</kbd>'
    },
    {
      step: "TUTORIAL 2 / 6",
      title: "Ascend the Shelves",
      desc: "Jump onto the wooden shelf toward the center stone.",
      keysHtml:
        '<kbd class="l1-key is-pulsing">SPACE</kbd><span class="l1-key-or">or</span><kbd class="l1-key">W</kbd><kbd class="l1-key">↑</kbd>'
    },
    {
      step: "TUTORIAL 3 / 6",
      title: "Approach the Pyrometer",
      desc: "Step beside the glowing Pyrometer Machine on the center stone.",
      keysHtml: '<kbd class="l1-key is-pulsing">→</kbd><span class="l1-key-or">Center Platform</span>'
    },
    {
      step: "TUTORIAL 4 / 6",
      title: "Inspect the Machine",
      desc: "Open the Pyrometer controls when the prompt appears.",
      keysHtml: '<kbd class="l1-key is-pulsing">E</kbd><span class="l1-key-or">or Click Prompt</span>'
    },
    {
      step: "TUTORIAL 5 / 6",
      title: "Match Amber Filament",
      desc: "Select the Amber Glow filament to link with the kiln.",
      keysHtml: '<kbd class="l1-key is-pulsing">☀ Amber</kbd><span class="l1-key-or">in Panel</span>'
    },
    {
      step: "TUTORIAL 6 / 6",
      title: "Awaken & Escape",
      desc: "Keep kiln heat inside 42°–68°, then enter the Exit Portal!",
      keysHtml: '<kbd class="l1-key is-pulsing">42°–68°</kbd><span class="l1-key-or">→</span><kbd class="l1-key is-pulsing">PORTAL</kbd>'
    }
  ];

  function createDustMotes() {
    const motes = [];
    for (let i = 0; i < 22; i++) {
      motes.push({
        x: (i * 47 + 30) % 980,
        y: (i * 53 + 60) % 510,
        vx: 4 + (i % 3) * 3,
        vy: -5 - (i % 4) * 2,
        radius: 1.2 + (i % 3) * 0.65,
        phase: i * 0.6
      });
    }
    return motes;
  }

  function createInkWisps() {
    const wisps = [];
    for (let i = 0; i < 6; i++) {
      wisps.push({
        x: 110 + i * 155,
        y: 165 + (i % 3) * 75,
        phase: i * 1.1,
        len: 36 + (i % 3) * 14
      });
    }
    return wisps;
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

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
    const victoryStatsEl = document.getElementById("victoryLevelStats");
    const victoryStatTimeEl = document.getElementById("victoryStatTime");
    const victoryStatObjEl = document.getElementById("victoryStatObjectives");
    const gameOverModalEl = document.getElementById("levelGameOverModal");
    const gameOverReasonEl = document.getElementById("gameOverReason");

    const introOverlayEl = document.getElementById("level1IntroOverlay");
    const btnLevel1Start = document.getElementById("btnLevel1Start");
    const tutorialCardEl = document.getElementById("level1TutorialCard");
    const tutStepTagEl = document.getElementById("l1TutStepTag");
    const tutTitleEl = document.getElementById("l1TutTitle");
    const tutDescEl = document.getElementById("l1TutDesc");
    const tutKeysEl = document.getElementById("l1TutKeys");

    // Web Audio synthesis state (scoped safely to Level 1)
    let audioCtx = null;
    let ambientMaster = null;
    let ambientOscA = null;
    let ambientOscB = null;

    function getAudioSettings() {
      if (app.Menu && typeof app.Menu.getState === "function") {
        return app.Menu.getState();
      }
      return { soundEnabled: true, musicEnabled: true, sfxEnabled: true };
    }

    function ensureAudioCtx() {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        return null;
      }
      if (!audioCtx) {
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      return audioCtx;
    }

    function playChime(freqs, duration, volume) {
      const settings = getAudioSettings();
      if (!settings.soundEnabled || !settings.sfxEnabled) {
        return;
      }
      try {
        const ctx = ensureAudioCtx();
        if (!ctx) {
          return;
        }
        const now = ctx.currentTime;
        freqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const startAt = now + idx * 0.065;
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, startAt);
          gain.gain.setValueAtTime(0.001, startAt);
          gain.gain.linearRampToValueAtTime(volume || 0.04, startAt + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0008, startAt + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(startAt);
          osc.stop(startAt + duration + 0.02);
        });
      } catch (_) {
        // Ignore browser autoplay restrictions silently
      }
    }

    function stopAmbientMusic() {
      try {
        if (ambientOscA) {
          ambientOscA.stop();
          ambientOscA.disconnect();
          ambientOscA = null;
        }
        if (ambientOscB) {
          ambientOscB.stop();
          ambientOscB.disconnect();
          ambientOscB = null;
        }
        if (ambientMaster) {
          ambientMaster.disconnect();
          ambientMaster = null;
        }
      } catch (_) {
        ambientOscA = null;
        ambientOscB = null;
        ambientMaster = null;
      }
    }

    function syncAmbientMusic() {
      const settings = getAudioSettings();
      const shouldPlay =
        state.active &&
        !state.introOpen &&
        !state.completed &&
        !state.failed &&
        settings.soundEnabled &&
        settings.musicEnabled;

      if (!shouldPlay) {
        if (ambientMaster) {
          stopAmbientMusic();
        }
        return;
      }

      if (ambientMaster) {
        return;
      }

      try {
        const ctx = ensureAudioCtx();
        if (!ctx) {
          return;
        }
        const now = ctx.currentTime;
        ambientMaster = ctx.createGain();
        ambientMaster.gain.setValueAtTime(0.001, now);
        ambientMaster.gain.linearRampToValueAtTime(0.018, now + 0.9);
        ambientMaster.connect(ctx.destination);

        ambientOscA = ctx.createOscillator();
        ambientOscA.type = "sine";
        ambientOscA.frequency.setValueAtTime(146.83, now); // D3 warm pad
        ambientOscA.connect(ambientMaster);
        ambientOscA.start(now);

        ambientOscB = ctx.createOscillator();
        ambientOscB.type = "triangle";
        ambientOscB.frequency.setValueAtTime(220.0, now); // A3 fifth
        ambientOscB.connect(ambientMaster);
        ambientOscB.start(now);
      } catch (_) {
        stopAmbientMusic();
      }
    }

    const state = {
      active: true,
      introOpen: true,
      entranceTimer: 0,
      stepIndex: 0,
      movedDistance: 0,
      lastPlayerX: 92,
      lastPlayerY: 532,
      wasGrounded: true,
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
      time: 0,
      dustMotes: createDustMotes(),
      inkWisps: createInkWisps(),
      playerTrail: [],
      magicParticles: [],
      confetti: []
    };

    function spawnMagicBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 42 + Math.random() * 88;
        state.magicParticles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 22,
          radius: 1.8 + Math.random() * 2.2,
          color,
          alpha: 0.95
        });
      }
    }

    function spawnVictoryConfetti() {
      const palette = ["#f29f38", "#ffe394", "#c49a52", "#6fcf7f", "#e87e32"];
      state.confetti = [];
      for (let i = 0; i < 48; i++) {
        state.confetti.push({
          x: 80 + Math.random() * 840,
          y: -15 - Math.random() * 140,
          vx: (Math.random() - 0.5) * 70,
          vy: 75 + Math.random() * 110,
          w: 5 + Math.random() * 5,
          h: 3 + Math.random() * 4,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 6,
          color: palette[i % palette.length],
          alpha: 0.95
        });
      }
    }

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
      stopAmbientMusic();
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

    function updateTutorialCard() {
      if (!tutorialCardEl) {
        return;
      }
      const visible =
        state.active &&
        !state.introOpen &&
        !state.completed &&
        !state.failed;
      tutorialCardEl.classList.toggle("is-visible", visible);
      tutorialCardEl.setAttribute("aria-hidden", String(!visible));
      if (!visible) {
        return;
      }

      let cardIdx = 0;
      if (state.stepIndex <= 0) {
        cardIdx = 0;
      } else if (state.stepIndex === 1) {
        cardIdx = 1;
      } else if (state.stepIndex === 2) {
        cardIdx = 2;
      } else if (state.stepIndex === 3) {
        cardIdx = 3;
      } else if (state.stepIndex === 4) {
        cardIdx = 4;
      } else {
        cardIdx = 5;
      }

      const card = TUTORIAL_CARDS[cardIdx];
      if (tutStepTagEl) {
        tutStepTagEl.textContent = card.step;
      }
      if (tutTitleEl) {
        tutTitleEl.textContent = card.title;
      }
      if (tutDescEl) {
        tutDescEl.textContent = card.desc;
      }
      if (tutKeysEl && tutKeysEl.dataset.cardIdx !== String(cardIdx)) {
        tutKeysEl.innerHTML = card.keysHtml;
        tutKeysEl.dataset.cardIdx = String(cardIdx);
      }
    }

    function updateHud() {
      if (!state.active) {
        if (introOverlayEl) {
          introOverlayEl.classList.remove("is-open");
          introOverlayEl.setAttribute("aria-hidden", "true");
        }
        if (tutorialCardEl) {
          tutorialCardEl.classList.remove("is-visible");
          tutorialCardEl.setAttribute("aria-hidden", "true");
        }
        if (victoryStatsEl) {
          victoryStatsEl.classList.remove("is-visible");
          victoryStatsEl.setAttribute("aria-hidden", "true");
        }
        return;
      }

      if (introOverlayEl) {
        introOverlayEl.classList.toggle("is-open", state.introOpen);
        introOverlayEl.setAttribute("aria-hidden", String(!state.introOpen));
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
          !state.introOpen &&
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
            victoryTitleEl.textContent = "THE FIRST SPARK HAS AWAKENED!";
          }
          if (victoryCopyEl) {
            victoryCopyEl.textContent =
              "You mastered movement, calibrated the Pyrometer filament, stabilized the kiln, and protected the Fragile Core. The studio's first spark burns bright!";
          }
          if (victoryStatsEl) {
            victoryStatsEl.classList.add("is-visible");
            victoryStatsEl.setAttribute("aria-hidden", "false");
          }
          if (victoryStatTimeEl) {
            victoryStatTimeEl.textContent = formatTime(state.time);
          }
          if (victoryStatObjEl) {
            victoryStatObjEl.textContent = `${OBJECTIVES.length} / ${OBJECTIVES.length}`;
          }
        } else if (victoryStatsEl) {
          victoryStatsEl.classList.remove("is-visible");
          victoryStatsEl.setAttribute("aria-hidden", "true");
        }
      }

      updateTutorialCard();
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
      const wasCalibrated = state.machineCalibrated;
      if (isColorMatched() && isTempSafe()) {
        state.machineCalibrated = true;
        state.portalUnlocked = true;
        advanceStepTo(7);
        if (!wasCalibrated) {
          spawnMagicBurst(PYROMETER.x, PYROMETER.y - 46, "#f29f38", 14);
          spawnMagicBurst(FRAGILE_CORE.x, FRAGILE_CORE.y - 28, "#6fcf7f", 16);
          spawnMagicBurst(EXIT_PORTAL.x, EXIT_PORTAL.y - 36, "#ffe394", 16);
          playChime([523.25, 659.25, 783.99], 0.24, 0.045);
        }
      } else if (isColorMatched()) {
        advanceStepTo(5);
        spawnMagicBurst(PYROMETER.x, PYROMETER.y - 46, "#f29f38", 10);
        playChime([440, 554.37], 0.16, 0.035);
      }
      updateHud();
    }

    function openPyrometerPanel() {
      if (state.completed || state.introOpen) {
        return;
      }
      state.panelOpen = true;
      advanceStepTo(4);
      spawnMagicBurst(PYROMETER.x, PYROMETER.y - 46, "#ffe394", 8);
      playChime([392, 493.88], 0.14, 0.035);
      updateHud();
    }

    function closePyrometerPanel() {
      state.panelOpen = false;
      updateHud();
    }

    function dismissIntro() {
      if (!state.introOpen) {
        return;
      }
      state.introOpen = false;
      state.entranceTimer = 1.15;
      spawnMagicBurst(92, 508, "#f29f38", 16);
      playChime([329.63, 440, 523.25], 0.22, 0.04);
      syncAmbientMusic();
      updateHud();
    }

    function reset(player) {
      state.introOpen = true;
      state.entranceTimer = 0;
      state.stepIndex = 0;
      state.movedDistance = 0;
      state.lastPlayerX = 92;
      state.lastPlayerY = 532;
      state.wasGrounded = true;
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
      state.playerTrail = [];
      state.magicParticles = [];
      state.confetti = [];
      stopAmbientMusic();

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
      if (!state.active) {
        stopAmbientMusic();
        updateHud();
      }
    }

    function updateParticles(step) {
      for (const m of state.dustMotes) {
        m.x += m.vx * step;
        m.y += m.vy * step;
        if (m.x > 985) m.x = 15;
        if (m.y < 30) m.y = 520;
      }

      for (let i = state.playerTrail.length - 1; i >= 0; i--) {
        state.playerTrail[i].alpha -= step * 3.2;
        if (state.playerTrail[i].alpha <= 0) {
          state.playerTrail.splice(i, 1);
        }
      }

      for (let i = state.magicParticles.length - 1; i >= 0; i--) {
        const p = state.magicParticles[i];
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.vy += 45 * step;
        p.alpha -= step * 1.45;
        if (p.alpha <= 0) {
          state.magicParticles.splice(i, 1);
        }
      }

      for (let i = state.confetti.length - 1; i >= 0; i--) {
        const c = state.confetti[i];
        c.x += c.vx * step;
        c.y += c.vy * step;
        c.rot += c.vRot * step;
        if (c.y > 620) {
          c.y = -12;
          c.x = 80 + Math.random() * 840;
        }
      }
    }

    function update(dt, player) {
      if (!state.active || !player) {
        return;
      }

      const step = Math.min(dt, 0.05);
      updateParticles(step);
      syncAmbientMusic();

      if (state.introOpen || state.completed || state.failed) {
        return;
      }

      state.time += step;
      if (state.entranceTimer > 0) {
        state.entranceTimer = Math.max(0, state.entranceTimer - step);
      }

      // Subtle movement trail & landing puff
      if (Math.abs(player.vx) > 25 || !player.grounded) {
        if (state.playerTrail.length < 10) {
          state.playerTrail.push({
            x: player.x,
            y: player.y - 24,
            alpha: 0.48
          });
        }
      }
      if (!state.wasGrounded && player.grounded) {
        spawnMagicBurst(player.x, player.y - 2, "#e8b366", 5);
      }
      state.wasGrounded = Boolean(player.grounded);
      state.lastPlayerY = player.y;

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
          stopAmbientMusic();
          spawnVictoryConfetti();
          playChime([523.25, 659.25, 783.99, 1046.5], 0.34, 0.05);
          if (typeof onCompleteLevel === "function") {
            onCompleteLevel(1);
          }
        }
      }

      updateHud();
    }

    function drawWorkshopBackdrop(ctx, t, vfxEnabled) {
      const parallaxX = (state.lastPlayerX - 500) * 0.035;

      ctx.save();
      // Subtle recessed parchment studio arches in background
      ctx.strokeStyle = "rgba(92, 62, 38, 0.14)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const ax = 200 + i * 300 - parallaxX;
        ctx.beginPath();
        ctx.moveTo(ax - 75, 532);
        ctx.lineTo(ax - 75, 220);
        ctx.arc(ax, 220, 75, Math.PI, 0, false);
        ctx.lineTo(ax + 75, 532);
        ctx.stroke();
      }

      // Magical ink wisps drifting softly in background
      if (vfxEnabled) {
        ctx.strokeStyle = "rgba(42, 30, 22, 0.16)";
        ctx.lineWidth = 1.6;
        for (const w of state.inkWisps) {
          const wx = w.x - parallaxX * 0.6;
          const wy = w.y + Math.sin(t * 1.4 + w.phase) * 8;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + w.len * 0.5, wy - 10, wx + w.len, wy + 2);
          ctx.stroke();
        }
      }

      // Animated workshop candles on platforms
      for (const c of CANDLES) {
        const flicker = 0.85 + Math.sin(t * 11 + c.x) * 0.15;
        const h = 14 * c.scale;
        ctx.fillStyle = "#efe0be";
        ctx.strokeStyle = "#3f2b1d";
        ctx.lineWidth = 1;
        ctx.fillRect(c.x - 3, c.y - h, 6, h);
        ctx.strokeRect(c.x - 3, c.y - h, 6, h);

        if (vfxEnabled) {
          const halo = ctx.createRadialGradient(
            c.x,
            c.y - h - 5,
            1,
            c.x,
            c.y - h - 5,
            24 * c.scale
          );
          halo.addColorStop(0, `rgba(255, 208, 110, ${0.42 * flicker})`);
          halo.addColorStop(1, "rgba(242, 159, 56, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(c.x, c.y - h - 5, 24 * c.scale, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = "#ffdf8c";
        ctx.beginPath();
        ctx.ellipse(c.x, c.y - h - 4, 2.3, 4.2 * flicker, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating golden dust motes
      if (vfxEnabled) {
        for (const m of state.dustMotes) {
          const alpha = 0.25 + 0.25 * Math.sin(t * 2.5 + m.phase);
          ctx.fillStyle = `rgba(242, 179, 72, ${alpha})`;
          ctx.beginPath();
          ctx.arc(m.x - parallaxX * 0.8, m.y, m.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawWorkshopKiln(ctx, t, vfxEnabled) {
      const kx = FRAGILE_CORE.x;
      const ky = FRAGILE_CORE.y;
      const progress = state.machineCalibrated
        ? 1
        : isColorMatched()
          ? 0.6
          : 0.25;
      const pulse = 0.85 + Math.sin(t * 4.2) * 0.15;

      ctx.save();
      // Stone kiln arch behind the Fragile Core
      ctx.fillStyle = "#3f2b1d";
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(kx - 42, ky);
      ctx.lineTo(kx - 36, ky - 74);
      ctx.arc(kx, ky - 74, 36, Math.PI, 0, false);
      ctx.lineTo(kx + 42, ky);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner hearth glow scaling with regulation progress
      if (vfxEnabled) {
        const glow = ctx.createRadialGradient(kx, ky - 34, 4, kx, ky - 34, 72);
        glow.addColorStop(
          0,
          `rgba(242, 159, 56, ${0.55 * progress * pulse})`
        );
        glow.addColorStop(1, "rgba(217, 107, 39, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(kx, ky - 34, 72, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = state.machineCalibrated
        ? `rgba(127, 214, 150, ${0.42 * pulse})`
        : `rgba(232, 114, 38, ${0.48 * progress * pulse})`;
      ctx.beginPath();
      ctx.arc(kx, ky - 36, 20, Math.PI, 0, false);
      ctx.lineTo(kx + 20, ky - 8);
      ctx.lineTo(kx - 20, ky - 8);
      ctx.closePath();
      ctx.fill();

      // Subtle rising heat-wave shimmer when kiln is warm
      if (vfxEnabled && state.temperature > 55) {
        ctx.strokeStyle = "rgba(242, 159, 56, 0.22)";
        ctx.lineWidth = 1.4;
        for (let i = -1; i <= 1; i++) {
          const wx = kx + i * 14;
          const offset = Math.sin(t * 6 + i) * 3;
          ctx.beginPath();
          ctx.moveTo(wx, ky - 84);
          ctx.quadraticCurveTo(wx + offset, ky - 96, wx - offset, ky - 108);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    /**
     * Render Level 1 atmospheric workshop, interactive objects, and celebrations.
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

      // 0. Layered parchment workshop atmosphere
      drawWorkshopBackdrop(ctx, t, vfxEnabled);

      // 1. Subtle Starting Area Rune & Entrance Summon Ring
      ctx.save();
      ctx.fillStyle = "rgba(74, 50, 34, 0.65)";
      ctx.font = 'bold 11px Georgia, "Palatino Linotype", serif';
      ctx.textAlign = "center";
      ctx.fillText("START", 92, 554);

      if (state.entranceTimer > 0 && vfxEnabled) {
        const p = state.entranceTimer / 1.15;
        ctx.strokeStyle = `rgba(242, 179, 72, ${p * 0.85})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(92, 526, 22 + (1 - p) * 26, 8 + (1 - p) * 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Player movement golden trail
      if (vfxEnabled && state.playerTrail.length > 0) {
        ctx.save();
        for (const tr of state.playerTrail) {
          ctx.fillStyle = `rgba(242, 169, 66, ${tr.alpha * 0.32})`;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Conduit beam when filament colour matches
      if (isColorMatched()) {
        ctx.save();
        const beamAlpha = state.machineCalibrated
          ? 0.52
          : 0.35 + Math.sin(t * 7) * 0.12;
        ctx.strokeStyle = state.machineCalibrated
          ? `rgba(111, 207, 127, ${beamAlpha})`
          : `rgba(242, 159, 56, ${beamAlpha})`;
        ctx.lineWidth = state.machineCalibrated ? 3 : 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(PYROMETER.x, PYROMETER.y - 48);
        ctx.quadraticCurveTo(
          (PYROMETER.x + FRAGILE_CORE.x) * 0.5,
          PYROMETER.y - 78,
          FRAGILE_CORE.x,
          FRAGILE_CORE.y - 32
        );
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 2. Workshop Kiln + Fragile Core
      drawWorkshopKiln(ctx, t, vfxEnabled);
      drawFragileCore(ctx, t, vfxEnabled);

      // 3. Magical Pyrometer Machine on center stone platform
      drawPyrometerMachine(ctx, t, vfxEnabled);

      // 4. Exit Portal on upper right stone platform
      drawExitPortal(ctx, t, vfxEnabled);

      // 5. Magic bursts & victory confetti
      if (vfxEnabled && state.magicParticles.length > 0) {
        ctx.save();
        for (const p of state.magicParticles) {
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (state.completed && vfxEnabled && state.confetti.length > 0) {
        ctx.save();
        for (const c of state.confetti) {
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
        }
        ctx.restore();
      }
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
      ctx.fillStyle = "#3f2b1d";
      ctx.strokeStyle = "#1c1612";
      ctx.lineWidth = 2;
      ctx.fillRect(px - 20, py - 34, 40, 34);
      ctx.strokeRect(px - 20, py - 34, 40, 34);

      ctx.fillStyle = "#c49a52";
      ctx.fillRect(px - 23, py - 38, 46, 6);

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

      ctx.fillStyle = state.machineCalibrated ? "#6fcf7f" : "#f29f38";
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
        const aura = ctx.createRadialGradient(cx, cy - 26, 2, cx, cy - 26, 30);
        if (safe) {
          aura.addColorStop(0, "rgba(111, 207, 127, 0.5)");
          aura.addColorStop(1, "rgba(111, 207, 127, 0)");
        } else {
          aura.addColorStop(0, "rgba(217, 72, 48, 0.55)");
          aura.addColorStop(1, "rgba(217, 72, 48, 0)");
        }
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy - 26, 30, 0, Math.PI * 2);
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
          const halo = ctx.createRadialGradient(
            ex,
            ey - 34,
            4,
            ex,
            ey - 34,
            48
          );
          halo.addColorStop(0, `rgba(255, 224, 140, ${0.58 * pulse})`);
          halo.addColorStop(1, "rgba(217, 107, 39, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(ex, ey - 34, 48, 0, Math.PI * 2);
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
      if (btnLevel1Start) {
        btnLevel1Start.addEventListener("click", () => {
          btnLevel1Start.blur();
          if (state.active) {
            dismissIntro();
          }
        });
      }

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
        if (!state.active) {
          return;
        }
        if (state.introOpen && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          dismissIntro();
          return;
        }
        if (
          event.key.toLowerCase() === "e" &&
          !state.introOpen &&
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
      isPanelOpen: () => state.panelOpen || state.introOpen,
      isCompleted: () => state.completed,
      isFailed: () => state.failed
    };
  }

  app.Level1 = {
    create: createLevel1Controller,
    PLATFORMS: LEVEL_PLATFORMS
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
