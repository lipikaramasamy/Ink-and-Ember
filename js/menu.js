/**
 * INK & EMBER — Interactive Main Menu Controller
 *
 * Manages level selection (10 planned levels), how-to-play, settings,
 * and master sound state, delegating screen transitions to Navigation.
 */
(function (app) {
  "use strict";

  const SAVE_KEY = "ink_and_ember_progress_v1";

  const PLANNED_LEVELS = [
    { id: 1, title: "The First Spark", unlocked: true, completed: false, stars: 0 },
    { id: 2, title: "Ink Pressure", unlocked: false, completed: false, stars: 0 },
    { id: 3, title: "The Colour Forge", unlocked: false, completed: false, stars: 0 },
    { id: 4, title: "Moving Manuscripts", unlocked: false, completed: false, stars: 0 },
    { id: 5, title: "Burning Core", unlocked: false, completed: false, stars: 0 },
    { id: 6, title: "Blotting Storm", unlocked: false, completed: false, stars: 0 },
    { id: 7, title: "Dual Energy", unlocked: false, completed: false, stars: 0 },
    { id: 8, title: "The Broken Kiln", unlocked: false, completed: false, stars: 0 },
    { id: 9, title: "Inkfall Citadel", unlocked: false, completed: false, stars: 0 },
    { id: 10, title: "The Eternal Ember", unlocked: false, completed: false, stars: 0 }
  ];

  function loadProgress() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(SAVE_KEY);
      if (!raw) {
        return;
      }
      const saved = JSON.parse(raw);
      if (!Array.isArray(saved)) {
        return;
      }
      for (const entry of saved) {
        const lvl = PLANNED_LEVELS.find((l) => l.id === entry.id);
        if (lvl) {
          lvl.unlocked = lvl.id === 1 ? true : Boolean(entry.unlocked);
          lvl.completed = Boolean(entry.completed);
          lvl.stars = Math.max(0, Math.min(3, Number(entry.stars) || 0));
        }
      }
    } catch (_) {
      // Ignore storage errors silently
    }
  }

  function saveProgress() {
    try {
      if (!window.localStorage) {
        return;
      }
      const payload = PLANNED_LEVELS.map((l) => ({
        id: l.id,
        unlocked: l.unlocked,
        completed: l.completed,
        stars: l.stars || 0
      }));
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch (_) {
      // Ignore storage errors silently
    }
  }

  loadProgress();

  const state = {
    soundEnabled: true,
    musicEnabled: true,
    sfxEnabled: true,
    vfxEnabled: true
  };

  let audioCtx = null;

  /**
   * Play a subtle synthesized UI chime using Web Audio API (no external assets).
   * @param {number} freq
   */
  function playUiTone(freq) {
    if (!state.soundEnabled || !state.sfxEnabled) {
      return;
    }

    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        return;
      }
      if (!audioCtx) {
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.07);

      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    } catch (_) {
      // Ignore audio restrictions silently
    }
  }

  function createMenuController(optionsOrCallback) {
    const options =
      typeof optionsOrCallback === "function"
        ? { onVisualSettingChange: optionsOrCallback }
        : optionsOrCallback || {};
    const onVisualSettingChange = options.onVisualSettingChange;
    const onScreenChange = options.onScreenChange;
    const onSelectLevel = options.onSelectLevel;

    const overlay = document.getElementById("uiOverlay");
    if (!overlay) {
      console.error("UI overlay #uiOverlay not found.");
      return null;
    }

    const soundBtn = document.getElementById("btnSoundToggle");
    const musicToggle = document.getElementById("toggleMusic");
    const sfxToggle = document.getElementById("toggleSfx");
    const vfxToggle = document.getElementById("toggleVfx");
    const levelGrid = document.getElementById("levelGrid");

    function updateSettingsUi() {
      if (soundBtn) {
        soundBtn.textContent = `SOUND: ${state.soundEnabled ? "ON" : "OFF"}`;
        soundBtn.setAttribute("aria-pressed", String(state.soundEnabled));
      }
      if (musicToggle) {
        musicToggle.textContent = state.musicEnabled ? "ON" : "OFF";
        musicToggle.classList.toggle("is-on", state.musicEnabled);
        musicToggle.setAttribute("aria-pressed", String(state.musicEnabled));
      }
      if (sfxToggle) {
        sfxToggle.textContent = state.sfxEnabled ? "ON" : "OFF";
        sfxToggle.classList.toggle("is-on", state.sfxEnabled);
        sfxToggle.setAttribute("aria-pressed", String(state.sfxEnabled));
      }
      if (vfxToggle) {
        vfxToggle.textContent = state.vfxEnabled ? "ON" : "OFF";
        vfxToggle.classList.toggle("is-on", state.vfxEnabled);
        vfxToggle.setAttribute("aria-pressed", String(state.vfxEnabled));
      }

      overlay.classList.toggle("vfx-off", !state.vfxEnabled);
    }

    const navigation = app.Navigation
      ? app.Navigation.create(overlay, {
          onNavigate: (screenName) => {
            updateSettingsUi();
            if (typeof onScreenChange === "function") {
              onScreenChange(screenName);
            }
          }
        })
      : null;

    function navigate(screenName, toneFreq) {
      if (navigation && navigation.navigateTo(screenName)) {
        playUiTone(toneFreq);
      }
    }

    function renderLevels() {
      if (!levelGrid) {
        return;
      }
      levelGrid.innerHTML = "";

      PLANNED_LEVELS.forEach((level) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = level.unlocked
          ? "level-card is-unlocked"
          : "level-card is-locked";
        card.disabled = !level.unlocked;

        const numLabel = String(level.id).padStart(2, "0");
        const statusLabel = level.completed
          ? "Completed"
          : level.unlocked
            ? "Available"
            : "Locked";
        const starCount = Math.max(0, Math.min(3, level.stars || 0));
        const starsHtml = level.completed
          ? `<span class="level-stars-badge">${"★".repeat(starCount)}${"☆".repeat(3 - starCount)}</span>`
          : "";
        card.innerHTML = `
          <span class="level-num">LEVEL ${numLabel}</span>
          <span class="level-name">${level.title}</span>
          ${starsHtml}
          <span class="level-status">${statusLabel}</span>
        `;

        if (level.unlocked) {
          card.addEventListener("click", () => {
            if (typeof onSelectLevel === "function") {
              onSelectLevel(level.id);
            }
            navigate("game", 520);
          });
        }

        levelGrid.appendChild(card);
      });
    }

    function bindEvents() {
      const btnPlay = document.getElementById("btnPlayGame");
      const btnSelectLevel = document.getElementById("btnSelectLevel");
      const btnHowToPlay = document.getElementById("btnHowToPlay");
      const btnSettings = document.getElementById("btnSettings");

      if (btnPlay) {
        btnPlay.addEventListener("click", () => {
          if (typeof onSelectLevel === "function") {
            onSelectLevel(1);
          }
          navigate("game", 520);
        });
      }
      if (btnSelectLevel) {
        btnSelectLevel.addEventListener("click", () => navigate("levels", 440));
      }
      if (btnHowToPlay) {
        btnHowToPlay.addEventListener("click", () => navigate("howto", 440));
      }
      if (btnSettings) {
        btnSettings.addEventListener("click", () => navigate("settings", 440));
      }

      if (soundBtn) {
        soundBtn.addEventListener("click", () => {
          state.soundEnabled = !state.soundEnabled;
          updateSettingsUi();
          if (state.soundEnabled) {
            playUiTone(560);
          }
        });
      }

      if (musicToggle) {
        musicToggle.addEventListener("click", () => {
          state.musicEnabled = !state.musicEnabled;
          updateSettingsUi();
          playUiTone(480);
        });
      }

      if (sfxToggle) {
        sfxToggle.addEventListener("click", () => {
          state.sfxEnabled = !state.sfxEnabled;
          updateSettingsUi();
          playUiTone(480);
        });
      }

      if (vfxToggle) {
        vfxToggle.addEventListener("click", () => {
          state.vfxEnabled = !state.vfxEnabled;
          updateSettingsUi();
          playUiTone(480);
          if (typeof onVisualSettingChange === "function") {
            onVisualSettingChange(state.vfxEnabled);
          }
        });
      }

      overlay.querySelectorAll("[data-action='back-menu']").forEach((btn) => {
        btn.addEventListener("click", () => navigate("menu", 360));
      });
    }

    renderLevels();
    updateSettingsUi();
    bindEvents();

    if (navigation) {
      navigation.refreshSelection();
    }

    function markLevelCompleted(levelId, stars) {
      const target = PLANNED_LEVELS.find((l) => l.id === levelId && l.unlocked);
      let newlyUnlocked = null;
      if (target) {
        target.completed = true;
        if (typeof stars === "number" && stars > (target.stars || 0)) {
          target.stars = Math.max(1, Math.min(3, Math.round(stars)));
        } else if (!target.stars) {
          target.stars = 1;
        }
        if (levelId >= 1 && levelId <= 9 && PLANNED_LEVELS[levelId]) {
          if (!PLANNED_LEVELS[levelId].unlocked) {
            PLANNED_LEVELS[levelId].unlocked = true;
            newlyUnlocked = PLANNED_LEVELS[levelId];
          }
        }
        saveProgress();
        renderLevels();
      }
      return newlyUnlocked;
    }

    function getProgressSummary() {
      const completedCount = PLANNED_LEVELS.filter((l) => l.completed).length;
      const totalStars = PLANNED_LEVELS.reduce((sum, l) => sum + (l.stars || 0), 0);
      return {
        completedCount,
        totalLevels: PLANNED_LEVELS.length,
        totalStars,
        maxStars: PLANNED_LEVELS.length * 3,
        levels: PLANNED_LEVELS.map((l) => ({ ...l }))
      };
    }

    return {
      getState: () => ({ ...state }),
      getActiveScreen: () =>
        navigation ? navigation.getCurrentScreen() : "menu",
      navigateTo: (screenName) => navigate(screenName, 440),
      markLevelCompleted,
      getProgressSummary
    };
  }

  app.Menu = {
    create: createMenuController,
    PLANNED_LEVELS
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
