/**
 * INK & EMBER — Application Entry Point
 *
 * Coordinates canvas initialization, responsive resizing,
 * delta-time animation loop, Level 1 gameplay, and menu setup.
 */
(function (app) {
  "use strict";

  function init() {
    let surface = null;
    let menuController = null;
    let level1 = null;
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
      if (isGameScreenActive() && level1 && Array.isArray(level1.platforms)) {
        return level1.platforms;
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
      app.Renderer.renderScene(
        surface.ctx,
        surface.logicalWidth,
        surface.logicalHeight,
        {
          time: elapsedTime,
          cameraX: 0,
          vfxEnabled: isVfxEnabled(),
          platforms: getActivePlatforms(),
          level: level1,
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

      const modalBlocking =
        level1 && (level1.isPanelOpen() || level1.isCompleted());

      if (player && app.Player && typeof app.Player.update === "function") {
        let controls = { axis: 0, jumpPressed: false };
        if (isGameScreenActive() && !modalBlocking && input) {
          controls = {
            axis: input.getHorizontalAxis(),
            jumpPressed: input.consumeJumpPressed()
          };
        } else if (input) {
          input.consumeJumpPressed();
        }
        app.Player.update(player, dt, controls, getActivePlatforms());
      }

      if (level1 && typeof level1.update === "function") {
        level1.update(dt, player);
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
      if (gameActive && !wasGameActive) {
        if (level1) {
          level1.reset(player);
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

    if (app.Level1 && typeof app.Level1.create === "function") {
      level1 = app.Level1.create({
        onCompleteLevel: (levelId) => {
          if (menuController && menuController.markLevelCompleted) {
            menuController.markLevelCompleted(levelId);
          }
        },
        onRequestRestart: () => {
          if (level1) {
            level1.reset(player);
          }
          if (input) {
            input.reset();
          }
          renderFrame();
        },
        onContinueAfterVictory: () => {
          if (menuController && menuController.navigateTo) {
            menuController.navigateTo("levels");
          }
        },
        onReturnMenu: () => {
          if (menuController && menuController.navigateTo) {
            menuController.navigateTo("menu");
          }
        }
      });
    }

    if (app.Menu && typeof app.Menu.create === "function") {
      menuController = app.Menu.create({
        onVisualSettingChange: syncAnimationState,
        onScreenChange: syncAnimationState
      });
    }

    document.addEventListener("visibilitychange", syncAnimationState);

    if (surface) {
      syncAnimationState();
    }
  }

  window.addEventListener("DOMContentLoaded", init);
})((window.InkAndEmber = window.InkAndEmber || {}));
