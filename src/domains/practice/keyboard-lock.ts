interface NavigatorWithKeyboard extends Navigator {
  keyboard?: {
    lock: (keyCodes?: string[]) => Promise<void>;
    unlock: () => void;
  };
}

const AOE4_LOCK_KEYS = [
  "KeyW",
  "KeyT",
  "KeyN",
  "KeyR",
  "KeyF",
  "KeyG",
  "KeyS",
  "KeyA",
  "KeyQ",
  "KeyZ",
  "Tab",
  "Space",
  "Backquote",
  "PageUp",
  "PageDown",
  "Escape",
  "F1",
  "F2",
  "F3",
  "F4",
  "F5",
  "F6",
  "F7",
  "F8",
  "F9",
  "F10",
  "F11",
  "F12",
];

export function supportsKeyboardLock(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as NavigatorWithKeyboard;
  return Boolean(nav.keyboard && typeof nav.keyboard.lock === "function");
}

/**
 * Enters Fullscreen + locks browser-reserved keys (Ctrl+W, Ctrl+Tab, F1-F12, Escape)
 * using the Chromium Keyboard Lock API (hold Esc or click Exit button to leave fullscreen).
 */
export async function enableArenaKeyboardLock(): Promise<{
  fullscreen: boolean;
  locked: boolean;
  reason?: string;
}> {
  if (typeof window === "undefined") {
    return { fullscreen: false, locked: false, reason: "SSR" };
  }

  let fullscreen = Boolean(document.fullscreenElement);
  try {
    if (!fullscreen && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
      fullscreen = Boolean(document.fullscreenElement);
    }
  } catch {
    return {
      fullscreen: false,
      locked: false,
      reason: "Trình duyệt chặn vào chế độ Toàn màn hình.",
    };
  }

  if (!fullscreen) {
    return {
      fullscreen: false,
      locked: false,
      reason: "Trình duyệt không cho phép bật Toàn màn hình ở cửa sổ này.",
    };
  }

  const nav = navigator as NavigatorWithKeyboard;
  if (nav.keyboard && typeof nav.keyboard.lock === "function") {
    try {
      await nav.keyboard.lock(AOE4_LOCK_KEYS);
      return { fullscreen, locked: true };
    } catch {
      return {
        fullscreen,
        locked: false,
        reason: "Đã bật Toàn màn hình nhưng Keyboard Lock API không khả dụng.",
      };
    }
  }

  return {
    fullscreen,
    locked: false,
    reason: "Trình duyệt này không hỗ trợ Keyboard Lock API (khuyên dùng Chrome/Edge).",
  };
}

export async function disableArenaKeyboardLock(): Promise<void> {
  if (typeof window === "undefined") return;
  const nav = navigator as NavigatorWithKeyboard;
  try {
    nav.keyboard?.unlock?.();
  } catch {
    // ignore
  }
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    }
  } catch {
    // ignore
  }
}
