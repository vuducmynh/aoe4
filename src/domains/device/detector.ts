import type {
  DeviceProfile,
  DeviceSignals,
  KeyboardSurfaceKind,
  NavPlacementKind,
  OrientationKind,
  ViewportClass,
} from "./types";

export const DEFAULT_DESKTOP_SIGNALS: DeviceSignals = {
  width: 1280,
  height: 800,
  isCoarsePointer: false,
  hasHover: true,
  inputModality: "keyboard",
  keyboardLockSupported: true,
};

/**
 * Pure, deterministic device & viewport layout resolver.
 * Maps raw viewport/pointer/input signals to canonical UI surface profiles.
 */
export function resolveDeviceLayout(signals: DeviceSignals): DeviceProfile {
  const {
    width,
    height,
    isCoarsePointer,
    hasHover,
    inputModality,
    keyboardLockSupported,
  } = signals;

  const viewportClass: ViewportClass =
    width < 640
      ? "phone"
      : width < 768
        ? "tablet-sm"
        : width < 1024
          ? "tablet"
          : "desktop";

  const orientation: OrientationKind = width >= height ? "landscape" : "portrait";

  const keyboardSurface: KeyboardSurfaceKind =
    viewportClass === "desktop"
      ? "tkl-desktop"
      : viewportClass === "phone" && orientation === "portrait"
        ? "ansi-compact"
        : "ansi-tablet";

  const navPlacement: NavPlacementKind =
    width >= 1024 ? "top-full" : width >= 768 ? "top-compact" : "bottom";

  const showDesktopShortcuts = inputModality === "keyboard";
  const canUseKeyboardLock =
    keyboardLockSupported && inputModality === "keyboard";
  const hideGridKeyboard =
    viewportClass === "phone" &&
    orientation === "portrait" &&
    inputModality === "touch";

  return {
    viewportClass,
    orientation,
    isCoarsePointer,
    hasHover,
    inputModality,
    keyboardSurface,
    navPlacement,
    showDesktopShortcuts,
    canUseKeyboardLock,
    hideGridKeyboard,
  };
}
