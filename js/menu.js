/**
 * INK & EMBER — Interactive Main Menu & Screen Controller
 *
 * Manages menu navigation, level selection (10 planned levels),
 * how-to-play instructions, settings, and master sound state.
 */
(function (app) {
  "use strict";

  const PLANNED_LEVELS = [
    { id: 1, title: "The Apprentice's Margin", unlocked: true },
    { id: 2, title: "First Firing", unlocked: false },
    { id: 3, title: "Dual Filaments", unlocked: false },
    { id: 4, title: "The Draftsman's Draft", unlocked: false },
    { id: 5, title: "Tempered Vellum", unlocked: false },
    { id: 6, title: "Kiln Flue", unlocked: false },
    { id: 7, title: "Calligrapher's Trial", unlocked: false },
    { id: 8, title: "Cracked Glaze", unlocked: false },
    { id: 9, title: "Crucible Ascent", unlocked: false },
    { id: 10, title: "Heart of the Master Kiln", unlocked: false }
  ];

  const state = {
    activeScreen: "menu",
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

  function createMenuController(onVisualSettingChange) {
    const overlay = document.getElementById("uiOverlay");
    if (!overlay) {
      console.error("UI overlay #uiOverlay not found.");
      return null;
    }

    const screens = overlay.querySelectorAll("[data-screen]");
    const soundBtn = document.getElementById("btnSoundToggle");
    const musicToggle = document.getElementById("toggleMusic");
    const sfxToggle = document.getElementById("toggleSfx");
    const vfxToggle = document.getElementById("toggleVfx");
    const levelGrid = document.getElementById("levelGrid");

    function showScreen(screenName) {
      state.activeScreen = screenName;
      screens.forEach((panel) => {
        const isTarget = panel.dataset.screen === screenName;
        panel.classList.toggle("is-active", isTarget);
        panel.setAttribute("aria-hidden", String(!isTarget));
      });
    }

    function updateSoundUi() {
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
        card.innerHTML = `
          <span class="level-num">LEVEL ${numLabel}</span>
          <span class="level-name">${level.title}</span>
          <span class="level-status">${level.unlocked ? "Available" : "Locked"}</span>
        `;

        if (level.unlocked) {
          card.addEventListener("click", () => {
            playUiTone(520);
            showScreen("game");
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
          playUiTone(520);
          showScreen("game");
        });
      }

      if (btnSelectLevel) {
        btnSelectLevel.addEventListener("click", () => {
          playUiTone(440);
          showScreen("levels");
        });
      }

      if (btnHowToPlay) {
        btnHowToPlay.addEventListener("click", () => {
          playUiTone(440);
          showScreen("howto");
        });
      }

      if (btnSettings) {
        btnSettings.addEventListener("click", () => {
          playUiTone(440);
          showScreen("settings");
        });
      }

      if (soundBtn) {
        soundBtn.addEventListener("click", () => {
          state.soundEnabled = !state.soundEnabled;
          updateSoundUi();
          if (state.soundEnabled) {
            playUiTone(560);
          }
        });
      }

      if (musicToggle) {
        musicToggle.addEventListener("click", () => {
          state.musicEnabled = !state.musicEnabled;
          updateSoundUi();
          playUiTone(480);
        });
      }

      if (sfxToggle) {
        sfxToggle.addEventListener("click", () => {
          state.sfxEnabled = !state.sfxEnabled;
          updateSoundUi();
          playUiTone(480);
        });
      }

      if (vfxToggle) {
        vfxToggle.addEventListener("click", () => {
          state.vfxEnabled = !state.vfxEnabled;
          updateSoundUi();
          playUiTone(480);
          if (typeof onVisualSettingChange === "function") {
            onVisualSettingChange(state.vfxEnabled);
          }
        });
      }

      overlay.querySelectorAll("[data-action='back-menu']").forEach((btn) => {
        btn.addEventListener("click", () => {
          playUiTone(360);
          showScreen("menu");
        });
      });

      window.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && state.activeScreen !== "menu") {
          playUiTone(360);
          showScreen("menu");
        }
      });
    }

    renderLevels();
    updateSoundUi();
    bindEvents();
    showScreen("menu");

    return {
      getState: () => ({ ...state }),
      showScreen
    };
  }

  app.Menu = {
    create: createMenuController,
    PLANNED_LEVELS
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
