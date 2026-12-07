/**
 * INK & EMBER — Entry Point & Initial Canvas Verification
 *
 * Initializes the 1000x600 HTML5 Canvas and renders a clean
 * ancient-parchment studio backdrop to verify setup.
 */

const CANVAS_WIDTH = 1000;
const CANVAS_HEIGHT = 600;

/**
 * Draw subtle parchment background, draftsmanship grid, and studio frame.
 * @param {CanvasRenderingContext2D} ctx
 */
function renderParchmentBackdrop(ctx) {
  const bgGradient = ctx.createRadialGradient(
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2,
    80,
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2,
    620
  );
  bgGradient.addColorStop(0, "#f7eedb");
  bgGradient.addColorStop(0.7, "#ebd9b9");
  bgGradient.addColorStop(1, "#d4bc94");

  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Subtle studio draftsmanship grid
  ctx.save();
  ctx.strokeStyle = "rgba(92, 77, 60, 0.10)";
  ctx.lineWidth = 1;
  const gridSize = 40;

  for (let x = gridSize; x < CANVAS_WIDTH; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CANVAS_HEIGHT);
    ctx.stroke();
  }

  for (let y = gridSize; y < CANVAS_HEIGHT; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_WIDTH, y);
    ctx.stroke();
  }
  ctx.restore();

  // Inner ink border frame
  ctx.save();
  ctx.strokeStyle = "#2c221b";
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, CANVAS_WIDTH - 40, CANVAS_HEIGHT - 40);

  ctx.strokeStyle = "rgba(44, 34, 27, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(28, 28, CANVAS_WIDTH - 56, CANVAS_HEIGHT - 56);
  ctx.restore();
}

/**
 * Draw the initial title emblem and glowing ember accent on the parchment.
 * @param {CanvasRenderingContext2D} ctx
 */
function renderInitialTitle(ctx) {
  const centerX = CANVAS_WIDTH / 2;
  const centerY = CANVAS_HEIGHT / 2;

  // Soft glowing ember halo behind the emblem
  ctx.save();
  const emberGlow = ctx.createRadialGradient(
    centerX,
    centerY - 12,
    10,
    centerX,
    centerY - 12,
    170
  );
  emberGlow.addColorStop(0, "rgba(232, 114, 38, 0.28)");
  emberGlow.addColorStop(0.55, "rgba(217, 107, 39, 0.10)");
  emberGlow.addColorStop(1, "rgba(217, 107, 39, 0)");
  ctx.fillStyle = emberGlow;
  ctx.beginPath();
  ctx.arc(centerX, centerY - 12, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Main title
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#1e1915";
  ctx.font = 'bold 54px Georgia, "Times New Roman", serif';
  ctx.fillText("INK & EMBER", centerX, centerY - 18);

  // Decorative ink divider stroke
  ctx.strokeStyle = "#d96b27";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(centerX - 140, centerY + 22);
  ctx.lineTo(centerX + 140, centerY + 22);
  ctx.stroke();

  // Verification subtitle
  ctx.fillStyle = "#5c4d3c";
  ctx.font = '18px Georgia, "Times New Roman", serif';
  ctx.fillText(
    "Studio Parchment Canvas Initialized (1000 × 600)",
    centerX,
    centerY + 56
  );
  ctx.restore();
}

/**
 * Initialize the canvas and run the initial render check.
 */
function init() {
  const canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    console.error("Canvas element #gameCanvas not found.");
    return;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    console.error("2D rendering context unavailable.");
    return;
  }

  renderParchmentBackdrop(ctx);
  renderInitialTitle(ctx);
}

window.addEventListener("DOMContentLoaded", init);
