/**
 * INK & EMBER — Animated Ink & Ember Player Character
 *
 * Provides reusable character creation, delta-time pose interpolation
 * (idle, walk, jump, fall), and crisp Canvas 2D rendering.
 */
(function (app) {
  "use strict";

  const VALID_STATES = ["idle", "walk", "jump", "fall", "defeat"];
  const MOVEMENT = {
    maxSpeed: 245,
    acceleration: 1750,
    turnAcceleration: 2900,
    deceleration: 2100,
    airDeceleration: 1150,
    minX: 44,
    maxX: 956
  };
  const PHYSICS = {
    gravity: 1680,
    jumpCutGravityMultiplier: 1.85,
    maxFallSpeed: 760,
    jumpVelocity: -580,
    coyoteTime: 0.11,
    jumpBufferTime: 0.12,
    groundY: 532,
    minY: 84
  };
  const DASH = {
    speed: 540,
    duration: 0.16,
    cooldown: 0.22,
    cost: 50,
    rechargeRate: 18
  };

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function moveToward(current, target, maxDelta) {
    if (Math.abs(target - current) <= maxDelta) {
      return target;
    }
    return current + Math.sign(target - current) * maxDelta;
  }

  /**
   * Create a player character visual & animation state object.
   * @param {number} x Ground-contact X coordinate
   * @param {number} y Ground-contact Y coordinate
   */
  function createPlayer(x, y) {
    return {
      x: x || 145,
      y: y || PHYSICS.groundY,
      width: 22,
      height: 54,
      vx: 0,
      vy: 0,
      grounded: true,
      groundPlatform: null,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      facing: 1,
      state: "idle",
      animTime: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashUsedCount: 0,
      batteries: [100, 100],
      dashTrail: [],
      dashEmbers: [],
      defeatEmbers: [],
      pose: {
        bodyY: 0,
        lean: 0,
        squashX: 1,
        squashY: 1,
        leftLeg: 0,
        rightLeg: 0,
        leftArm: 0.12,
        rightArm: -0.12,
        cloakAngle: 0
      }
    };
  }

  /**
   * Switch animation state cleanly (poses blend smoothly via update).
   * @param {object} player
   * @param {"idle"|"walk"|"jump"|"fall"} nextState
   */
  function setState(player, nextState) {
    if (!player || !VALID_STATES.includes(nextState)) {
      return;
    }
    player.state = nextState;
  }

  /**
   * Compute target joint angles and body offsets for a given animation state.
   */
  function getTargetPose(state, t) {
    switch (state) {
      case "walk": {
        const stride = Math.sin(t * 8.5);
        const bounce = Math.abs(Math.cos(t * 8.5)) * -3.5;
        return {
          bodyY: bounce,
          lean: 0.14,
          squashX: 1,
          squashY: 1,
          leftLeg: stride * 0.58,
          rightLeg: -stride * 0.58,
          leftArm: -stride * 0.52,
          rightArm: stride * 0.52,
          cloakAngle: -0.22 + Math.sin(t * 8.5) * 0.08
        };
      }
      case "jump":
        return {
          bodyY: -4,
          lean: 0.08,
          squashX: 0.94,
          squashY: 1.08,
          leftLeg: -0.35,
          rightLeg: 0.48,
          leftArm: -0.95,
          rightArm: -0.65,
          cloakAngle: -0.45
        };
      case "fall":
        return {
          bodyY: 2,
          lean: -0.05,
          squashX: 0.96,
          squashY: 1.05,
          leftLeg: 0.25,
          rightLeg: -0.22,
          leftArm: -1.35,
          rightArm: -1.15,
          cloakAngle: 0.42
        };
      case "defeat":
        return {
          bodyY: 7,
          lean: 0.32,
          squashX: 1.04,
          squashY: 0.92,
          leftLeg: 0.12,
          rightLeg: -0.1,
          leftArm: 0.48,
          rightArm: 0.36,
          cloakAngle: 0.52
        };
      case "idle":
      default: {
        const breath = Math.sin(t * 2.6);
        const sway = Math.sin(t * 1.5);
        return {
          bodyY: breath * 1.6,
          lean: sway * 0.025,
          squashX: 1 - breath * 0.015,
          squashY: 1 + breath * 0.02,
          leftLeg: 0.04,
          rightLeg: -0.04,
          leftArm: 0.14 + sway * 0.05,
          rightArm: -0.14 - sway * 0.05,
          cloakAngle: -0.06 + sway * 0.06
        };
      }
    }
  }

  /**
   * Advance horizontal movement, jumping/gravity physics, platform collisions,
   * boundary clamping, and animation blending.
   * @param {object} player
   * @param {number} dt Seconds since last frame
   * @param {number|{ axis?: number, jumpPressed?: boolean }} [controls]
   * @param {Array<object>} [platforms]
   */
  function updatePlayer(player, dt, controls, platforms) {
    if (!player) {
      return;
    }
    const step = Math.min(dt, 0.05);
    const wasGrounded = player.grounded;

    // Carry player naturally with moving platform when standing on it
    if (player.grounded && player.groundPlatform) {
      player.x += player.groundPlatform.dx || 0;
      player.y += player.groundPlatform.dy || 0;
      if (player.x < MOVEMENT.minX) {
        player.x = MOVEMENT.minX;
      } else if (player.x > MOVEMENT.maxX) {
        player.x = MOVEMENT.maxX;
      }
    }

    const prevX = player.x;
    const prevY = player.y;
    const axis =
      typeof controls === "number"
        ? controls
        : controls && typeof controls.axis === "number"
          ? controls.axis
          : 0;
    const jumpPressed = Boolean(
      controls && typeof controls === "object" && controls.jumpPressed
    );
    const jumpHeld =
      controls && typeof controls === "object" && "jumpHeld" in controls
        ? Boolean(controls.jumpHeld)
        : true;
    const dashPressed = Boolean(
      controls && typeof controls === "object" && controls.dashPressed
    );
    const allowDash = Boolean(
      controls && typeof controls === "object" && controls.allowDash
    );
    const dashDuration =
      controls && typeof controls === "object" && typeof controls.dashDuration === "number" && controls.dashDuration > 0
        ? controls.dashDuration
        : DASH.duration;
    const dashCooldown =
      controls && typeof controls === "object" && typeof controls.dashCooldown === "number" && controls.dashCooldown >= 0
        ? controls.dashCooldown
        : DASH.cooldown;
    const activePlatforms = Array.isArray(platforms)
      ? platforms
      : app.Platforms
        ? app.Platforms.DEFAULT_PLATFORMS
        : [];

    if (typeof player.dashCooldown !== "number") {
      player.dashCooldown = 0;
    }
    if (!Array.isArray(player.dashEmbers)) {
      player.dashEmbers = [];
    }

    if (player.dashTimer <= 0 && player.dashCooldown > 0) {
      player.dashCooldown = Math.max(0, player.dashCooldown - step);
    }

    // Trigger dash if allowed, off cooldown, and at least one battery has >= DASH.cost
    if (allowDash && dashPressed && player.dashTimer <= 0 && player.dashCooldown <= 0) {
      let batteryIdx = -1;
      if (player.batteries[0] >= DASH.cost) {
        batteryIdx = 0;
      } else if (player.batteries[1] >= DASH.cost) {
        batteryIdx = 1;
      }

      if (batteryIdx !== -1) {
        player.batteries[batteryIdx] = Math.max(0, player.batteries[batteryIdx] - DASH.cost);
        player.dashTimer = dashDuration;
        player.dashCooldown = dashCooldown;
        player.dashUsedCount += 1;
        if (axis !== 0) {
          player.facing = axis > 0 ? 1 : -1;
        }
        player.vx = player.facing * DASH.speed;
        player.vy = 0;
      }
    }

    // Recharge dual batteries gradually when not dashing
    if (allowDash && player.dashTimer <= 0) {
      player.batteries[0] = Math.min(
        100,
        player.batteries[0] + DASH.rechargeRate * step
      );
      player.batteries[1] = Math.min(
        100,
        player.batteries[1] + DASH.rechargeRate * step
      );
    }

    if (player.dashTimer > 0) {
      player.dashTimer = Math.max(0, player.dashTimer - step);
      player.vx = player.facing * DASH.speed;
      player.vy = 0;
      player.dashTrail.push({
        x: player.x,
        y: player.y,
        facing: player.facing,
        alpha: 0.58
      });
      if (player.dashTrail.length > 6) {
        player.dashTrail.shift();
      }
      if (player.dashEmbers.length < 14) {
        player.dashEmbers.push({
          x: player.x - player.facing * 6,
          y: player.y - 14 - Math.random() * 24,
          vx: -player.facing * (45 + Math.random() * 75),
          vy: (Math.random() - 0.5) * 42 - 14,
          radius: 1.5 + Math.random() * 1.6,
          alpha: 0.85
        });
      }
    } else {
      // Fade out dash trail
      for (let i = player.dashTrail.length - 1; i >= 0; i--) {
        player.dashTrail[i].alpha -= step * 3.5;
        if (player.dashTrail[i].alpha <= 0) {
          player.dashTrail.splice(i, 1);
        }
      }

      // Horizontal acceleration & deceleration (snappy turnaround, smooth air momentum)
      if (axis !== 0) {
        player.facing = axis > 0 ? 1 : -1;
        const isTurning =
          player.vx !== 0 && Math.sign(player.vx) !== axis;
        const accel = isTurning
          ? MOVEMENT.turnAcceleration
          : MOVEMENT.acceleration;
        player.vx = moveToward(
          player.vx,
          axis * MOVEMENT.maxSpeed,
          accel * step
        );
      } else {
        const decel = player.grounded
          ? MOVEMENT.deceleration
          : MOVEMENT.airDeceleration;
        player.vx = moveToward(player.vx, 0, decel * step);
      }
    }

    // Update dash ember particles
    if (player.dashEmbers.length > 0) {
      for (let i = player.dashEmbers.length - 1; i >= 0; i--) {
        const ember = player.dashEmbers[i];
        ember.x += ember.vx * step;
        ember.y += ember.vy * step;
        ember.alpha -= step * 3.2;
        if (ember.alpha <= 0) {
          player.dashEmbers.splice(i, 1);
        }
      }
    }

    player.x += player.vx * step;

    if (player.x <= MOVEMENT.minX) {
      player.x = MOVEMENT.minX;
      if (player.vx < 0) {
        player.vx = 0;
      }
    } else if (player.x >= MOVEMENT.maxX) {
      player.x = MOVEMENT.maxX;
      if (player.vx > 0) {
        player.vx = 0;
      }
    }

    if (app.Platforms && typeof app.Platforms.resolveHorizontal === "function") {
      app.Platforms.resolveHorizontal(player, prevX, prevY, activePlatforms);
    }

    // Coyote time and jump buffering
    if (player.grounded) {
      player.coyoteTimer = PHYSICS.coyoteTime;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - step);
    }

    if (jumpPressed) {
      player.jumpBufferTimer = PHYSICS.jumpBufferTime;
    } else {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - step);
    }

    // Execute jump only when grounded or within coyote window (prevents double-jump)
    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
      player.dashTimer = 0;
      player.vy = PHYSICS.jumpVelocity;
      player.grounded = false;
      player.groundPlatform = null;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
    }

    // Gravity and vertical integration (paused during active dash burst)
    if (player.dashTimer <= 0) {
      const gravityMult =
        !jumpHeld && player.vy < -80 ? PHYSICS.jumpCutGravityMultiplier : 1;
      player.vy = Math.min(
        player.vy + PHYSICS.gravity * gravityMult * step,
        PHYSICS.maxFallSpeed
      );
    }
    player.y += player.vy * step;

    // Platform & floor collision resolution
    if (app.Platforms && typeof app.Platforms.resolveVertical === "function") {
      app.Platforms.resolveVertical(player, prevY, activePlatforms);
    } else if (player.y >= PHYSICS.groundY) {
      player.y = PHYSICS.groundY;
      player.vy = 0;
      player.grounded = true;
    } else {
      player.grounded = false;
    }

    // Fallback bottom safety boundary only if a level omits platforms entirely
    if (activePlatforms.length === 0 && player.y > PHYSICS.groundY) {
      player.y = PHYSICS.groundY;
      player.vy = 0;
      player.grounded = true;
    }

    // Top Canvas safety boundary
    if (player.y < PHYSICS.minY) {
      player.y = PHYSICS.minY;
      if (player.vy < 0) {
        player.vy = 0;
      }
    }

    // Visual landing feedback when stepping onto a moving platform
    if (
      !wasGrounded &&
      player.grounded &&
      player.groundPlatform &&
      player.groundPlatform.isMoving
    ) {
      player.groundPlatform.landingPulse = 1;
    }

    // Subtle landing squash feedback
    if (!wasGrounded && player.grounded) {
      player.pose.squashX = 1.14;
      player.pose.squashY = 0.86;
      player.pose.bodyY = 3;
    }

    // Connect animation state to physics
    if (!player.grounded) {
      player.state = player.vy < 0 ? "jump" : "fall";
    } else {
      player.state = Math.abs(player.vx) > 12 ? "walk" : "idle";
    }

    const animRate =
      player.state === "walk"
        ? 0.55 + (Math.abs(player.vx) / MOVEMENT.maxSpeed) * 0.55
        : 1;
    player.animTime += step * animRate;

    const target = getTargetPose(player.state, player.animTime);
    const blend = 1 - Math.exp(-12 * step);

    for (const key of Object.keys(player.pose)) {
      player.pose[key] = lerp(player.pose[key], target[key], blend);
    }
  }

  /**
   * Animate sad defeat pose and falling ember particles while Game Over is shown.
   * @param {object} player
   * @param {number} dt
   */
  function updateDefeat(player, dt) {
    if (!player) {
      return;
    }
    const step = Math.min(dt, 0.05);
    player.state = "defeat";
    player.animTime += step;

    const target = getTargetPose("defeat", player.animTime);
    const blend = 1 - Math.exp(-8 * step);
    for (const key of Object.keys(player.pose)) {
      player.pose[key] = lerp(player.pose[key], target[key], blend);
    }

    // Spawn falling ember motes gently from defeated character
    if (player.defeatEmbers.length < 14 && Math.random() < step * 16) {
      player.defeatEmbers.push({
        x: player.x + (Math.random() - 0.5) * 26,
        y: player.y - 24 - Math.random() * 20,
        vx: (Math.random() - 0.5) * 14,
        vy: 18 + Math.random() * 22,
        alpha: 0.85,
        radius: 1.5 + Math.random() * 1.6
      });
    }

    for (let i = player.defeatEmbers.length - 1; i >= 0; i--) {
      const e = player.defeatEmbers[i];
      e.x += e.vx * step;
      e.y += e.vy * step;
      e.alpha -= step * 0.65;
      if (e.alpha <= 0) {
        player.defeatEmbers.splice(i, 1);
      }
    }
  }

  /**
   * Draw a single articulated ink limb from its pivot.
   */
  function drawLimb(ctx, x, y, angle, length, width, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, length);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Render the ink-and-ember player character at its current position and pose.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} player
   * @param {{ vfxEnabled?: boolean }} options
   */
  function drawPlayer(ctx, player, options) {
    if (!player) {
      return;
    }
    const vfxEnabled = !options || options.vfxEnabled !== false;
    const p = player.pose;
    const t = player.animTime;

    // Subtle ink-streak trail & ember particles during dashing
    if (Array.isArray(player.dashTrail) && player.dashTrail.length > 0) {
      ctx.save();
      for (const ghost of player.dashTrail) {
        const dir = ghost.facing || player.facing || 1;
        // Ink brush streak behind the player
        ctx.strokeStyle = `rgba(34, 24, 18, ${ghost.alpha * 0.42})`;
        ctx.lineCap = "round";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(ghost.x, ghost.y - 28);
        ctx.lineTo(ghost.x - dir * 20, ghost.y - 26);
        ctx.stroke();

        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(ghost.x - dir * 2, ghost.y - 17);
        ctx.lineTo(ghost.x - dir * 16, ghost.y - 16);
        ctx.stroke();

        // Warm ember afterimage core
        ctx.fillStyle = `rgba(217, 107, 39, ${ghost.alpha * 0.36})`;
        ctx.beginPath();
        ctx.ellipse(ghost.x, ghost.y - 26, 8, 19, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (vfxEnabled && Array.isArray(player.dashEmbers) && player.dashEmbers.length > 0) {
      ctx.save();
      for (const e of player.dashEmbers) {
        ctx.globalAlpha = Math.max(0, e.alpha);
        ctx.fillStyle = e.radius > 2.2 ? "#f5c16c" : "#e87e32";
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Falling ember particles during defeat state
    if (Array.isArray(player.defeatEmbers) && player.defeatEmbers.length > 0) {
      ctx.save();
      for (const e of player.defeatEmbers) {
        ctx.globalAlpha = Math.max(0, e.alpha);
        ctx.fillStyle = "#e87e32";
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(player.x, player.y);

    // Subtle ground contact shadow when grounded
    if (player.grounded) {
      ctx.fillStyle = "rgba(28, 22, 18, 0.24)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flip for facing direction & apply breathing/pose transform
    ctx.scale(player.facing * p.squashX, p.squashY);
    ctx.translate(0, p.bodyY);
    ctx.rotate(p.lean);

    // Warm ember aura behind the character
    if (vfxEnabled) {
      const auraPulse = 0.85 + Math.sin(t * 4) * 0.15;
      const aura = ctx.createRadialGradient(0, -28, 4, 0, -28, 34);
      aura.addColorStop(0, `rgba(232, 114, 38, ${0.26 * auraPulse})`);
      aura.addColorStop(0.6, `rgba(217, 107, 39, ${0.09 * auraPulse})`);
      aura.addColorStop(1, "rgba(217, 107, 39, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -28, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Back arm & back leg
    drawLimb(ctx, -3, -30, p.leftArm, 15, 4.2, "#1c1612");
    drawLimb(ctx, -4, -15, p.leftLeg, 14, 5, "#1c1612");

    // Flowing ink-and-ember scarf / cloak tail
    ctx.save();
    ctx.translate(-5, -32);
    ctx.rotate(p.cloakAngle);
    ctx.fillStyle = "#2f1f14";
    ctx.strokeStyle = "#1c1612";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-14, 6, -18, 18);
    ctx.quadraticCurveTo(-8, 14, 2, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Front leg
    drawLimb(ctx, 4, -15, p.rightLeg, 14, 5, "#261a11");

    // Torso tunic (dark ink cloak with antique gold collar)
    ctx.fillStyle = "#241911";
    ctx.strokeStyle = "#140e0a";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-9, -34);
    ctx.lineTo(9, -34);
    ctx.lineTo(11, -14);
    ctx.lineTo(-11, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing ember core sigil on chest
    const coreGlow = 0.8 + Math.sin(t * 4.5) * 0.2;
    ctx.fillStyle = `rgba(245, 145, 58, ${coreGlow})`;
    ctx.beginPath();
    ctx.arc(2, -24, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Antique gold collar trim
    ctx.strokeStyle = "#c49a52";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -34);
    ctx.lineTo(8, -34);
    ctx.stroke();

    // Head & pointed ink hood
    ctx.fillStyle = "#1c1612";
    ctx.strokeStyle = "#120d0a";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -43, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle pointed hood tip
    ctx.beginPath();
    ctx.moveTo(-7, -49);
    ctx.quadraticCurveTo(-11, -57, -2, -55);
    ctx.lineTo(5, -51);
    ctx.closePath();
    ctx.fill();

    // Glowing ember eyes (dimmed on defeat)
    ctx.fillStyle = player.state === "defeat" ? "#9c5a2c" : "#ffbe5c";
    ctx.beginPath();
    ctx.ellipse(3.5, -43, 2.1, 2.6, 0, 0, Math.PI * 2);
    ctx.ellipse(8.2, -43, 1.6, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front arm
    drawLimb(ctx, 4, -30, p.rightArm, 15, 4.4, "#2c1e14");

    ctx.restore();
  }

  app.Player = {
    create: createPlayer,
    setState,
    update: updatePlayer,
    updateDefeat,
    draw: drawPlayer
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
