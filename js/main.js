/**
 * INK & EMBER — Application Entry Point
 *
 * Coordinates canvas initialization, responsive resizing,
 * delta-time animation loop, player character rendering, and menu setup.
 */
(function (app) {
  "use strict";

  function init() {
    let surface = null;
    let menuController = null;
    const input =
      app.Input && typeof app.Input.create === "function"
        ? app.Input.create()
        : null;
    const activePlatforms =
      app.Platforms && app.Platforms.DEFAULT_PLATFORMS
        ? app.Platforms.DEFAULT_PLATFORMS
        : [];
    let player =
      app.Player && typeof app.Player.create === "function"
        ? app.Player.create(145, 532)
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

    function shouldAnimate() {
      return !document.hidden && isGameScreenActive();
    }

    function renderFrame() {
      if (!surface) {
        return;
      }
      app.Renderer.renderScene(
        surface.ctx,
        surface.logicalWidth,
        surface.logicalHeight,
        {
          time: elapsedTime,
          cameraX: 0,
          vfxEnabled: isVfxEnabled(),
          platforms: activePlatforms,
          player,
          showPlayer: isGameScreenActive()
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

      if (player && app.Player && typeof app.Player.update === "function") {
        const controls =
          isGameScreenActive() && input
            ? {
                axis: input.getHorizontalAxis(),
                jumpPressed: input.consumeJumpPressed()
              }
            : { axis: 0, jumpPressed: false };
        app.Player.update(player, dt, controls, activePlatforms);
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
      if (isGameScreenActive()) {
        if (
          document.activeElement &&
          typeof document.activeElement.blur === "function"
        ) {
          document.activeElement.blur();
        }
      } else if (input) {
        input.reset();
      }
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
