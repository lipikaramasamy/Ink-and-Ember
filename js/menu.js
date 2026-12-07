/**
 * INK & EMBER — Interactive Main Menu Controller
 *
 * Manages level selection (10 planned levels), how-to-play, settings,
 * and master sound state, delegating screen transitions to Navigation.
 */
(function (app) {
  "use strict";

  const PLANNED_LEVELS = [
    { id: 1, title: "The First Spark", unlocked: true, completed: false },
    { id: 2, title: "Ink Pressure", unlocked: false, completed: false },
    { id: 3, title: "The Colour Forge", unlocked: false, completed: false },
    { id: 4, title: "The Draftsman's Draft", unlocked: false, completed: false },
    { id: 5, title: "Tempered Vellum", unlocked: false, completed: false },
    { id: 6, title: "Kiln Flue", unlocked: false, completed: false },
    { id: 7, title: "Calligrapher's Trial", unlocked: false, completed: false },
    { id: 8, title: "Cracked Glaze", unlocked: false, completed: false },
    { id: 9, title: "Crucible Ascent", unlocked: false, completed: false },
    { id: 10, title: "Heart of the Master Kiln", unlocked: false, completed: false }
  ];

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
        card.innerHTML = `
          <span class="level-num">LEVEL ${numLabel}</span>
          <span class="level-name">${level.title}</span>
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

    function markLevelCompleted(levelId) {
      const target = PLANNED_LEVELS.find((l) => l.id === levelId && l.unlocked);
      if (target) {
        target.completed = true;
        if (levelId >= 1 && levelId <= 3 && PLANNED_LEVELS[levelId]) {
          PLANNED_LEVELS[levelId].unlocked = true;
        }
        renderLevels();
      }
    }

    return {
      getState: () => ({ ...state }),
      getActiveScreen: () =>
        navigation ? navigation.getCurrentScreen() : "menu",
      navigateTo: (screenName) => navigate(screenName, 440),
      markLevelCompleted
    };
  }

  app.Menu = {
    create: createMenuController,
    PLANNED_LEVELS
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
