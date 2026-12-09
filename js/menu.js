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

  const TROPHIES = [
    { id: "level_1", levelId: 1, name: "First Spark", icon: "✦", desc: "Completed Level 1 and awakened the first spark." },
    { id: "level_2", levelId: 2, name: "Ink Survivor", icon: "🖋", desc: "Survived the blotting ink pressure in Level 2." },
    { id: "level_3", levelId: 3, name: "Colour Master", icon: "◈", desc: "United all three forge colours in Level 3." },
    { id: "level_4", levelId: 4, name: "Manuscript Explorer", icon: "📜", desc: "Conquered the moving manuscripts of Level 4." },
    { id: "level_5", levelId: 5, name: "Core Guardian", icon: "◆", desc: "Shielded the fragile cores in Level 5." },
    { id: "level_6", levelId: 6, name: "Storm Survivor", icon: "⚡", desc: "Endured the Blotting Storm in Level 6." },
    { id: "level_7", levelId: 7, name: "Energy Master", icon: "🔋", desc: "Mastered dual-battery energy in Level 7." },
    { id: "level_8", levelId: 8, name: "Kiln Restorer", icon: "🔥", desc: "Restored all broken kilns in Level 8." },
    { id: "level_9", levelId: 9, name: "Citadel Champion", icon: "🏰", desc: "Conquered the Inkfall Citadel in Level 9." },
    { id: "level_10", levelId: 10, name: "Eternal Ember", icon: "☀", desc: "Claimed the Eternal Ember in Level 10." },
    { id: "master", levelId: 10, isPlatinum: true, name: "MASTER OF INK & EMBER", icon: "♛", desc: "Completed all 10 trials and earned every studio trophy." }
  ];

  const unlockedAchievements = new Set();

  function loadProgress() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(SAVE_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw);
      const levelList = Array.isArray(parsed)
        ? parsed
        : parsed && Array.isArray(parsed.levels)
          ? parsed.levels
          : [];
      for (const entry of levelList) {
        const lvl = PLANNED_LEVELS.find((l) => l.id === entry.id);
        if (lvl) {
          lvl.unlocked = lvl.id === 1 ? true : Boolean(entry.unlocked);
          lvl.completed = Boolean(entry.completed);
          lvl.stars = Math.max(0, Math.min(3, Number(entry.stars) || 0));
        }
      }
      if (parsed && Array.isArray(parsed.achievements)) {
        for (const aid of parsed.achievements) {
          if (TROPHIES.some((t) => t.id === aid)) {
            unlockedAchievements.add(aid);
          }
        }
      }
      // Backfill trophies for already-completed levels if upgrading from older save
      for (const lvl of PLANNED_LEVELS) {
        if (lvl.completed) {
          unlockedAchievements.add(`level_${lvl.id}`);
          if (lvl.id === 10) {
            unlockedAchievements.add("master");
          }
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
      const payload = {
        levels: PLANNED_LEVELS.map((l) => ({
          id: l.id,
          unlocked: l.unlocked,
          completed: l.completed,
          stars: l.stars || 0
        })),
        achievements: Array.from(unlockedAchievements)
      };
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

    function renderAchievements() {
      const gridEl = document.getElementById("achievementGrid");
      const badgeEl = document.getElementById("achievementCountBadge");
      if (badgeEl) {
        badgeEl.textContent = `${unlockedAchievements.size} / ${TROPHIES.length} Trophies Earned`;
      }
      if (!gridEl) {
        return;
      }
      gridEl.innerHTML = "";
      for (const trophy of TROPHIES) {
        const unlocked = unlockedAchievements.has(trophy.id);
        const card = document.createElement("div");
        card.className = [
          "trophy-card",
          unlocked ? "is-unlocked" : "is-locked",
          trophy.isPlatinum ? "is-platinum" : ""
        ]
          .filter(Boolean)
          .join(" ");
        const tagText = trophy.isPlatinum
          ? "PLATINUM ACHIEVEMENT"
          : `LEVEL ${String(trophy.levelId).padStart(2, "0")} TROPHY`;
        card.innerHTML = `
          <div class="trophy-icon" aria-hidden="true">${unlocked ? trophy.icon : "🔒"}</div>
          <span class="trophy-tag">${tagText}</span>
          <strong class="trophy-name">${trophy.name}</strong>
          <span class="trophy-desc">${unlocked ? trophy.desc : "Complete Level " + trophy.levelId + " to unlock."}</span>
        `;
        gridEl.appendChild(card);
      }
    }

    function bindEvents() {
      const btnPlay = document.getElementById("btnPlayGame");
      const btnSelectLevel = document.getElementById("btnSelectLevel");
      const btnAchievements = document.getElementById("btnAchievements");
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
      if (btnAchievements) {
        btnAchievements.addEventListener("click", () => {
          renderAchievements();
          navigate("achievements", 440);
        });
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
    renderAchievements();
    updateSettingsUi();
    bindEvents();

    if (navigation) {
      navigation.refreshSelection();
    }

    function markLevelCompleted(levelId, stars) {
      const target = PLANNED_LEVELS.find((l) => l.id === levelId && l.unlocked);
      let newlyUnlockedLevel = null;
      const newlyUnlockedTrophies = [];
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
            newlyUnlockedLevel = PLANNED_LEVELS[levelId];
          }
        }

        const levelTrophyId = `level_${levelId}`;
        if (!unlockedAchievements.has(levelTrophyId)) {
          const trophy = TROPHIES.find((t) => t.id === levelTrophyId);
          if (trophy) {
            unlockedAchievements.add(levelTrophyId);
            newlyUnlockedTrophies.push(trophy);
          }
        }
        if (levelId === 10 && !unlockedAchievements.has("master")) {
          const masterTrophy = TROPHIES.find((t) => t.id === "master");
          if (masterTrophy) {
            unlockedAchievements.add("master");
            newlyUnlockedTrophies.push(masterTrophy);
          }
        }

        saveProgress();
        renderLevels();
        renderAchievements();
      }
      return { newlyUnlockedLevel, newlyUnlockedTrophies };
    }

    function getProgressSummary() {
      const completedCount = PLANNED_LEVELS.filter((l) => l.completed).length;
      const totalStars = PLANNED_LEVELS.reduce((sum, l) => sum + (l.stars || 0), 0);
      return {
        completedCount,
        totalLevels: PLANNED_LEVELS.length,
        totalStars,
        maxStars: PLANNED_LEVELS.length * 3,
        trophiesEarned: unlockedAchievements.size,
        trophiesTotal: TROPHIES.length,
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
    PLANNED_LEVELS,
    TROPHIES
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
