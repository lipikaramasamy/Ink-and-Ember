/**
 * INK & EMBER — Centralized Screen Navigation System
 *
 * Manages screen transitions, double-click prevention, single-active-screen
 * enforcement, keyboard navigation, and active option highlighting.
 */
(function (app) {
  "use strict";

  const TRANSITION_DURATION_MS = 220;

  function createNavigation(overlayElement, options) {
    if (!overlayElement) {
      console.error("Navigation requires a valid overlay element.");
      return null;
    }

    const onNavigate =
      options && typeof options.onNavigate === "function"
        ? options.onNavigate
        : null;

    const screenMap = new Map();
    overlayElement.querySelectorAll("[data-screen]").forEach((el) => {
      const name = el.dataset.screen;
      if (name) {
        screenMap.set(name, el);
      }
    });

    let currentScreen = null;
    let isTransitioning = false;
    let transitionTimer = 0;
    let selectedIndex = 0;

    function getInteractiveItems(screenEl) {
      if (!screenEl) {
        return [];
      }
      return Array.from(
        screenEl.querySelectorAll("button:not(:disabled)")
      );
    }

    function applySelection(screenEl, index, moveFocus) {
      const items = getInteractiveItems(screenEl);
      overlayElement
        .querySelectorAll(".is-selected")
        .forEach((el) => el.classList.remove("is-selected"));

      if (items.length === 0) {
        selectedIndex = 0;
        return;
      }

      selectedIndex = ((index % items.length) + items.length) % items.length;
      const target = items[selectedIndex];
      target.classList.add("is-selected");

      if (moveFocus) {
        target.focus({ preventScroll: true });
      }
    }

    function activateScreenImmediate(screenName) {
      screenMap.forEach((el, name) => {
        const isTarget = name === screenName;
        el.classList.toggle("is-active", isTarget);
        el.setAttribute("aria-hidden", String(!isTarget));
      });

      currentScreen = screenName;
      const activeEl = screenMap.get(screenName);
      applySelection(activeEl, 0, false);

      if (onNavigate) {
        onNavigate(screenName);
      }
    }

    /**
     * Navigate to a target screen with fade transition and double-click guard.
     * @param {string} targetScreen
     * @returns {boolean} Whether navigation was accepted
     */
    function navigateTo(targetScreen) {
      if (!screenMap.has(targetScreen)) {
        console.warn(`Unknown screen: "${targetScreen}"`);
        return false;
      }

      if (isTransitioning || targetScreen === currentScreen) {
        return false;
      }

      if (!currentScreen) {
        activateScreenImmediate(targetScreen);
        return true;
      }

      isTransitioning = true;
      const outgoingEl = screenMap.get(currentScreen);

      if (outgoingEl) {
        outgoingEl.classList.remove("is-active");
        outgoingEl.setAttribute("aria-hidden", "true");
      }

      if (transitionTimer) {
        clearTimeout(transitionTimer);
      }

      transitionTimer = setTimeout(() => {
        transitionTimer = 0;
        activateScreenImmediate(targetScreen);
        isTransitioning = false;
      }, TRANSITION_DURATION_MS);

      return true;
    }

    function handlePointerAndFocusSync(event) {
      if (isTransitioning || !currentScreen) {
        return;
      }
      const btn = event.target.closest("button:not(:disabled)");
      if (!btn) {
        return;
      }
      const activeEl = screenMap.get(currentScreen);
      if (!activeEl || !activeEl.contains(btn)) {
        return;
      }
      const items = getInteractiveItems(activeEl);
      const idx = items.indexOf(btn);
      if (idx !== -1) {
        applySelection(activeEl, idx, false);
      }
    }

    function handleKeyDown(event) {
      if (isTransitioning || !currentScreen) {
        return;
      }

      if (event.key === "Escape" && currentScreen !== "menu") {
        event.preventDefault();
        navigateTo("menu");
        return;
      }

      if (currentScreen === "game") {
        return;
      }

      const activeEl = screenMap.get(currentScreen);
      const items = getInteractiveItems(activeEl);
      if (items.length === 0) {
        return;
      }

      if (
        event.key === "ArrowDown" ||
        event.key === "s" ||
        event.key === "S" ||
        (currentScreen !== "menu" && event.key === "ArrowRight")
      ) {
        event.preventDefault();
        applySelection(activeEl, selectedIndex + 1, true);
        return;
      }

      if (
        event.key === "ArrowUp" ||
        event.key === "w" ||
        event.key === "W" ||
        (currentScreen !== "menu" && event.key === "ArrowLeft")
      ) {
        event.preventDefault();
        applySelection(activeEl, selectedIndex - 1, true);
        return;
      }

      if (event.key === "Enter" || event.key === " ") {
        const currentBtn = items[selectedIndex];
        if (currentBtn && document.activeElement !== currentBtn) {
          event.preventDefault();
          currentBtn.click();
        }
      }
    }

    overlayElement.addEventListener("mouseover", handlePointerAndFocusSync);
    overlayElement.addEventListener("focusin", handlePointerAndFocusSync);
    window.addEventListener("keydown", handleKeyDown);

    // Initialize directly on main menu without initial fade delay
    activateScreenImmediate("menu");

    return {
      navigateTo,
      getCurrentScreen: () => currentScreen,
      isTransitioning: () => isTransitioning,
      refreshSelection: () => {
        const activeEl = screenMap.get(currentScreen);
        applySelection(activeEl, selectedIndex, false);
      }
    };
  }

  app.Navigation = {
    create: createNavigation
  };
})((window.InkAndEmber = window.InkAndEmber || {}));
