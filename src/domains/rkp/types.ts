export type BrowserConflictKind =
  | "close-tab"
  | "switch-tab"
  | "function-key"
  | "mouse-nav"
  | "escape"
  | "browser-shortcut";

export interface NormalizedKeyCombo {
  /** Raw AOE4 string from .rkp, e.g. "Control+W", "Grave", "MouseX2" */
  raw: string;
  /** Physical KeyboardEvent.code or mouse pseudo-code ("MouseX1", "MouseX2", "MouseMiddle") */
  code: string;
  /** True if mouse button input instead of keyboard */
  isMouse: boolean;
  /** Pointer/MouseEvent button index (1=middle, 3=Mouse4/X1, 4=Mouse5/X2) */
  mouseButton?: number;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  /** True when AOE4 repeatCount >= 1 (double-tap) */
  doubleTap: boolean;
  /** Canonical deterministic key signature for equality matching, e.g. "ctrl+KeyW" or "Digit5:x2" */
  signature: string;
  /** Short crisp keycap tokens to render visually, e.g. ["Ctrl", "W"] or ["5", "×2"] */
  tokens: string[];
  /** Single-line human label, e.g. "Ctrl + W" or "5 (Bấm đúp)" */
  displayLabel: string;
  /** Compact badge label, e.g. "Ctrl+W", "5 ×2", "M5" */
  shortLabel: string;
  /** Browser shortcut reservation warning if any */
  browserConflict?: BrowserConflictKind;
}

export interface RawKeyComboEntry {
  combo: string;
  event: string;
  repeatCount: number;
}

export interface RkpCommandBinding {
  group: string;
  command: string;
  rawCombos: RawKeyComboEntry[];
  /** Parsed normalized bindings (excluding empty unbound slots) */
  combos: NormalizedKeyCombo[];
  /** Primary binding (first non-empty combo) */
  primary: NormalizedKeyCombo | null;
}

export interface ParsedRkpProfile {
  name: string;
  fileName: string;
  classicKeys: boolean;
  fullyRemappable: boolean;
  warnConflicts: boolean;
  warnUnremapped: boolean;
  /** Global & grid groups used when fullyRemappable = false */
  bindingGroups: Record<string, RkpCommandBinding[]>;
  /** Full per-building remappable groups used when fullyRemappable = true (and ground-truth default grid positions) */
  fullyRemappableBindingGroups: Record<string, RkpCommandBinding[]>;
  /** Flat fast lookup map by command id for the active binding mode */
  commandMap: Record<string, RkpCommandBinding>;
  /** Flat lookup for fullyRemappable grid commands (e.g. build_house, train_villager) */
  gridCommandMap: Record<string, RkpCommandBinding>;
  /** Timestamp parsed */
  parsedAt: string;
}

export interface ProfileDiffEntry {
  command: string;
  group: string;
  status: "changed" | "added" | "removed";
  baseCombo: string;
  targetCombo: string;
}

export interface ProfileDiffResult {
  baseName: string;
  targetName: string;
  changed: ProfileDiffEntry[];
  added: ProfileDiffEntry[];
  removed: ProfileDiffEntry[];
  totalDifferences: number;
}
