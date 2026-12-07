/**
 * INK & EMBER — Scene Renderer
 *
 * Coordinates layered scene rendering in 1000x600 logical coordinates,
 * keeping the central playable area clean for future gameplay.
 */
(function (app) {
  "use strict";

  /**
   * Render the complete studio scene.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  function renderScene(ctx, width, height) {
    ctx.clearRect(0, 0, width, height);

    if (app.Environment && typeof app.Environment.render === "function") {
      app.Environment.render(ctx, width, height);
    }
  }

  app.Renderer = {
    renderScene
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
