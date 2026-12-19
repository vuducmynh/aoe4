export type ViewportClass = "phone" | "tablet-sm" | "tablet" | "desktop";

export type OrientationKind = "portrait" | "landscape";

export type InputModality = "touch" | "keyboard";

export type KeyboardSurfaceKind = "tkl-desktop" | "ansi-tablet" | "ansi-compact";

export type NavPlacementKind = "top-full" | "top-compact" | "bottom";

export interface DeviceSignals {
  width: number;
  height: number;
  isCoarsePointer: boolean;
  hasHover: boolean;
  inputModality: InputModality;
  keyboardLockSupported: boolean;
}

export interface DeviceProfile {
  viewportClass: ViewportClass;
  orientation: OrientationKind;
  isCoarsePointer: boolean;
  hasHover: boolean;
  inputModality: InputModality;
  keyboardSurface: KeyboardSurfaceKind;
  navPlacement: NavPlacementKind;
  showDesktopShortcuts: boolean;
  canUseKeyboardLock: boolean;
  hideGridKeyboard: boolean;
}
