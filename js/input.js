/**
 * INK & EMBER — Keyboard Input Manager
 *
 * Tracks horizontal movement keys (A/D, Left/Right) and jump keys
 * (Space, ArrowUp, W), preventing stuck keys on blur or screen changes.
 */
(function (app) {
  "use strict";

  function createInputManager() {
    const keys = {
      left: false,
      right: false,
      jumpHeld: false
    };
    let jumpPressedBuffered = false;
    let dashPressedBuffered = false;

    function mapKey(event) {
      const key = event.key.toLowerCase();
      if (key === "a" || key === "arrowleft") {
        return "left";
      }
      if (key === "d" || key === "arrowright") {
        return "right";
      }
      if (key === " " || event.code === "Space" || key === "arrowup" || key === "w") {
        return "jump";
      }
      if (key === "shift" || event.code === "ShiftLeft" || event.code === "ShiftRight") {
        return "dash";
      }
      return null;
    }

    function handleKeyDown(event) {
      const action = mapKey(event);
      if (!action) {
        return;
      }

      if (action === "jump") {
        if (!event.repeat && !keys.jumpHeld) {
          jumpPressedBuffered = true;
        }
        keys.jumpHeld = true;
      } else if (action === "dash") {
        if (!event.repeat) {
          dashPressedBuffered = true;
        }
      } else {
        keys[action] = true;
      }
    }

    function handleKeyUp(event) {
      const action = mapKey(event);
      if (!action) {
        return;
      }

      if (action === "jump") {
        keys.jumpHeld = false;
      } else {
        keys[action] = false;
      }
    }

    function reset() {
      keys.left = false;
      keys.right = false;
      keys.jumpHeld = false;
      jumpPressedBuffered = false;
      dashPressedBuffered = false;
    }

    function getHorizontalAxis() {
      return (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    }

    function consumeJumpPressed() {
      const pressed = jumpPressedBuffered;
      jumpPressedBuffered = false;
      return pressed;
    }

    function consumeDashPressed() {
      const pressed = dashPressedBuffered;
      dashPressedBuffered = false;
      return pressed;
    }

    function isJumpHeld() {
      return keys.jumpHeld;
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", reset);

    return {
      getHorizontalAxis,
      consumeJumpPressed,
      consumeDashPressed,
      isJumpHeld,
      reset
    };
  }

  app.Input = {
    create: createInputManager
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
