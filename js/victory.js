/**
 * INK & EMBER — Unified Victory, Star Rating & Celebration System
 *
 * Manages the level victory modal, unique per-level completion headlines,
 * deterministic 1-3 star rating, real performance statistics, unlock
 * celebrations, grand finale modal, Web Audio fanfare, and canvas VFX.
 */
(function (app) {
  "use strict";

  const LEVEL_META = {
    1: {
      name: "THE FIRST SPARK",
      headline: "THE FIRST SPARK HAS AWAKENED!",
      copy: "You mastered movement, calibrated the Pyrometer filament, stabilized the kiln, and protected the Fragile Core.",
      parTime: 48
    },
    2: {
      name: "INK PRESSURE",
      headline: "YOU MASTERED THE INK PRESSURE!",
      copy: "You dashed past the blotting ink spills, balanced both ember batteries, and kept the Fragile Core intact.",
      parTime: 65
    },
    3: {
      name: "THE COLOUR FORGE",
      headline: "THE COLOURS HAVE UNITED!",
      copy: "Every forge filament harmonized and both kilns burned steady under your calibration.",
      parTime: 75
    },
    4: {
      name: "MOVING MANUSCRIPTS",
      headline: "THE MANUSCRIPTS ARE CONQUERED!",
      copy: "You rode the floating parchment ledges and stabilized the upper kiln without faltering.",
      parTime: 80
    },
    5: {
      name: "BURNING CORE",
      headline: "THE CORE IS SAFE!",
      copy: "Both dual-kiln cores endured the central furnace heat and returned to perfect equilibrium.",
      parTime: 90
    },
    6: {
      name: "BLOTTING STORM",
      headline: "YOU SURVIVED THE BLOTING STORM!",
      copy: "Through storm-lashed shelves and surging ink hazards, every storm kiln held its flame.",
      parTime: 95
    },
    7: {
      name: "DUAL ENERGY",
      headline: "DUAL ENERGY MASTERED!",
      copy: "You channeled battery energy across the ancient bridges and awakened the twin chambers.",
      parTime: 105
    },
    8: {
      name: "THE BROKEN KILN",
      headline: "THE BROKEN KILN IS RESTORED!",
      copy: "All three fractured kilns now burn as one beneath the vaulted workshop.",
      parTime: 115
    },
    9: {
      name: "INKFALL CITADEL",
      headline: "THE CITADEL HAS FALLEN!",
      copy: "Every citadel station was calibrated and every fragile core shielded from the inkfall.",
      parTime: 125
    },
    10: {
      name: "THE ETERNAL EMBER",
      headline: "THE ETERNAL EMBER IS YOURS!",
      copy: "The Eternal Ember Furnace burns steady and bright. Every trial of the studio is complete!",
      parTime: 145
    }
  };

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds || 0));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  /**
   * Compute deterministic 1-3 star rating and clear reason from tracked stats.
   * @param {object} stats
   */
  function computeStars(stats) {
    const meta = LEVEL_META[stats.levelId] || LEVEL_META[1];
    const parTime = meta.parTime;
    const time = Number(stats.time) || 0;
    const core = Math.max(0, Math.min(100, Number(stats.coreIntegrity) || 0));
    const battery = stats.hasBattery
      ? Math.max(0, Math.min(100, Number(stats.batteryPct) || 0))
      : 100;
    const allObjectives = stats.objectivesDone >= stats.objectivesTotal;

    if (allObjectives && time <= parTime && core >= 80 && battery >= 45) {
      return {
        stars: 3,
        reason: `3★ — Cleared within ${formatTime(parTime)} par with ${Math.round(core)}% core integrity!`
      };
    }

    if (allObjectives && (core >= 60 || time <= parTime * 1.45) && battery >= 25) {
      return {
        stars: 2,
        reason: `2★ — Solid run! Clear under ${formatTime(parTime)} with ≥80% core for 3★.`
      };
    }

    return {
      stars: 1,
      reason: "1★ — Level cleared! Preserve more core integrity & finish faster for 3★."
    };
  }

  function createVictoryController(callbacks) {
    const cb = callbacks || {};

    const modalEl = document.getElementById("levelVictoryModal");
    const fxCanvasEl = document.getElementById("victoryFxCanvas");
    const kickerEl = document.getElementById("victoryLevelKicker");
    const titleEl = document.getElementById("victoryLevelTitle");
    const copyEl = document.getElementById("victoryLevelCopy");
    const starsRowEl = document.getElementById("victoryStarsRow");
    const starReasonEl = document.getElementById("victoryStarReason");
    const statTimeEl = document.getElementById("victoryStatTime");
    const statObjEl = document.getElementById("victoryStatObjectives");
    const statCoreEl = document.getElementById("victoryStatCore");
    const statBatteryPillEl = document.getElementById("victoryBatteryStatPill");
    const statBatteryEl = document.getElementById("victoryStatBattery");
    const unlockBannerEl = document.getElementById("victoryUnlockBanner");
    const unlockTextEl = document.getElementById("victoryUnlockText");

    const btnReplay = document.getElementById("btnVictoryReplay");
    const btnContinue = document.getElementById("btnVictoryContinue");
    const btnMenu = document.getElementById("btnVictoryMenu");

    const finalModalEl = document.getElementById("finalVictoryModal");
    const finalFxCanvasEl = document.getElementById("finalFxCanvas");
    const finalCompletedEl = document.getElementById("finalCompletedCount");
    const finalStarsEl = document.getElementById("finalTotalStars");
    const btnFinalPlayAgain = document.getElementById("btnFinalPlayAgain");
    const btnFinalMenu = document.getElementById("btnFinalMenu");

    const achPopupEl = document.getElementById("achievementPopup");
    const achIconEl = document.getElementById("achievementPopupIcon");
    const achNameEl = document.getElementById("achievementPopupName");
    const achDescEl = document.getElementById("achievementPopupDesc");

    let activeLevelId = 1;
    let isOpen = false;
    let isFinalOpen = false;
    let actionLocked = false;
    let audioCtx = null;
    let fxRaf = 0;
    let fxLastTime = 0;
    let fxParticles = [];
    let fireworkCooldown = 0;
    let achQueue = [];
    let achTimer = 0;

    function isSfxAllowed() {
      if (app.Menu && typeof app.Menu.getState === "function") {
        const s = app.Menu.getState();
        return Boolean(s.soundEnabled && s.sfxEnabled);
      }
      return true;
    }

    function isVfxAllowed() {
      if (app.Menu && typeof app.Menu.getState === "function") {
        return app.Menu.getState().vfxEnabled !== false;
      }
      return true;
    }

    function playVictorySound(hasUnlock) {
      if (!isSfxAllowed()) {
        return;
      }
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
          return;
        }
        if (!audioCtx) {
          audioCtx = new AudioCtx();
        }
        if (audioCtx.state === "suspended") {
          audioCtx.resume();
        }
        const now = audioCtx.currentTime;
        const notes = hasUnlock
          ? [523.25, 659.25, 783.99, 1046.5, 1174.66]
          : [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          const start = now + i * 0.08;
          osc.type = i === notes.length - 1 ? "sine" : "triangle";
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.045, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.34);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(start);
          osc.stop(start + 0.36);
        });
      } catch (_) {
        // Ignore browser autoplay restrictions silently
      }
    }

    function spawnBurst(cx, cy, count) {
      const colors = ["#f29f38", "#ffe394", "#c49a52", "#6fcf7f", "#e87e32"];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
        const speed = 70 + Math.random() * 145;
        fxParticles.push({
          kind: "spark",
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 35,
          size: 2 + Math.random() * 2.5,
          color: colors[i % colors.length],
          alpha: 1,
          life: 0.9 + Math.random() * 0.5
        });
      }
    }

    function seedConfetti() {
      const colors = ["#f29f38", "#ffe394", "#c49a52", "#6fcf7f", "#e87e32"];
      fxParticles = [];
      for (let i = 0; i < 42; i++) {
        fxParticles.push({
          kind: "confetti",
          x: 60 + Math.random() * 880,
          y: -15 - Math.random() * 160,
          vx: (Math.random() - 0.5) * 65,
          vy: 70 + Math.random() * 105,
          w: 5 + Math.random() * 5,
          h: 3 + Math.random() * 3.5,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 6,
          color: colors[i % colors.length],
          alpha: 0.92
        });
      }
      spawnBurst(220, 180, 18);
      spawnBurst(780, 180, 18);
      fireworkCooldown = 1.4;
    }

    function stopFxLoop() {
      if (fxRaf) {
        cancelAnimationFrame(fxRaf);
        fxRaf = 0;
      }
      fxLastTime = 0;
      fxParticles = [];
      for (const canvas of [fxCanvasEl, finalFxCanvasEl]) {
        if (canvas) {
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
          }
        }
      }
    }

    function stepFxLoop(ts) {
      fxRaf = 0;
      if ((!isOpen && !isFinalOpen) || !isVfxAllowed()) {
        stopFxLoop();
        return;
      }
      if (!fxLastTime) {
        fxLastTime = ts;
      }
      const dt = Math.min((ts - fxLastTime) / 1000, 0.05);
      fxLastTime = ts;

      fireworkCooldown -= dt;
      if (fireworkCooldown <= 0) {
        spawnBurst(150 + Math.random() * 700, 100 + Math.random() * 160, 16);
        fireworkCooldown = 1.6 + Math.random() * 0.9;
      }

      const canvas = isFinalOpen ? finalFxCanvasEl : fxCanvasEl;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          for (let i = fxParticles.length - 1; i >= 0; i--) {
            const p = fxParticles[i];
            if (p.kind === "confetti") {
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              p.rot += p.vRot * dt;
              if (p.y > canvas.height + 16) {
                p.y = -12;
                p.x = 60 + Math.random() * (canvas.width - 120);
              }
              ctx.save();
              ctx.translate(p.x, p.y);
              ctx.rotate(p.rot);
              ctx.globalAlpha = p.alpha;
              ctx.fillStyle = p.color;
              ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
              ctx.restore();
            } else {
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              p.vy += 120 * dt;
              p.life -= dt;
              p.alpha = Math.max(0, p.life);
              if (p.life <= 0) {
                fxParticles.splice(i, 1);
                continue;
              }
              ctx.save();
              ctx.globalAlpha = p.alpha;
              ctx.fillStyle = p.color;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
        }
      }

      fxRaf = requestAnimationFrame(stepFxLoop);
    }

    function startFxLoop() {
      stopFxLoop();
      if (!isVfxAllowed()) {
        return;
      }
      seedConfetti();
      fxRaf = requestAnimationFrame(stepFxLoop);
    }

    function clearAchievementPopup() {
      if (achTimer) {
        clearTimeout(achTimer);
        achTimer = 0;
      }
      achQueue = [];
      if (achPopupEl) {
        achPopupEl.classList.remove("is-visible", "is-platinum");
        achPopupEl.setAttribute("aria-hidden", "true");
      }
    }

    function playAchievementChime(isPlatinum) {
      if (!isSfxAllowed()) {
        return;
      }
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
          return;
        }
        if (!audioCtx) {
          audioCtx = new AudioCtx();
        }
        if (audioCtx.state === "suspended") {
          audioCtx.resume();
        }
        const now = audioCtx.currentTime;
        const notes = isPlatinum
          ? [659.25, 783.99, 987.77, 1318.51]
          : [587.33, 739.99, 880.0];
        notes.forEach((freq, i) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          const start = now + i * 0.075;
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.04, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.3);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(start);
          osc.stop(start + 0.32);
        });
      } catch (_) {
        // Ignore browser autoplay restrictions silently
      }
    }

    function showNextAchievement() {
      if (!achPopupEl || achQueue.length === 0) {
        if (achPopupEl) {
          achPopupEl.classList.remove("is-visible", "is-platinum");
          achPopupEl.setAttribute("aria-hidden", "true");
        }
        achTimer = 0;
        return;
      }

      const next = achQueue.shift();
      if (achIconEl) {
        achIconEl.textContent = next.icon || "✦";
      }
      if (achNameEl) {
        achNameEl.textContent = next.name;
      }
      if (achDescEl) {
        achDescEl.textContent = next.desc || "";
      }
      achPopupEl.classList.toggle("is-platinum", Boolean(next.isPlatinum));
      achPopupEl.classList.add("is-visible");
      achPopupEl.setAttribute("aria-hidden", "false");
      playAchievementChime(Boolean(next.isPlatinum));

      achTimer = setTimeout(() => {
        achPopupEl.classList.remove("is-visible");
        if (achQueue.length > 0) {
          achTimer = setTimeout(showNextAchievement, 320);
        } else {
          achPopupEl.setAttribute("aria-hidden", "true");
          achTimer = 0;
        }
      }, 3800);
    }

    function queueAchievementPopups(trophies) {
      if (!Array.isArray(trophies) || trophies.length === 0) {
        return;
      }
      clearAchievementPopup();
      achQueue = trophies.slice();
      achTimer = setTimeout(showNextAchievement, 450);
    }

    function hideAll() {
      isOpen = false;
      isFinalOpen = false;
      actionLocked = false;
      clearAchievementPopup();
      if (modalEl) {
        modalEl.classList.remove("is-open");
        modalEl.setAttribute("aria-hidden", "true");
      }
      if (finalModalEl) {
        finalModalEl.classList.remove("is-open");
        finalModalEl.setAttribute("aria-hidden", "true");
      }
      stopFxLoop();
    }

    function showFinalCelebration() {
      isOpen = false;
      isFinalOpen = true;
      actionLocked = false;
      if (modalEl) {
        modalEl.classList.remove("is-open");
        modalEl.setAttribute("aria-hidden", "true");
      }
      if (typeof cb.getProgressSummary === "function") {
        const summary = cb.getProgressSummary();
        if (finalCompletedEl) {
          finalCompletedEl.textContent = `${summary.completedCount} / ${summary.totalLevels}`;
        }
        if (finalStarsEl) {
          finalStarsEl.textContent = `${summary.totalStars} / ${summary.maxStars} ★`;
        }
      }
      if (finalModalEl) {
        finalModalEl.classList.add("is-open");
        finalModalEl.setAttribute("aria-hidden", "false");
      }
      playVictorySound(true);
      startFxLoop();
    }

    /**
     * Show the victory overlay for the completed level and persist stars/unlocks.
     * @param {number} levelId
     * @param {object} rawStats
     * @param {object} player
     */
    function show(levelId, rawStats, player) {
      if (isOpen && activeLevelId === levelId) {
        return;
      }
      activeLevelId = levelId;
      isOpen = true;
      isFinalOpen = false;
      actionLocked = false;

      const meta = LEVEL_META[levelId] || LEVEL_META[1];
      const hasBattery =
        levelId >= 2 && player && Array.isArray(player.batteries);
      const batteryPct = hasBattery
        ? Math.round((player.batteries[0] + player.batteries[1]) / 2)
        : 100;

      const stats = {
        levelId,
        time: rawStats && typeof rawStats.time === "number" ? rawStats.time : 0,
        coreIntegrity:
          rawStats && typeof rawStats.coreIntegrity === "number"
            ? rawStats.coreIntegrity
            : 100,
        objectivesDone:
          rawStats && typeof rawStats.objectivesDone === "number"
            ? rawStats.objectivesDone
            : 1,
        objectivesTotal:
          rawStats && typeof rawStats.objectivesTotal === "number"
            ? rawStats.objectivesTotal
            : 1,
        hasBattery,
        batteryPct
      };

      const rating = computeStars(stats);
      let newlyUnlockedLevel = null;
      let newlyUnlockedTrophies = [];
      if (typeof cb.markLevelCompleted === "function") {
        const res = cb.markLevelCompleted(levelId, rating.stars);
        if (res && typeof res === "object" && "newlyUnlockedLevel" in res) {
          newlyUnlockedLevel = res.newlyUnlockedLevel;
          newlyUnlockedTrophies = Array.isArray(res.newlyUnlockedTrophies)
            ? res.newlyUnlockedTrophies
            : [];
        } else {
          newlyUnlockedLevel = res || null;
        }
      }

      const numStr = String(levelId).padStart(2, "0");
      if (kickerEl) {
        kickerEl.textContent = `LEVEL ${numStr} • ${meta.name}`;
      }
      if (titleEl) {
        titleEl.textContent = meta.headline;
      }
      if (copyEl) {
        copyEl.textContent = meta.copy;
      }
      if (starsRowEl) {
        starsRowEl.querySelectorAll(".victory-star").forEach((el) => {
          const idx = Number(el.dataset.star) || 0;
          el.classList.toggle("is-earned", idx <= rating.stars);
        });
      }
      if (starReasonEl) {
        starReasonEl.textContent = rating.reason;
      }
      if (statTimeEl) {
        statTimeEl.textContent = formatTime(stats.time);
      }
      if (statObjEl) {
        statObjEl.textContent = `${stats.objectivesDone} / ${stats.objectivesTotal}`;
      }
      if (statCoreEl) {
        statCoreEl.textContent = `${Math.round(stats.coreIntegrity)}%`;
      }
      if (statBatteryPillEl && statBatteryEl) {
        statBatteryPillEl.classList.toggle("is-hidden", !hasBattery);
        if (hasBattery) {
          statBatteryEl.textContent = `${batteryPct}%`;
        }
      }

      if (unlockBannerEl && unlockTextEl) {
        if (newlyUnlockedLevel) {
          const nextNum = String(newlyUnlockedLevel.id).padStart(2, "0");
          unlockTextEl.textContent = `UNLOCKED: LEVEL ${nextNum} — ${newlyUnlockedLevel.title.toUpperCase()}`;
          unlockBannerEl.classList.add("is-visible");
          unlockBannerEl.setAttribute("aria-hidden", "false");
        } else {
          unlockBannerEl.classList.remove("is-visible");
          unlockBannerEl.setAttribute("aria-hidden", "true");
        }
      }

      if (btnContinue) {
        btnContinue.textContent =
          levelId >= 10 ? "GAME COMPLETED" : "NEXT LEVEL";
      }

      if (finalModalEl) {
        finalModalEl.classList.remove("is-open");
        finalModalEl.setAttribute("aria-hidden", "true");
      }
      if (modalEl) {
        modalEl.classList.add("is-open");
        modalEl.setAttribute("aria-hidden", "false");
      }

      playVictorySound(Boolean(newlyUnlockedLevel));
      queueAchievementPopups(newlyUnlockedTrophies);
      startFxLoop();
    }

    function runDebounced(fn) {
      if (actionLocked) {
        return;
      }
      actionLocked = true;
      fn();
    }

    if (btnReplay) {
      btnReplay.addEventListener("click", () => {
        btnReplay.blur();
        runDebounced(() => {
          hideAll();
          if (typeof cb.onReplayLevel === "function") {
            cb.onReplayLevel();
          }
        });
      });
    }

    if (btnContinue) {
      btnContinue.addEventListener("click", () => {
        btnContinue.blur();
        runDebounced(() => {
          if (activeLevelId >= 10) {
            showFinalCelebration();
            return;
          }
          hideAll();
          if (typeof cb.onNextLevel === "function") {
            cb.onNextLevel();
          }
        });
      });
    }

    if (btnMenu) {
      btnMenu.addEventListener("click", () => {
        btnMenu.blur();
        runDebounced(() => {
          hideAll();
          if (typeof cb.onReturnMenu === "function") {
            cb.onReturnMenu();
          }
        });
      });
    }

    if (btnFinalPlayAgain) {
      btnFinalPlayAgain.addEventListener("click", () => {
        btnFinalPlayAgain.blur();
        runDebounced(() => {
          hideAll();
          if (typeof cb.onReplayGame === "function") {
            cb.onReplayGame();
          }
        });
      });
    }

    if (btnFinalMenu) {
      btnFinalMenu.addEventListener("click", () => {
        btnFinalMenu.blur();
        runDebounced(() => {
          hideAll();
          if (typeof cb.onReturnMenu === "function") {
            cb.onReturnMenu();
          }
        });
      });
    }

    return {
      show,
      hideAll,
      showFinalCelebration,
      computeStars,
      LEVEL_META
    };
  }

  app.Victory = {
    create: createVictoryController,
    computeStars,
    LEVEL_META
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
