/**
 * INK & EMBER — Scene Renderer
 *
 * Coordinates layered scene rendering in 1000x600 logical coordinates,
 * keeping background rendering cleanly separated from future gameplay layers.
 */
(function (app) {
  "use strict";

  /**
   * Render the complete studio scene.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   * @param {{ time?: number, cameraX?: number, vfxEnabled?: boolean }} options
   */
  function renderScene(ctx, width, height, options) {
    ctx.clearRect(0, 0, width, height);

    if (app.Environment && typeof app.Environment.render === "function") {
      app.Environment.render(ctx, width, height, options);
    }
  }

  app.Renderer = {
    renderScene
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
