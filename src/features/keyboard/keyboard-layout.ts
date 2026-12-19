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
    { code: "Backspace", label: "Back", width: 2, zone: "neutral" },
  ],
  // Row 2: QWERTY (total = 15u)
  [
    { code: "Tab", label: "Tab", width: 1.5, zone: "left-ctrl", valdemarHint: "Đổi tab" },
    { code: "KeyQ", label: "Q", width: 1, zone: "grid-core", valdemarHint: "^Hải quân" },
    { code: "KeyW", label: "W", width: 1, zone: "grid-core", valdemarHint: "^Dân gỗ" },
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
    { code: "KeyA", label: "A", width: 1, zone: "grid-core", valdemarHint: "^Toàn quân" },
    { code: "KeyS", label: "S", width: 1, zone: "grid-core", valdemarHint: "^Dân đá" },
    { code: "KeyD", label: "D", width: 1, zone: "grid-core" },
    { code: "KeyF", label: "F", width: 1, zone: "grid-core", valdemarHint: "^Dân thực" },
    { code: "KeyG", label: "G", width: 1, zone: "grid-core", valdemarHint: "^Dân vàng" },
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
    { code: "KeyZ", label: "Z", width: 1, zone: "grid-core", valdemarHint: "^Quân rỗi" },
    { code: "KeyX", label: "X", width: 1, zone: "grid-core" },
    { code: "KeyC", label: "C", width: 1, zone: "grid-core" },
    { code: "KeyV", label: "V", width: 1, zone: "grid-core" },
    { code: "KeyB", label: "B", width: 1, zone: "thumb-utility", valdemarHint: "Hủy 1" },
    { code: "KeyN", label: "N", width: 1, zone: "thumb-utility", valdemarHint: "Hủy hết" },
    { code: "KeyM", label: "M", width: 1, zone: "thumb-utility", valdemarHint: "Minimap" },
    { code: "Comma", label: ",", width: 1, zone: "neutral" },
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
    { code: "PageUp", label: "PgUp", zone: "neutral" },
  ],
  [
    { code: "Delete", label: "Del", zone: "neutral" },
    { code: "End", label: "End", zone: "neutral" },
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
