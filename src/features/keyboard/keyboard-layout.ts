import type { KeyboardSurfaceKind } from "@/domains/device";

export type ValdemarKeyZone =
  | "left-army"
  | "center-tc"
  | "right-prod"
  | "top-fkeys"
  | "left-ctrl"
  | "thumb-utility"
  | "grid-core"
  | "neutral";

export interface KeyboardKeySpec {
  code: string;
  label: string;
  subLabel?: string;
  /** Width in standard key units (1u = 1 regular key) */
  width?: number;
  /** Optional transparent spacer slot (for exact ANSI TKL physical gaps like Esc-F1, F4-F5, Arrows) */
  isSpacer?: boolean;
  /** Semantic Valdemar color zone */
  zone?: ValdemarKeyZone;
  /** Short Vietnamese hint shown in Learn / Answer Review mode */
  valdemarHint?: string;
  /** True when the Valdemar hint belongs to Ctrl+<key> (not the bare key) */
  valdemarCtrl?: boolean;
}

/**
 * Exact 15u-wide Standard ANSI Main Block (matches full-size / TKL keyboards like DareU):
 * Function row has authentic 1u gap after Esc and 0.5u gaps after F4 & F8.
 */
export const MAIN_KEYBOARD_ROWS: KeyboardKeySpec[][] = [
  // Row 0: Function Row (total = 15u)
  [
    { code: "Escape", label: "Esc", width: 1, zone: "neutral" },
    { code: "__sp_f0", label: "", width: 1, isSpacer: true },
    { code: "F1", label: "F1", width: 1, zone: "top-fkeys", valdemarHint: "Nhà quân" },
    { code: "F2", label: "F2", width: 1, zone: "top-fkeys", valdemarHint: "Kinh tế" },
    { code: "F3", label: "F3", width: 1, zone: "top-fkeys", valdemarHint: "Công nghệ" },
    { code: "F4", label: "F4", width: 1, zone: "top-fkeys", valdemarHint: "Cột mốc" },
    { code: "__sp_f4", label: "", width: 0.5, isSpacer: true },
    { code: "F5", label: "F5", width: 1, zone: "top-fkeys", valdemarHint: "Tu viện" },
    { code: "F6", label: "F6", width: 1, zone: "top-fkeys", valdemarHint: "Thành lũy" },
    { code: "F7", label: "F7", width: 1, zone: "neutral" },
    { code: "F8", label: "F8", width: 1, zone: "neutral" },
    { code: "__sp_f8", label: "", width: 0.5, isSpacer: true },
    { code: "F9", label: "F9", width: 1, zone: "neutral" },
    { code: "F10", label: "F10", width: 1, zone: "neutral" },
    { code: "F11", label: "F11", width: 1, zone: "neutral" },
    { code: "F12", label: "F12", width: 1, zone: "neutral" },
  ],
  // Row 1: Number Row (total = 15u)
  [
    { code: "Backquote", label: "`", subLabel: "~", width: 1, zone: "left-ctrl", valdemarHint: "Dân rỗi" },
    { code: "Digit1", label: "1", width: 1, zone: "left-army", valdemarHint: "Cận chiến" },
    { code: "Digit2", label: "2", width: 1, zone: "left-army", valdemarHint: "Tầm xa" },
    { code: "Digit3", label: "3", width: 1, zone: "left-army", valdemarHint: "Công thành" },
    { code: "Digit4", label: "4", width: 1, zone: "left-army", valdemarHint: "Kỵ binh" },
    { code: "Digit5", label: "5", width: 1, zone: "center-tc", valdemarHint: "Nhà chính" },
    { code: "Digit6", label: "6", width: 1, zone: "right-prod", valdemarHint: "Nhà lính" },
    { code: "Digit7", label: "7", width: 1, zone: "right-prod", valdemarHint: "Trường bắn" },
    { code: "Digit8", label: "8", width: 1, zone: "right-prod", valdemarHint: "Chuồng ngựa" },
    { code: "Digit9", label: "9", width: 1, zone: "right-prod", valdemarHint: "Xưởng CT" },
    { code: "Digit0", label: "0", width: 1, zone: "right-prod", valdemarHint: "Chợ" },
    { code: "Minus", label: "-", width: 1, zone: "neutral" },
    { code: "Equal", label: "=", width: 1, zone: "neutral" },
    { code: "Backspace", label: "Back", width: 2, zone: "neutral", valdemarHint: "Gỡ nhóm", valdemarCtrl: true },
  ],
  // Row 2: QWERTY (total = 15u)
  [
    { code: "Tab", label: "Tab", width: 1.5, zone: "left-ctrl", valdemarHint: "Đổi tab" },
    { code: "KeyQ", label: "Q", width: 1, zone: "grid-core", valdemarHint: "Hải quân", valdemarCtrl: true },
    { code: "KeyW", label: "W", width: 1, zone: "grid-core", valdemarHint: "Dân gỗ", valdemarCtrl: true },
    { code: "KeyE", label: "E", width: 1, zone: "grid-core" },
    { code: "KeyR", label: "R", width: 1, zone: "grid-core" },
    { code: "KeyT", label: "T", width: 1, zone: "grid-core" },
    { code: "KeyY", label: "Y", width: 1, zone: "neutral" },
    { code: "KeyU", label: "U", width: 1, zone: "neutral" },
    { code: "KeyI", label: "I", width: 1, zone: "neutral" },
    { code: "KeyO", label: "O", width: 1, zone: "neutral" },
    { code: "KeyP", label: "P", width: 1, zone: "neutral" },
    { code: "BracketLeft", label: "[", width: 1, zone: "neutral" },
    { code: "BracketRight", label: "]", width: 1, zone: "neutral" },
    { code: "Backslash", label: "\\", width: 1.5, zone: "neutral" },
  ],
  // Row 3: ASDFG (total = 15u)
  [
    { code: "CapsLock", label: "Caps", width: 1.75, zone: "left-ctrl", valdemarHint: "Thầy tu" },
    { code: "KeyA", label: "A", width: 1, zone: "grid-core", valdemarHint: "Toàn quân", valdemarCtrl: true },
    { code: "KeyS", label: "S", width: 1, zone: "grid-core", valdemarHint: "Dân đá", valdemarCtrl: true },
    { code: "KeyD", label: "D", width: 1, zone: "grid-core", valdemarHint: "Dân rỗi", valdemarCtrl: true },
    { code: "KeyF", label: "F", width: 1, zone: "grid-core", valdemarHint: "Dân thực", valdemarCtrl: true },
    { code: "KeyG", label: "G", width: 1, zone: "grid-core", valdemarHint: "Dân vàng", valdemarCtrl: true },
    { code: "KeyH", label: "H", width: 1, zone: "neutral" },
    { code: "KeyJ", label: "J", width: 1, zone: "neutral" },
    { code: "KeyK", label: "K", width: 1, zone: "neutral" },
    { code: "KeyL", label: "L", width: 1, zone: "neutral" },
    { code: "Semicolon", label: ";", width: 1, zone: "neutral" },
    { code: "Quote", label: "'", width: 1, zone: "neutral" },
    { code: "Enter", label: "Enter", width: 2.25, zone: "neutral" },
  ],
  // Row 4: ZXCV (total = 15u)
  [
    { code: "ShiftLeft", label: "Shift", width: 2.25, zone: "left-ctrl" },
    { code: "KeyZ", label: "Z", width: 1, zone: "grid-core", valdemarHint: "Quân rỗi", valdemarCtrl: true },
    { code: "KeyX", label: "X", width: 1, zone: "grid-core" },
    { code: "KeyC", label: "C", width: 1, zone: "grid-core" },
    { code: "KeyV", label: "V", width: 1, zone: "grid-core" },
    { code: "KeyB", label: "B", width: 1, zone: "thumb-utility", valdemarHint: "Hủy 1" },
    { code: "KeyN", label: "N", width: 1, zone: "thumb-utility", valdemarHint: "Hủy hết" },
    { code: "KeyM", label: "M", width: 1, zone: "thumb-utility", valdemarHint: "Minimap" },
    { code: "Comma", label: ",", width: 1, zone: "thumb-utility", valdemarHint: "Lính rỗi" },
    { code: "Period", label: ".", width: 1, zone: "neutral" },
    { code: "Slash", label: "/", width: 1, zone: "neutral" },
    { code: "ShiftRight", label: "Shift", width: 2.75, zone: "neutral" },
  ],
  // Row 5: Modifiers & Space (total = 15u)
  [
    { code: "ControlLeft", label: "Ctrl", width: 1.25, zone: "left-ctrl" },
    { code: "MetaLeft", label: "Win", width: 1.25, zone: "neutral" },
    { code: "AltLeft", label: "Alt", width: 1.25, zone: "neutral" },
    { code: "Space", label: "Space", width: 6.25, zone: "thumb-utility", valdemarHint: "Nhảy báo động tấn công" },
    { code: "AltRight", label: "Alt", width: 1.25, zone: "neutral" },
    { code: "__fn", label: "Fn", width: 1.25, zone: "neutral" },
    { code: "ContextMenu", label: "Menu", width: 1.25, zone: "neutral" },
    { code: "ControlRight", label: "Ctrl", width: 1.25, zone: "neutral" },
  ],
];

/**
 * Exact 3-column Horizontal Navigation + Inverted-T Arrow Cluster (Standard Full-Size / TKL):
 * Row 0: PrtSc | ScrLk | Pause
 * Row 1: Ins   | Home  | PgUp
 * Row 2: Del   | End   | PgDn
 * Row 3: (empty breathing space)
 * Row 4:       |   ↑   |
 * Row 5:   ←   |   ↓   |   →
 */
export const NAV_CLUSTER_ROWS: KeyboardKeySpec[][] = [
  [
    { code: "PrintScreen", label: "PrtSc", zone: "neutral" },
    { code: "ScrollLock", label: "ScrLk", zone: "neutral" },
    { code: "Pause", label: "Pause", zone: "neutral" },
  ],
  [
    { code: "Insert", label: "Ins", zone: "neutral" },
    { code: "Home", label: "Home", zone: "neutral" },
    { code: "PageUp", label: "PgUp", zone: "thumb-utility", valdemarHint: "Màu đội" },
  ],
  [
    { code: "Delete", label: "Del", zone: "neutral" },
    { code: "End", label: "End", zone: "thumb-utility", valdemarHint: "Tất cả" },
    { code: "PageDown", label: "PgDn", zone: "thumb-utility", valdemarHint: "Trả dân" },
  ],
  [
    { code: "__nav_gap_0", label: "", isSpacer: true },
    { code: "__nav_gap_1", label: "", isSpacer: true },
    { code: "__nav_gap_2", label: "", isSpacer: true },
  ],
  [
    { code: "__arr_gap_l", label: "", isSpacer: true },
    { code: "ArrowUp", label: "↑", zone: "neutral" },
    { code: "__arr_gap_r", label: "", isSpacer: true },
  ],
  [
    { code: "ArrowLeft", label: "←", zone: "neutral" },
    { code: "ArrowDown", label: "↓", zone: "neutral" },
    { code: "ArrowRight", label: "→", zone: "neutral" },
  ],
];

export const ZONE_LEGEND: Array<{ zone: ValdemarKeyZone; labelVi: string; dotClass: string }> = [
  { zone: "left-army", labelVi: "1–4: Quân & Nhóm", dotClass: "bg-sky-400" },
  { zone: "center-tc", labelVi: "5: Nhà chính (Khóa)", dotClass: "bg-amber-400" },
  { zone: "right-prod", labelVi: "6–0: Nhà sản xuất", dotClass: "bg-orange-400" },
  { zone: "top-fkeys", labelVi: "F1–F6: Vĩ mô", dotClass: "bg-violet-400" },
  { zone: "left-ctrl", labelVi: "Cột trái & Ctrl", dotClass: "bg-emerald-400" },
  { zone: "thumb-utility", labelVi: "Ngón cái & Điều hướng", dotClass: "bg-rose-400" },
];

const BASE_KEY_SPEC_MAP: ReadonlyMap<string, KeyboardKeySpec> = new Map(
  [...MAIN_KEYBOARD_ROWS, ...NAV_CLUSTER_ROWS]
    .flat()
    .filter((spec) => !spec.isSpacer)
    .map((spec) => [spec.code, spec])
);

function pickKeySpec(code: string, width: number): KeyboardKeySpec {
  const base = BASE_KEY_SPEC_MAP.get(code);
  if (!base) {
    throw new Error(`Unknown base keyboard key spec: "${code}"`);
  }
  return { ...base, width };
}

function makeSpacer(code: string, width: number): KeyboardKeySpec {
  return { code, label: "", width, isSpacer: true };
}

/**
 * Authentic 11.0u desktop-staggered ANSI gaming zone for Phone Portrait (`ansi-compact`).
 * Every row sums to 11.0u; metadata (label, subLabel, zone, valdemarHint) derives from
 * MAIN_KEYBOARD_ROWS as SSOT.
 */
export const COMPACT_ANSI_MAIN_ROWS: KeyboardKeySpec[][] = [
  // Row 0: Function Row — exact left 11.0u ANSI TKL slice (total = 11.0u)
  [
    pickKeySpec("Escape", 1),
    makeSpacer("__sp_c_f0", 1),
    pickKeySpec("F1", 1),
    pickKeySpec("F2", 1),
    pickKeySpec("F3", 1),
    pickKeySpec("F4", 1),
    makeSpacer("__sp_c_f4", 0.5),
    pickKeySpec("F5", 1),
    pickKeySpec("F6", 1),
    pickKeySpec("F7", 1),
    pickKeySpec("F8", 1),
    makeSpacer("__sp_c_f8", 0.5),
  ],
  // Row 1: Number Row — Digit5 dead center (total = 11.0u)
  [
    pickKeySpec("Backquote", 1),
    pickKeySpec("Digit1", 1),
    pickKeySpec("Digit2", 1),
    pickKeySpec("Digit3", 1),
    pickKeySpec("Digit4", 1),
    pickKeySpec("Digit5", 1),
    pickKeySpec("Digit6", 1),
    pickKeySpec("Digit7", 1),
    pickKeySpec("Digit8", 1),
    pickKeySpec("Digit9", 1),
    pickKeySpec("Digit0", 1),
  ],
  // Row 2: QWERTY (1.35 + 10 × 0.965 = 11.0u)
  [
    pickKeySpec("Tab", 1.35),
    pickKeySpec("KeyQ", 0.965),
    pickKeySpec("KeyW", 0.965),
    pickKeySpec("KeyE", 0.965),
    pickKeySpec("KeyR", 0.965),
    pickKeySpec("KeyT", 0.965),
    pickKeySpec("KeyY", 0.965),
    pickKeySpec("KeyU", 0.965),
    pickKeySpec("KeyI", 0.965),
    pickKeySpec("KeyO", 0.965),
    pickKeySpec("KeyP", 0.965),
  ],
  // Row 3: ASDFG (1.75 + 9 × 1 + 0.25 = 11.0u)
  [
    pickKeySpec("CapsLock", 1.75),
    pickKeySpec("KeyA", 1),
    pickKeySpec("KeyS", 1),
    pickKeySpec("KeyD", 1),
    pickKeySpec("KeyF", 1),
    pickKeySpec("KeyG", 1),
    pickKeySpec("KeyH", 1),
    pickKeySpec("KeyJ", 1),
    pickKeySpec("KeyK", 1),
    pickKeySpec("KeyL", 1),
    makeSpacer("__sp_r3_end", 0.25),
  ],
  // Row 4: ZXCVBNM (2.15 + 9 × 0.9833 ≈ 11.0u)
  [
    pickKeySpec("ShiftLeft", 2.15),
    pickKeySpec("KeyZ", 0.9833),
    pickKeySpec("KeyX", 0.9833),
    pickKeySpec("KeyC", 0.9833),
    pickKeySpec("KeyV", 0.9833),
    pickKeySpec("KeyB", 0.9833),
    pickKeySpec("KeyN", 0.9833),
    pickKeySpec("KeyM", 0.9833),
    pickKeySpec("Comma", 0.9833),
    pickKeySpec("Period", 0.9833),
  ],
  // Row 5: Modifiers, Space & Layer Toggle (1.5 + 1 + 1.25 + 5.0 + 2.25 = 11.0u)
  [
    pickKeySpec("ControlLeft", 1.5),
    pickKeySpec("MetaLeft", 1),
    pickKeySpec("AltLeft", 1.25),
    pickKeySpec("Space", 5.0),
    { code: "__layer_toggle", label: "Phải/Nav", width: 2.25, zone: "neutral" },
  ],
];

/**
 * Authentic 4.0u right-edge ANSI block shown alongside NAV_CLUSTER_ROWS (3.1u)
 * on Layer 2 ("Phải & Nav") of `ansi-compact` so all TKL keys stay reachable.
 */
export const COMPACT_ANSI_RIGHT_ROWS: KeyboardKeySpec[][] = [
  // Row 0 (total = 4.0u)
  [
    pickKeySpec("F9", 1),
    pickKeySpec("F10", 1),
    pickKeySpec("F11", 1),
    pickKeySpec("F12", 1),
  ],
  // Row 1 (total = 4.0u)
  [
    pickKeySpec("Minus", 1),
    pickKeySpec("Equal", 1),
    pickKeySpec("Backspace", 2),
  ],
  // Row 2 (total = 4.0u)
  [
    pickKeySpec("BracketLeft", 1),
    pickKeySpec("BracketRight", 1),
    pickKeySpec("Backslash", 2),
  ],
  // Row 3 (total = 4.0u)
  [
    pickKeySpec("Semicolon", 1),
    pickKeySpec("Quote", 1),
    pickKeySpec("Enter", 2),
  ],
  // Row 4 (total = 4.0u)
  [
    pickKeySpec("Slash", 1),
    pickKeySpec("ShiftRight", 3),
  ],
  // Row 5 (total = 4.0u)
  [
    pickKeySpec("AltRight", 1.33),
    pickKeySpec("ContextMenu", 1.33),
    pickKeySpec("ControlRight", 1.34),
  ],
];

export const COMPACT_MAIN_KEY_CODES: ReadonlySet<string> = new Set(
  COMPACT_ANSI_MAIN_ROWS.flat()
    .filter((spec) => !spec.isSpacer && spec.code !== "__layer_toggle")
    .map((spec) => spec.code)
);

export const TABLET_MAIN_KEY_CODES: ReadonlySet<string> = new Set(
  MAIN_KEYBOARD_ROWS.flat()
    .filter((spec) => !spec.isSpacer)
    .map((spec) => spec.code)
);

export const NAV_CLUSTER_KEY_CODES: ReadonlySet<string> = new Set(
  NAV_CLUSTER_ROWS.flat()
    .filter((spec) => !spec.isSpacer)
    .map((spec) => spec.code)
);

export const COMPACT_SECONDARY_KEY_CODES: ReadonlySet<string> = new Set(
  [...COMPACT_ANSI_RIGHT_ROWS, ...NAV_CLUSTER_ROWS]
    .flat()
    .filter((spec) => !spec.isSpacer)
    .map((spec) => spec.code)
);

const COMPACT_ZONE_LABELS: Readonly<Partial<Record<ValdemarKeyZone, string>>> = {
  "left-army": "1–4 Quân",
  "center-tc": "5 TC",
  "right-prod": "6–0 Nhà",
  "top-fkeys": "F1–F6",
  "left-ctrl": "Ctrl",
  "thumb-utility": "Ngón cái",
};

export const COMPACT_ZONE_LEGEND: Array<{
  zone: ValdemarKeyZone;
  labelVi: string;
  dotClass: string;
}> = ZONE_LEGEND.map((item) => ({
  zone: item.zone,
  labelVi: COMPACT_ZONE_LABELS[item.zone] ?? item.labelVi,
  dotClass: item.dotClass,
}));

export function isKeyOnSecondaryLayer(
  surfaceMode: KeyboardSurfaceKind,
  code: string
): boolean {
  if (!code || surfaceMode === "tkl-desktop") {
    return false;
  }
  if (surfaceMode === "ansi-tablet") {
    return NAV_CLUSTER_KEY_CODES.has(code);
  }
  return !COMPACT_MAIN_KEY_CODES.has(code) && !code.startsWith("Mouse");
}
