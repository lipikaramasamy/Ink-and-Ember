/**
 * INK & EMBER — Application Entry Point
 *
 * Coordinates canvas initialization, responsive resizing,
 * delta-time animation loop, Level 1 & Level 2 switching, and menu setup.
 */
(function (app) {
  "use strict";

  function init() {
    let surface = null;
    let menuController = null;
    let victoryController = null;
    let level1 = null;
    let level2 = null;
    let level3 = null;
    let level4 = null;
    let level5 = null;
    let level6 = null;
    let level7 = null;
    let level8 = null;
    let level9 = null;
    let level10 = null;
    let activeLevelId = 1;
    let wasGameActive = false;

    const input =
      app.Input && typeof app.Input.create === "function"
        ? app.Input.create()
        : null;
    const defaultPlatforms =
      app.Platforms && app.Platforms.DEFAULT_PLATFORMS
        ? app.Platforms.DEFAULT_PLATFORMS
        : [];
    const player =
      app.Player && typeof app.Player.create === "function"
        ? app.Player.create(92, 532)
        : null;
    let lastTimestamp = 0;
    let elapsedTime = 0;
    let rafId = 0;

    function getActiveLevel() {
      if (activeLevelId === 10) {
        return level10;
      }
      if (activeLevelId === 9) {
        return level9;
      }
      if (activeLevelId === 8) {
        return level8;
      }
      if (activeLevelId === 7) {
        return level7;
      }
      if (activeLevelId === 6) {
        return level6;
      }
      if (activeLevelId === 5) {
        return level5;
      }
      if (activeLevelId === 4) {
        return level4;
      }
      if (activeLevelId === 3) {
        return level3;
      }
      return activeLevelId === 2 ? level2 : level1;
    }

    function selectActiveLevel(levelId) {
      activeLevelId = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].includes(levelId)
        ? levelId
        : 1;
      if (level1 && typeof level1.setActive === "function") {
        level1.setActive(activeLevelId === 1);
      }
      if (level2 && typeof level2.setActive === "function") {
        level2.setActive(activeLevelId === 2);
      }
      if (level3 && typeof level3.setActive === "function") {
        level3.setActive(activeLevelId === 3);
      }
      if (level4 && typeof level4.setActive === "function") {
        level4.setActive(activeLevelId === 4);
      }
      if (level5 && typeof level5.setActive === "function") {
        level5.setActive(activeLevelId === 5);
      }
      if (level6 && typeof level6.setActive === "function") {
        level6.setActive(activeLevelId === 6);
      }
      if (level7 && typeof level7.setActive === "function") {
        level7.setActive(activeLevelId === 7);
      }
      if (level8 && typeof level8.setActive === "function") {
        level8.setActive(activeLevelId === 8);
      }
      if (level9 && typeof level9.setActive === "function") {
        level9.setActive(activeLevelId === 9);
      }
      if (level10 && typeof level10.setActive === "function") {
        level10.setActive(activeLevelId === 10);
      }
    }

    function isVfxEnabled() {
      if (!menuController || typeof menuController.getState !== "function") {
        return true;
      }
      return menuController.getState().vfxEnabled !== false;
    }

    function isGameScreenActive() {
      if (
        !menuController ||
        typeof menuController.getActiveScreen !== "function"
      ) {
        return false;
      }
      return menuController.getActiveScreen() === "game";
    }

    function getActivePlatforms() {
      const activeLevel = getActiveLevel();
      if (
        isGameScreenActive() &&
        activeLevel &&
        Array.isArray(activeLevel.platforms)
      ) {
        return activeLevel.platforms;
      }
      return defaultPlatforms;
    }

    function shouldAnimate() {
      return !document.hidden && isGameScreenActive();
    }

    function renderFrame() {
      if (!surface) {
        return;
      }
      const gameActive = isGameScreenActive();
      const activeLevel = getActiveLevel();
      const shake =
        gameActive &&
        activeLevel &&
        typeof activeLevel.getCameraShake === "function"
          ? activeLevel.getCameraShake()
          : { x: 0, y: 0 };

      app.Renderer.renderScene(
        surface.ctx,
        surface.logicalWidth,
        surface.logicalHeight,
        {
          time: elapsedTime,
          cameraX: 0,
          shakeX: shake.x,
          shakeY: shake.y,
          vfxEnabled: isVfxEnabled(),
          platforms: getActivePlatforms(),
          level: activeLevel,
          player,
          showPlayer: gameActive
        }
      );
    }

    function stopAnimationLoop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTimestamp = 0;
    }

    function tick(timestamp) {
      rafId = 0;

      if (!shouldAnimate()) {
        lastTimestamp = 0;
        return;
      }

      if (!lastTimestamp) {
        lastTimestamp = timestamp;
      }
      const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
      lastTimestamp = timestamp;

      const activeLevel = getActiveLevel();
      const isFailed =
        activeLevel &&
        typeof activeLevel.isFailed === "function" &&
        activeLevel.isFailed();
      const modalBlocking =
        activeLevel &&
        (activeLevel.isPanelOpen() || activeLevel.isCompleted() || isFailed);

      if (isFailed) {
        if (
          player &&
          app.Player &&
          typeof app.Player.updateDefeat === "function"
        ) {
          app.Player.updateDefeat(player, dt);
        }
        if (input) {
          input.consumeJumpPressed();
          input.consumeDashPressed();
        }
      } else {
        if (
          activeLevel &&
          typeof activeLevel.updatePlatforms === "function"
        ) {
          activeLevel.updatePlatforms(dt, player);
        }

        if (player && app.Player && typeof app.Player.update === "function") {
          let controls = {
            axis: 0,
            jumpPressed: false,
            dashPressed: false,
            allowDash: activeLevelId >= 2
          };
          if (isGameScreenActive() && !modalBlocking && input) {
            controls = {
              axis: input.getHorizontalAxis(),
              jumpPressed: input.consumeJumpPressed(),
              jumpHeld: input.isJumpHeld(),
              dashPressed: input.consumeDashPressed(),
              allowDash: activeLevelId >= 2
            };
          } else if (input) {
            input.consumeJumpPressed();
            input.consumeDashPressed();
          }
          app.Player.update(player, dt, controls, getActivePlatforms());
        }

        if (activeLevel && typeof activeLevel.update === "function") {
          activeLevel.update(dt, player);
        }
      }

      if (isVfxEnabled()) {
        elapsedTime += dt;
        if (
          surface &&
          app.Environment &&
          typeof app.Environment.updateParticles === "function"
        ) {
          app.Environment.updateParticles(
            dt,
            surface.logicalWidth,
            surface.logicalHeight
          );
        }
      }

      renderFrame();
      rafId = requestAnimationFrame(tick);
    }

    function syncAnimationState() {
      const gameActive = isGameScreenActive();
      const activeLevel = getActiveLevel();
      if (gameActive && !wasGameActive) {
        selectActiveLevel(activeLevelId);
        if (activeLevel) {
          activeLevel.reset(player);
        }
        if (app.Pyrometer && app.Pyrometer.updateSelectedColorHud) {
          app.Pyrometer.updateSelectedColorHud(null);
        }
        if (input) {
          input.reset();
        }
        if (
          document.activeElement &&
          typeof document.activeElement.blur === "function"
        ) {
          document.activeElement.blur();
        }
      } else if (!gameActive && input) {
        input.reset();
        if (victoryController) {
          victoryController.hideAll();
        }
      }
      wasGameActive = gameActive;

      renderFrame();
      if (shouldAnimate()) {
        if (!rafId) {
          lastTimestamp = 0;
          rafId = requestAnimationFrame(tick);
        }
      } else {
        stopAnimationLoop();
      }
    }

    surface = app.CanvasManager.create("gameCanvas", renderFrame);

    const sharedCallbacks = {
      onCompleteLevel: (levelId, levelStats) => {
        const activeLevel = getActiveLevel();
        const stats =
          levelStats ||
          (activeLevel && typeof activeLevel.getVictoryStats === "function"
            ? activeLevel.getVictoryStats()
            : { levelId });
        if (victoryController) {
          victoryController.show(levelId, stats, player);
        } else if (menuController && menuController.markLevelCompleted) {
          menuController.markLevelCompleted(levelId);
        }
      },
      onRequestRestart: () => {
        if (victoryController) {
          victoryController.hideAll();
        }
        const activeLevel = getActiveLevel();
        if (activeLevel) {
          activeLevel.reset(player);
        }
        if (app.Pyrometer && app.Pyrometer.updateSelectedColorHud) {
          app.Pyrometer.updateSelectedColorHud(null);
        }
        if (input) {
          input.reset();
        }
        renderFrame();
      },
      onContinueAfterVictory: () => {
        if (activeLevelId === 1) {
          selectActiveLevel(2);
          if (level2) {
            level2.reset(player);
          }
          if (input) {
            input.reset();
          }
          renderFrame();
        } else if (activeLevelId === 2) {
          selectActiveLevel(3);
          if (level3) {
            level3.reset(player);
          }
          if (input) {
            input.reset();
          }
          renderFrame();
        } else if (activeLevelId === 3) {
          selectActiveLevel(4);
          if (level4) {
            level4.reset(player);
          }
          if (input) {
            input.reset();
          }
          renderFrame();
        } else if (activeLevelId === 4) {
          selectActiveLevel(5);
          if (level5) {
            level5.reset(player);
          }
          if (input) {
            input.reset();
          }
          renderFrame();
        } else if (activeLevelId === 5) {
          selectActiveLevel(6);
          if (level6) {
            level6.reset(player);
          }
          if (input) {
            input.reset();
          }
          renderFrame();
        } else if (activeLevelId === 6) {
          selectActiveLevel(7);
          if (level7) {
            level7.reset(player);
          }
          if (input) {
            input.reset();
          }
          renderFrame();
        } else if (activeLevelId === 7) {
          selectActiveLevel(8);
          if (level8) {
            level8.reset(player);
          }
          if (input) {
            input.reset();
          }
          renderFrame();
        } else if (activeLevelId === 8) {
          selectActiveLevel(9);
          if (level9) {
            level9.reset(player);
          }
          if (input) {
            input.reset();
          }
          renderFrame();
        } else if (activeLevelId === 9) {
          selectActiveLevel(10);
          if (level10) {
            level10.reset(player);
          }
          if (input) {
            input.reset();
          }
          renderFrame();
        } else if (menuController && menuController.navigateTo) {
          menuController.navigateTo("levels");
        }
      },
      onOpenLevelSelect: () => {
        if (menuController && menuController.navigateTo) {
          menuController.navigateTo("levels");
        }
      },
      onReturnMenu: () => {
        if (menuController && menuController.navigateTo) {
          menuController.navigateTo("menu");
        }
      }
    };

    if (app.Level1 && typeof app.Level1.create === "function") {
      level1 = app.Level1.create(sharedCallbacks);
    }
    if (app.Level2 && typeof app.Level2.create === "function") {
      level2 = app.Level2.create(sharedCallbacks);
    }
    if (app.Level3 && typeof app.Level3.create === "function") {
      level3 = app.Level3.create(sharedCallbacks);
    }
    if (app.Level4 && typeof app.Level4.create === "function") {
      level4 = app.Level4.create(sharedCallbacks);
    }
    if (app.Level5 && typeof app.Level5.create === "function") {
      level5 = app.Level5.create(sharedCallbacks);
    }
    if (app.Level6 && typeof app.Level6.create === "function") {
      level6 = app.Level6.create(sharedCallbacks);
    }
    if (app.Level7 && typeof app.Level7.create === "function") {
      level7 = app.Level7.create(sharedCallbacks);
    }
    if (app.Level8 && typeof app.Level8.create === "function") {
      level8 = app.Level8.create(sharedCallbacks);
    }
    if (app.Level9 && typeof app.Level9.create === "function") {
      level9 = app.Level9.create(sharedCallbacks);
    }
    if (app.Level10 && typeof app.Level10.create === "function") {
      level10 = app.Level10.create(sharedCallbacks);
    }
    selectActiveLevel(1);

    if (app.Menu && typeof app.Menu.create === "function") {
      menuController = app.Menu.create({
        onVisualSettingChange: syncAnimationState,
        onScreenChange: syncAnimationState,
        onSelectLevel: (levelId) => {
          selectActiveLevel(levelId);
        }
      });
    }

    if (app.Victory && typeof app.Victory.create === "function") {
      victoryController = app.Victory.create({
        markLevelCompleted: (levelId, stars) =>
          menuController && menuController.markLevelCompleted
            ? menuController.markLevelCompleted(levelId, stars)
            : null,
        getProgressSummary: () =>
          menuController && menuController.getProgressSummary
            ? menuController.getProgressSummary()
            : { completedCount: 10, totalLevels: 10, totalStars: 30, maxStars: 30 },
        onReplayLevel: sharedCallbacks.onRequestRestart,
        onNextLevel: sharedCallbacks.onContinueAfterVictory,
        onReplayGame: () => {
          selectActiveLevel(1);
          if (level1) {
            level1.reset(player);
          }
          if (app.Pyrometer && app.Pyrometer.updateSelectedColorHud) {
            app.Pyrometer.updateSelectedColorHud(null);
          }
          if (input) {
            input.reset();
          }
          renderFrame();
        },
        onReturnMenu: sharedCallbacks.onReturnMenu
      });
    }

    document.addEventListener("visibilitychange", syncAnimationState);

    if (surface) {
      syncAnimationState();
    }
  }

  window.addEventListener("DOMContentLoaded", init);
})((window.InkAndEmber = window.InkAndEmber || {}));
