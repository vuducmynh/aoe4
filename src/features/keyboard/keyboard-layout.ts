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
  /** Optional Valdemar semantic zone for educational highlighting */
  zone?: ValdemarKeyZone;
  /** Short Vietnamese role annotation shown in Learn mode */
  valdemarHint?: string;
  /** Optional subtle left gap in units (e.g. between Esc and F1, or F4 and F5) */
  gapBefore?: number;
}

export const KEYBOARD_ROWS: KeyboardKeySpec[][] = [
  // Row 0: Function row (75% compact)
  [
    { code: "Escape", label: "Esc", zone: "neutral" },
    { code: "F1", label: "F1", zone: "top-fkeys", valdemarHint: "Nhà quân", gapBefore: 0.4 },
    { code: "F2", label: "F2", zone: "top-fkeys", valdemarHint: "Kinh tế" },
    { code: "F3", label: "F3", zone: "top-fkeys", valdemarHint: "Công nghệ" },
    { code: "F4", label: "F4", zone: "top-fkeys", valdemarHint: "Cột mốc" },
    { code: "F5", label: "F5", zone: "top-fkeys", valdemarHint: "Tu viện", gapBefore: 0.3 },
    { code: "F6", label: "F6", zone: "top-fkeys", valdemarHint: "Thành lũy" },
    { code: "F7", label: "F7", zone: "neutral" },
    { code: "F8", label: "F8", zone: "neutral" },
    { code: "F9", label: "F9", zone: "neutral", gapBefore: 0.3 },
    { code: "F10", label: "F10", zone: "neutral" },
    { code: "F11", label: "F11", zone: "neutral" },
    { code: "F12", label: "F12", zone: "neutral" },
    { code: "Delete", label: "Del", zone: "neutral", gapBefore: 0.3 },
  ],
  // Row 1: Number row (Valdemar Split!)
  [
    { code: "Backquote", label: "`", subLabel: "~", zone: "left-ctrl", valdemarHint: "Dân rỗi" },
    { code: "Digit1", label: "1", zone: "left-army", valdemarHint: "Cận chiến" },
    { code: "Digit2", label: "2", zone: "left-army", valdemarHint: "Tầm xa" },
    { code: "Digit3", label: "3", zone: "left-army", valdemarHint: "Công thành" },
    { code: "Digit4", label: "4", zone: "left-army", valdemarHint: "Kỵ binh" },
    { code: "Digit5", label: "5", zone: "center-tc", valdemarHint: "Nhà chính" },
    { code: "Digit6", label: "6", zone: "right-prod", valdemarHint: "Nhà lính" },
    { code: "Digit7", label: "7", zone: "right-prod", valdemarHint: "Trường bắn" },
    { code: "Digit8", label: "8", zone: "right-prod", valdemarHint: "Chuồng ngựa" },
    { code: "Digit9", label: "9", zone: "right-prod", valdemarHint: "Xưởng CT" },
    { code: "Digit0", label: "0", zone: "right-prod", valdemarHint: "Chợ" },
    { code: "Minus", label: "-", zone: "neutral" },
    { code: "Equal", label: "=", zone: "neutral" },
    { code: "Backspace", label: "Bksp", width: 1.7, zone: "neutral" },
    { code: "Home", label: "Home", width: 1.05, zone: "neutral", gapBefore: 0.25 },
  ],
  // Row 2: QWERTY
  [
    { code: "Tab", label: "Tab", width: 1.45, zone: "left-ctrl", valdemarHint: "Đổi tab" },
    { code: "KeyQ", label: "Q", zone: "grid-core", valdemarHint: "^Hải quân" },
    { code: "KeyW", label: "W", zone: "grid-core", valdemarHint: "^Dân gỗ" },
    { code: "KeyE", label: "E", zone: "grid-core" },
    { code: "KeyR", label: "R", zone: "grid-core" },
    { code: "KeyT", label: "T", zone: "grid-core" },
    { code: "KeyY", label: "Y", zone: "neutral" },
    { code: "KeyU", label: "U", zone: "neutral" },
    { code: "KeyI", label: "I", zone: "neutral" },
    { code: "KeyO", label: "O", zone: "neutral" },
    { code: "KeyP", label: "P", zone: "neutral" },
    { code: "BracketLeft", label: "[", zone: "neutral" },
    { code: "BracketRight", label: "]", zone: "neutral" },
    { code: "Backslash", label: "\\", width: 1.25, zone: "neutral" },
    { code: "PageUp", label: "PgUp", width: 1.05, zone: "neutral", gapBefore: 0.25 },
  ],
  // Row 3: ASDFG
  [
    { code: "CapsLock", label: "Caps", width: 1.7, zone: "left-ctrl", valdemarHint: "Thầy tu" },
    { code: "KeyA", label: "A", zone: "grid-core", valdemarHint: "^Toàn quân" },
    { code: "KeyS", label: "S", zone: "grid-core", valdemarHint: "^Dân đá" },
    { code: "KeyD", label: "D", zone: "grid-core" },
    { code: "KeyF", label: "F", zone: "grid-core", valdemarHint: "^Dân thực" },
    { code: "KeyG", label: "G", zone: "grid-core", valdemarHint: "^Dân vàng" },
    { code: "KeyH", label: "H", zone: "neutral" },
    { code: "KeyJ", label: "J", zone: "neutral" },
    { code: "KeyK", label: "K", zone: "neutral" },
    { code: "KeyL", label: "L", zone: "neutral" },
    { code: "Semicolon", label: ";", zone: "neutral" },
    { code: "Quote", label: "'", zone: "neutral" },
    { code: "Enter", label: "Enter", width: 2.0, zone: "neutral" },
    { code: "PageDown", label: "PgDn", width: 1.05, zone: "thumb-utility", valdemarHint: "Trả dân", gapBefore: 0.25 },
  ],
  // Row 4: ZXCVBNM
  [
    { code: "ShiftLeft", label: "Shift", width: 2.2, zone: "left-ctrl" },
    { code: "KeyZ", label: "Z", zone: "grid-core", valdemarHint: "^Quân rỗi" },
    { code: "KeyX", label: "X", zone: "grid-core" },
    { code: "KeyC", label: "C", zone: "grid-core" },
    { code: "KeyV", label: "V", zone: "grid-core" },
    { code: "KeyB", label: "B", zone: "thumb-utility", valdemarHint: "Hủy 1" },
    { code: "KeyN", label: "N", zone: "thumb-utility", valdemarHint: "Hủy hết" },
    { code: "KeyM", label: "M", zone: "thumb-utility", valdemarHint: "Minimap" },
    { code: "Comma", label: ",", zone: "neutral" },
    { code: "Period", label: ".", zone: "neutral" },
    { code: "Slash", label: "/", zone: "neutral" },
    { code: "ShiftRight", label: "Shift", width: 2.5, zone: "neutral" },
    { code: "End", label: "End", width: 1.05, zone: "neutral", gapBefore: 0.25 },
  ],
  // Row 5: Bottom row
  [
    { code: "ControlLeft", label: "Ctrl", width: 1.35, zone: "left-ctrl" },
    { code: "MetaLeft", label: "Win", width: 1.15, zone: "neutral" },
    { code: "AltLeft", label: "Alt", width: 1.25, zone: "neutral" },
    { code: "Space", label: "Space", width: 6.2, zone: "thumb-utility", valdemarHint: "Nhảy báo động tấn công" },
    { code: "AltRight", label: "Alt", width: 1.15, zone: "neutral" },
    { code: "ControlRight", label: "Ctrl", width: 1.2, zone: "neutral" },
    { code: "ArrowLeft", label: "←", zone: "neutral", gapBefore: 0.25 },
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
  { zone: "thumb-utility", labelVi: "Ngón cái (Space/B/N)", dotClass: "bg-rose-400" },
];
