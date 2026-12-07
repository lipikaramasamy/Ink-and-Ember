/**
 * INK & EMBER — Keyboard Input Manager
 *
 * Tracks horizontal movement keys (A/D and Left/Right arrows)
 * and prevents stuck keys on window blur or screen changes.
 */
(function (app) {
  "use strict";

  function createInputManager() {
    const keys = {
      left: false,
      right: false
    };

    function mapKey(event) {
      const key = event.key.toLowerCase();
      if (key === "a" || key === "arrowleft") {
        return "left";
      }
      if (key === "d" || key === "arrowright") {
        return "right";
      }
      return null;
    }

    function handleKeyDown(event) {
      const action = mapKey(event);
      if (action) {
        keys[action] = true;
      }
    }

    function handleKeyUp(event) {
      const action = mapKey(event);
      if (action) {
        keys[action] = false;
      }
    }

    function reset() {
      keys.left = false;
      keys.right = false;
    }

    function getHorizontalAxis() {
      return (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", reset);

    return {
      getHorizontalAxis,
      reset
    };
  }

  app.Input = {
    create: createInputManager
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
