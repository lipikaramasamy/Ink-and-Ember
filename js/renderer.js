/**
 * INK & EMBER — Scene Renderer
 *
 * Coordinates layered scene rendering in 1000x600 logical coordinates,
 * keeping background rendering cleanly separated from player rendering.
 */
(function (app) {
  "use strict";

  /**
   * Render the complete studio scene.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   * @param {{ time?: number, cameraX?: number, vfxEnabled?: boolean, player?: object, showPlayer?: boolean }} options
   */
  function renderScene(ctx, width, height, options) {
    const opts = options || {};
    const shakeX = opts.shakeX || 0;
    const shakeY = opts.shakeY || 0;

    ctx.clearRect(0, 0, width, height);
    ctx.save();
    if (shakeX !== 0 || shakeY !== 0) {
      ctx.translate(shakeX, shakeY);
    }

    if (app.Environment && typeof app.Environment.render === "function") {
      app.Environment.render(ctx, width, height, opts);
    }

    if (
      opts.showPlayer &&
      opts.level &&
      typeof opts.level.render === "function"
    ) {
      opts.level.render(ctx, opts.vfxEnabled !== false);
    }

    if (
      opts.showPlayer &&
      opts.player &&
      app.Player &&
      typeof app.Player.draw === "function"
    ) {
      app.Player.draw(ctx, opts.player, {
        vfxEnabled: opts.vfxEnabled !== false
      });
    }

    ctx.restore();
  }

  app.Renderer = {
    renderScene
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
