import type { NormalizedKeyCombo } from "@/domains/rkp";

/**
 * Returns true when an interactive dialog, popover, drawer, or text input currently
 * owns keyboard focus — ensuring practice hotkeys NEVER collide with typing or menus.
 */
export function isUiOverlayOrInputActive(target: EventTarget | null): boolean {
  if (
    target &&
    typeof HTMLElement !== "undefined" &&
    target instanceof HTMLElement
  ) {
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      target.isContentEditable
    ) {
      return true;
    }
  }
  if (typeof document !== "undefined") {
    // Pause practice capture whenever QuickSearch, ProfileDrawer, or PillSelect popover is open
    if (document.querySelector('[role="dialog"]')) {
      return true;
    }
  }
  return false;
}

/**
 * High-priority gate for practice keydown listeners.
 * Returns true when the event belongs to an input/dialog, OS shortcut (Win/Cmd),
 * Quick Search (Ctrl+K), DevTools (Ctrl+Shift+I/J/C), or Hard Reload (Ctrl+Shift+R)
 * so the practice engine NEVER conflicts with system or app controls.
 */
export function shouldIgnorePracticeKeyEvent(
  e: KeyboardEvent,
  expectedCombos: NormalizedKeyCombo[]
): boolean {
  if (isUiOverlayOrInputActive(e.target)) return true;

  // Ignore empty or unidentified codes from mobile IMEs / virtual keyboards
  if (!e.code || e.code === "Unidentified") return true;

  // Windows / macOS Cmd key is never an AOE4 game hotkey (allow Win+Shift+S, Cmd+K, etc.)
  if (e.metaKey) return true;

  // Allow Ctrl+K Quick Search unless active prompt explicitly expects Ctrl+K
  if (
    e.ctrlKey &&
    !e.shiftKey &&
    !e.altKey &&
    e.code === "KeyK" &&
    !expectedCombos.some(
      (c) => !c.isMouse && c.ctrl && !c.shift && !c.alt && c.code === "KeyK"
    )
  ) {
    return true;
  }

  // Allow browser DevTools (Ctrl+Shift+I/J/C) and Hard Reload (Ctrl+Shift+R) unless expected
  if (
    e.ctrlKey &&
    e.shiftKey &&
    (e.code === "KeyI" || e.code === "KeyJ" || e.code === "KeyC" || e.code === "KeyR") &&
    !expectedCombos.some(
      (c) => !c.isMouse && c.ctrl && c.shift && c.code === e.code
    )
  ) {
    return true;
  }

  // Allow Alt+F4 OS window close
  if (e.altKey && e.code === "F4") return true;

  return false;
}

/**
 * Safely checks whether a keyboard event is our non-conflicting navigation shortcut
 * (ArrowRight = skip/next, ArrowLeft = prev, Enter = restart summary) ONLY when the
 * currently expected hotkey itself is NOT that key.
 */
export function isSafeAppNavKey(
  e: KeyboardEvent,
  expectedCombos: NormalizedKeyCombo[],
  navCode: "ArrowRight" | "ArrowLeft" | "Enter"
): boolean {
  if (e.code !== navCode || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) {
    return false;
  }
  // Never hijack if the user's .rkp explicitly expects this key!
  return !expectedCombos.some((c) => !c.isMouse && c.code === navCode);
}

/**
 * Prevents browser default shortcuts (F1 Help, F3 Find, F5 Reload, F6 Address bar,
 * Tab focus jump, Space/Enter focused button click, Slash/Quote Firefox Quick Find,
 * ArrowUp/ArrowDown/PageUp/PageDown scroll, Ctrl+A/F/G/S/Z/Q/W, Alt menu)
 * during active hotkey practice so practice stays 100% responsive and conflict-free.
 */
export function preventBrowserDefaultForPractice(
  e: KeyboardEvent,
  expectedCombos: NormalizedKeyCombo[],
  skipIgnoreCheck = false
): void {
  if (!skipIgnoreCheck && shouldIgnorePracticeKeyEvent(e, expectedCombos)) {
    return;
  }

  const shouldBlock =
    e.ctrlKey ||
    e.altKey ||
    e.code === "Tab" ||
    e.code === "Space" ||
    e.code === "Enter" ||
    e.code === "Backquote" ||
    e.code === "Slash" ||
    e.code === "Quote" ||
    e.code === "ArrowUp" ||
    e.code === "ArrowDown" ||
    e.code === "PageUp" ||
    e.code === "PageDown" ||
    e.code === "Home" ||
    e.code === "End" ||
    /^F([1-9]|1[0-2])$/.test(e.code);

  if (shouldBlock) {
    e.preventDefault();
  }
}
