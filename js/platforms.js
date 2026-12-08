/**
 * INK & EMBER — Reusable Platform Layout & AABB Collision System
 *
 * Defines solid platform definitions and axis-separated bounding-box
 * collision resolution so visual platforms and physics always match.
 */
(function (app) {
  "use strict";

  const DEFAULT_PLATFORMS = [
    // Main stone studio floor
    { x: 20, y: 532, w: 960, h: 48, material: "stone" },
    // Left wing platforms
    { x: 90, y: 452, w: 150, h: 20, material: "wood" },
    { x: 118, y: 368, w: 112, h: 18, material: "stone" },
    // Center stepping platform
    { x: 425, y: 462, w: 150, h: 18, material: "stone" },
    // Right wing platforms
    { x: 760, y: 446, w: 150, h: 20, material: "wood" },
    { x: 770, y: 360, w: 112, h: 18, material: "stone" }
  ];

  /**
   * Compute the player's axis-aligned bounding box from feet-center (x, y).
   */
  function getPlayerBounds(player) {
    const halfW = (player.width || 22) * 0.5;
    const height = player.height || 54;
    return {
      left: player.x - halfW,
      right: player.x + halfW,
      top: player.y - height,
      bottom: player.y,
      halfW,
      height
    };
  }

  /**
   * Resolve horizontal overlaps against solid platforms after X movement.
   * Uses prevX to resolve cleanly during high-speed dashes and moving-platform carry.
   * @param {object} player
   * @param {number} prevX Player X before horizontal integration
   * @param {number} prevY Player Y before vertical integration
   * @param {Array<object>} platforms
   */
  function resolveHorizontal(player, prevX, prevY, platforms) {
    if (!Array.isArray(platforms) || platforms.length === 0) {
      return;
    }

    const halfW = (player.width || 22) * 0.5;
    const height = player.height || 54;
    const prevTop = prevY - height;
    const prevBottom = prevY;
    const prevLeft = prevX - halfW;
    const prevRight = prevX + halfW;

    for (const plat of platforms) {
      // Only block horizontally if vertically overlapping before Y step
      if (prevTop >= plat.y + plat.h - 2 || prevBottom <= plat.y + 2) {
        continue;
      }

      const left = player.x - halfW;
      const right = player.x + halfW;

      if (right > plat.x && left < plat.x + plat.w) {
        if (prevRight <= plat.x + 6) {
          player.x = plat.x - halfW;
          if (player.vx > 0) {
            player.vx = 0;
          }
        } else if (prevLeft >= plat.x + plat.w - 6) {
          player.x = plat.x + plat.w + halfW;
          if (player.vx < 0) {
            player.vx = 0;
          }
        } else {
          // Fallback: push out toward nearest edge (e.g. moving platform push)
          const pushLeft = right - plat.x;
          const pushRight = plat.x + plat.w - left;
          if (pushLeft <= pushRight) {
            player.x = plat.x - halfW;
            if (player.vx > 0) {
              player.vx = 0;
            }
          } else {
            player.x = plat.x + plat.w + halfW;
            if (player.vx < 0) {
              player.vx = 0;
            }
          }
        }

        if (player.dashTimer > 0) {
          player.dashTimer = 0;
        }
      }
    }
  }

  /**
   * Resolve vertical overlaps (landing on top & hitting undersides) after Y movement.
   * @param {object} player
   * @param {number} prevY Player Y before vertical integration
   * @param {Array<object>} platforms
   */
  function resolveVertical(player, prevY, platforms) {
    player.grounded = false;
    player.groundPlatform = null;

    if (!Array.isArray(platforms) || platforms.length === 0) {
      return;
    }

    const box = getPlayerBounds(player);
    const prevTop = prevY - box.height;
    const prevBottom = prevY;

    for (const plat of platforms) {
      // Must overlap horizontally to land on or bump a platform
      if (box.right <= plat.x + 1 || box.left >= plat.x + plat.w - 1) {
        continue;
      }

      const stepTolerance = 6 + Math.abs(plat.dy || 0);

      // Landing on platform top
      if (
        player.vy >= 0 &&
        prevBottom <= plat.y + stepTolerance &&
        box.bottom >= plat.y - Math.max(0, -(plat.dy || 0))
      ) {
        player.y = plat.y;
        player.vy = 0;
        player.grounded = true;
        player.groundPlatform = plat;
        box.bottom = player.y;
        box.top = player.y - box.height;
        continue;
      }

      // Bumping platform underside
      if (
        player.vy < 0 &&
        prevTop >= plat.y + plat.h - 6 &&
        box.top <= plat.y + plat.h
      ) {
        player.y = plat.y + plat.h + box.height;
        player.vy = 0;
        box.bottom = player.y;
        box.top = player.y - box.height;
      }
    }
  }

  app.Platforms = {
    DEFAULT_PLATFORMS,
    getPlayerBounds,
    resolveHorizontal,
    resolveVertical
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
