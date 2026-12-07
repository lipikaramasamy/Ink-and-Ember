/**
 * INK & EMBER — Application Entry Point
 *
 * Coordinates canvas initialization, responsive resizing,
 * environment rendering, and interactive main menu setup.
 */
(function (app) {
  "use strict";

  function init() {
    let surface = null;

    function render() {
      if (!surface) {
        return;
      }
      app.Renderer.renderScene(
        surface.ctx,
        surface.logicalWidth,
        surface.logicalHeight
      );
    }

    surface = app.CanvasManager.create("gameCanvas", render);
    if (surface) {
      render();
    }

    if (app.Menu && typeof app.Menu.create === "function") {
      app.Menu.create(() => {
        render();
      });
    }
  }

  window.addEventListener("DOMContentLoaded", init);
})((window.InkAndEmber = window.InkAndEmber || {}));
