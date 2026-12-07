/**
 * INK & EMBER — Application Entry Point
 *
 * Coordinates canvas initialization, responsive resizing,
 * animated environment loop, and interactive main menu setup.
 */
(function (app) {
  "use strict";

  function init() {
    let surface = null;
    let menuController = null;
    let lastTimestamp = 0;
    let elapsedTime = 0;

    function isVfxEnabled() {
      if (!menuController || typeof menuController.getState !== "function") {
        return true;
      }
      return menuController.getState().vfxEnabled !== false;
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
          vfxEnabled: isVfxEnabled()
        }
      );
    }

    function tick(timestamp) {
      if (!lastTimestamp) {
        lastTimestamp = timestamp;
      }
      const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
      lastTimestamp = timestamp;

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
      requestAnimationFrame(tick);
    }

    surface = app.CanvasManager.create("gameCanvas", renderFrame);

    if (app.Menu && typeof app.Menu.create === "function") {
      menuController = app.Menu.create(renderFrame);
    }

    if (surface) {
      renderFrame();
      requestAnimationFrame(tick);
    }
  }

  window.addEventListener("DOMContentLoaded", init);
})((window.InkAndEmber = window.InkAndEmber || {}));
