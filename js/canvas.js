/**
 * INK & EMBER — Responsive High-DPI Canvas Manager
 *
 * Maintains a fixed 1000x600 logical coordinate space while scaling
 * cleanly to fit any browser window and devicePixelRatio.
 */
(function (app) {
  "use strict";

  const LOGICAL_WIDTH = 1000;
  const LOGICAL_HEIGHT = 600;

  /**
   * Create and manage a responsive, high-DPI 2D canvas surface.
   * @param {string} canvasId
   * @param {() => void} onResize
   */
  function createCanvasManager(canvasId, onResize) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) {
      console.error(`Canvas element #${canvasId} not found.`);
      return null;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      console.error("2D rendering context unavailable.");
      return null;
    }

    let resizeRafId = 0;

    function getAvailableBounds() {
      const header = document.querySelector(".studio-header");
      const headerHeight = header ? header.getBoundingClientRect().height : 0;
      const horizontalPadding = 72;
      const verticalPadding = 88 + headerHeight;

      return {
        width: Math.max(280, window.innerWidth - horizontalPadding),
        height: Math.max(168, window.innerHeight - verticalPadding)
      };
    }

    function resize() {
      const bounds = getAvailableBounds();
      const scale = Math.min(
        bounds.width / LOGICAL_WIDTH,
        bounds.height / LOGICAL_HEIGHT
      );

      const displayWidth = Math.max(1, Math.floor(LOGICAL_WIDTH * scale));
      const displayHeight = Math.max(1, Math.floor(LOGICAL_HEIGHT * scale));
      const dpr = Math.min(window.devicePixelRatio || 1, 3);

      canvas.style.width = `${displayWidth}px`;
      canvas.style.height = `${displayHeight}px`;

      const targetWidth = Math.round(displayWidth * dpr);
      const targetHeight = Math.round(displayHeight * dpr);

      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }

      ctx.setTransform(
        canvas.width / LOGICAL_WIDTH,
        0,
        0,
        canvas.height / LOGICAL_HEIGHT,
        0,
        0
      );

      if (typeof onResize === "function") {
        onResize();
      }
    }

    function handleWindowResize() {
      if (resizeRafId) {
        cancelAnimationFrame(resizeRafId);
      }
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        resize();
      });
    }

    window.addEventListener("resize", handleWindowResize);
    resize();

    return {
      canvas,
      ctx,
      logicalWidth: LOGICAL_WIDTH,
      logicalHeight: LOGICAL_HEIGHT,
      resize
    };
  }

  app.CanvasManager = {
    LOGICAL_WIDTH,
    LOGICAL_HEIGHT,
    create: createCanvasManager
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
