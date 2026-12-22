import type { BrowserConflictKind, NormalizedKeyCombo } from "./types";

interface TokenSpec {
  code: string;
  label: string;
  shortLabel?: string;
  isMouse?: boolean;
  mouseButton?: number;
  isUnknown?: boolean;
}

const KEY_TOKEN_MAP: Record<string, TokenSpec> = {
  // Top symbols & punctuation (including Relic / DirectInput / Windows VK aliases)
  Grave: { code: "Backquote", label: "` (~)", shortLabel: "`" },
  Tilde: { code: "Backquote", label: "` (~)", shortLabel: "`" },
  Oem3: { code: "Backquote", label: "` (~)", shortLabel: "`" },
  OemTilde: { code: "Backquote", label: "` (~)", shortLabel: "`" },
  Backquote: { code: "Backquote", label: "` (~)", shortLabel: "`" },
  AccentGrave: { code: "Backquote", label: "` (~)", shortLabel: "`" },

  Minus: { code: "Minus", label: "-" },
  OemMinus: { code: "Minus", label: "-" },
  Hyphen: { code: "Minus", label: "-" },

  Equal: { code: "Equal", label: "=" },
  Equals: { code: "Equal", label: "=" },
  Plus: { code: "Equal", label: "=" },
  OemPlus: { code: "Equal", label: "=" },

  LBracket: { code: "BracketLeft", label: "[" },
  LeftBracket: { code: "BracketLeft", label: "[" },
  BracketLeft: { code: "BracketLeft", label: "[" },
  Oem4: { code: "BracketLeft", label: "[" },
  OemOpenBrackets: { code: "BracketLeft", label: "[" },

  RBracket: { code: "BracketRight", label: "]" },
  RightBracket: { code: "BracketRight", label: "]" },
  BracketRight: { code: "BracketRight", label: "]" },
  Oem6: { code: "BracketRight", label: "]" },
  OemCloseBrackets: { code: "BracketRight", label: "]" },

  Backslash: { code: "Backslash", label: "\\" },
  Oem5: { code: "Backslash", label: "\\" },
  OemPipe: { code: "Backslash", label: "\\" },
  Oem102: { code: "Backslash", label: "\\" },

  Semicolon: { code: "Semicolon", label: ";" },
  Oem1: { code: "Semicolon", label: ";" },
  OemSemicolon: { code: "Semicolon", label: ";" },

  Apostrophe: { code: "Quote", label: "'" },
  Quote: { code: "Quote", label: "'" },
  Oem7: { code: "Quote", label: "'" },
  OemQuotes: { code: "Quote", label: "'" },

  Comma: { code: "Comma", label: "," },
  OemComma: { code: "Comma", label: "," },

  Period: { code: "Period", label: "." },
  Dot: { code: "Period", label: "." },
  OemPeriod: { code: "Period", label: "." },

  Slash: { code: "Slash", label: "/" },
  ForwardSlash: { code: "Slash", label: "/" },
  Oem2: { code: "Slash", label: "/" },
  OemQuestion: { code: "Slash", label: "/" },

  // Navigation & control keys
  Escape: { code: "Escape", label: "Esc" },
  Esc: { code: "Escape", label: "Esc" },
  Tab: { code: "Tab", label: "Tab" },
  CapsLock: { code: "CapsLock", label: "Caps Lock", shortLabel: "Caps" },
  Capital: { code: "CapsLock", label: "Caps Lock", shortLabel: "Caps" },
  Caps: { code: "CapsLock", label: "Caps Lock", shortLabel: "Caps" },
  Space: { code: "Space", label: "Space", shortLabel: "Space" },
  Spacebar: { code: "Space", label: "Space", shortLabel: "Space" },
  Enter: { code: "Enter", label: "Enter" },
  Return: { code: "Enter", label: "Enter" },
  Backspace: { code: "Backspace", label: "Backspace", shortLabel: "Bksp" },
  Back: { code: "Backspace", label: "Backspace", shortLabel: "Bksp" },
  Delete: { code: "Delete", label: "Delete", shortLabel: "Del" },
  Del: { code: "Delete", label: "Delete", shortLabel: "Del" },
  Insert: { code: "Insert", label: "Insert", shortLabel: "Ins" },
  Ins: { code: "Insert", label: "Insert", shortLabel: "Ins" },
  Home: { code: "Home", label: "Home" },
  End: { code: "End", label: "End" },
  PageUp: { code: "PageUp", label: "Page Up", shortLabel: "PgUp" },
  Prior: { code: "PageUp", label: "Page Up", shortLabel: "PgUp" },
  PgUp: { code: "PageUp", label: "Page Up", shortLabel: "PgUp" },
  PageDown: { code: "PageDown", label: "Page Down", shortLabel: "PgDn" },
  Next: { code: "PageDown", label: "Page Down", shortLabel: "PgDn" },
  PgDn: { code: "PageDown", label: "Page Down", shortLabel: "PgDn" },
  PrintScreen: { code: "PrintScreen", label: "Print Screen", shortLabel: "PrtSc" },
  Snapshot: { code: "PrintScreen", label: "Print Screen", shortLabel: "PrtSc" },
  PrtSc: { code: "PrintScreen", label: "Print Screen", shortLabel: "PrtSc" },
  Print: { code: "PrintScreen", label: "Print Screen", shortLabel: "PrtSc" },
  ScrollLock: { code: "ScrollLock", label: "Scroll Lock", shortLabel: "ScrLk" },
  Scroll: { code: "ScrollLock", label: "Scroll Lock", shortLabel: "ScrLk" },
  ScrLk: { code: "ScrollLock", label: "Scroll Lock", shortLabel: "ScrLk" },
  Pause: { code: "Pause", label: "Pause" },
  Break: { code: "Pause", label: "Pause" },
  PauseBreak: { code: "Pause", label: "Pause" },
  NumLock: { code: "NumLock", label: "Num Lock", shortLabel: "NumLk" },

  // Arrows
  Up: { code: "ArrowUp", label: "↑" },
  ArrowUp: { code: "ArrowUp", label: "↑" },
  UpArrow: { code: "ArrowUp", label: "↑" },
  Down: { code: "ArrowDown", label: "↓" },
  ArrowDown: { code: "ArrowDown", label: "↓" },
  DownArrow: { code: "ArrowDown", label: "↓" },
  Left: { code: "ArrowLeft", label: "←" },
  ArrowLeft: { code: "ArrowLeft", label: "←" },
  LeftArrow: { code: "ArrowLeft", label: "←" },
  Right: { code: "ArrowRight", label: "→" },
  ArrowRight: { code: "ArrowRight", label: "→" },
  RightArrow: { code: "ArrowRight", label: "→" },

  // Standalone modifiers
  Alt: { code: "AltLeft", label: "Alt" },
  LAlt: { code: "AltLeft", label: "Alt" },
  LeftAlt: { code: "AltLeft", label: "Alt" },
  LMenu: { code: "AltLeft", label: "Alt" },
  Menu: { code: "AltLeft", label: "Alt" },
  RAlt: { code: "AltRight", label: "Alt" },
  RightAlt: { code: "AltRight", label: "Alt" },
  RMenu: { code: "AltRight", label: "Alt" },
  AltGr: { code: "AltRight", label: "Alt" },

  Control: { code: "ControlLeft", label: "Ctrl" },
  Ctrl: { code: "ControlLeft", label: "Ctrl" },
  LControl: { code: "ControlLeft", label: "Ctrl" },
  LCtrl: { code: "ControlLeft", label: "Ctrl" },
  LeftControl: { code: "ControlLeft", label: "Ctrl" },
  RControl: { code: "ControlRight", label: "Ctrl" },
  RCtrl: { code: "ControlRight", label: "Ctrl" },
  RightControl: { code: "ControlRight", label: "Ctrl" },

  Shift: { code: "ShiftLeft", label: "Shift" },
  LShift: { code: "ShiftLeft", label: "Shift" },
  LeftShift: { code: "ShiftLeft", label: "Shift" },
  RShift: { code: "ShiftRight", label: "Shift" },
  RightShift: { code: "ShiftRight", label: "Shift" },

  // Numpad operators & enter (including Windows VK names Add/Subtract/Multiply/Divide/Decimal)
  NumpadAdd: { code: "NumpadAdd", label: "Num +", shortLabel: "Num+" },
  NumpadPlus: { code: "NumpadAdd", label: "Num +", shortLabel: "Num+" },
  Add: { code: "NumpadAdd", label: "Num +", shortLabel: "Num+" },
  NumpadSubtract: { code: "NumpadSubtract", label: "Num -", shortLabel: "Num-" },
  NumpadMinus: { code: "NumpadSubtract", label: "Num -", shortLabel: "Num-" },
  Subtract: { code: "NumpadSubtract", label: "Num -", shortLabel: "Num-" },
  NumpadMultiply: { code: "NumpadMultiply", label: "Num *", shortLabel: "Num*" },
  Multiply: { code: "NumpadMultiply", label: "Num *", shortLabel: "Num*" },
  NumpadDivide: { code: "NumpadDivide", label: "Num /", shortLabel: "Num/" },
  Divide: { code: "NumpadDivide", label: "Num /", shortLabel: "Num/" },
  NumpadDecimal: { code: "NumpadDecimal", label: "Num .", shortLabel: "Num." },
  NumpadPeriod: { code: "NumpadDecimal", label: "Num .", shortLabel: "Num." },
  Decimal: { code: "NumpadDecimal", label: "Num .", shortLabel: "Num." },
  NumpadEnter: { code: "NumpadEnter", label: "Num Enter", shortLabel: "Num↵" },
  NumpadReturn: { code: "NumpadEnter", label: "Num Enter", shortLabel: "Num↵" },

  // Mouse buttons
  MouseX1: {
    code: "MouseX1",
    label: "Mouse 4 (Hông dưới)",
    shortLabel: "M4",
    isMouse: true,
    mouseButton: 3,
  },
  MouseButton4: {
    code: "MouseX1",
    label: "Mouse 4 (Hông dưới)",
    shortLabel: "M4",
    isMouse: true,
    mouseButton: 3,
  },
  Mouse4: {
    code: "MouseX1",
    label: "Mouse 4 (Hông dưới)",
    shortLabel: "M4",
    isMouse: true,
    mouseButton: 3,
  },
  XButton1: {
    code: "MouseX1",
    label: "Mouse 4 (Hông dưới)",
    shortLabel: "M4",
    isMouse: true,
    mouseButton: 3,
  },
  MB4: {
    code: "MouseX1",
    label: "Mouse 4 (Hông dưới)",
    shortLabel: "M4",
    isMouse: true,
    mouseButton: 3,
  },
  MouseX2: {
    code: "MouseX2",
    label: "Mouse 5 (Hông trên)",
    shortLabel: "M5",
    isMouse: true,
    mouseButton: 4,
  },
  MouseButton5: {
    code: "MouseX2",
    label: "Mouse 5 (Hông trên)",
    shortLabel: "M5",
    isMouse: true,
    mouseButton: 4,
  },
  Mouse5: {
    code: "MouseX2",
    label: "Mouse 5 (Hông trên)",
    shortLabel: "M5",
    isMouse: true,
    mouseButton: 4,
  },
  XButton2: {
    code: "MouseX2",
    label: "Mouse 5 (Hông trên)",
    shortLabel: "M5",
    isMouse: true,
    mouseButton: 4,
  },
  MB5: {
    code: "MouseX2",
    label: "Mouse 5 (Hông trên)",
    shortLabel: "M5",
    isMouse: true,
    mouseButton: 4,
  },
  MouseMiddle: {
    code: "MouseMiddle",
    label: "Chuột giữa",
    shortLabel: "M3",
    isMouse: true,
    mouseButton: 1,
  },
  MouseButton3: {
    code: "MouseMiddle",
    label: "Chuột giữa",
    shortLabel: "M3",
    isMouse: true,
    mouseButton: 1,
  },
  Mouse3: {
    code: "MouseMiddle",
    label: "Chuột giữa",
    shortLabel: "M3",
    isMouse: true,
    mouseButton: 1,
  },
  MiddleMouse: {
    code: "MouseMiddle",
    label: "Chuột giữa",
    shortLabel: "M3",
    isMouse: true,
    mouseButton: 1,
  },
  MButton: {
    code: "MouseMiddle",
    label: "Chuột giữa",
    shortLabel: "M3",
    isMouse: true,
    mouseButton: 1,
  },
  MouseLeft: {
    code: "MouseLeft",
    label: "Chuột trái",
    shortLabel: "M1",
    isMouse: true,
    mouseButton: 0,
  },
  MouseButton1: {
    code: "MouseLeft",
    label: "Chuột trái",
    shortLabel: "M1",
    isMouse: true,
    mouseButton: 0,
  },
  LButton: {
    code: "MouseLeft",
    label: "Chuột trái",
    shortLabel: "M1",
    isMouse: true,
    mouseButton: 0,
  },
  MouseRight: {
    code: "MouseRight",
    label: "Chuột phải",
    shortLabel: "M2",
    isMouse: true,
    mouseButton: 2,
  },
  MouseButton2: {
    code: "MouseRight",
    label: "Chuột phải",
    shortLabel: "M2",
    isMouse: true,
    mouseButton: 2,
  },
  RButton: {
    code: "MouseRight",
    label: "Chuột phải",
    shortLabel: "M2",
    isMouse: true,
    mouseButton: 2,
  },
  MouseWheelUp: {
    code: "MouseWheelUp",
    label: "Cuộn lên",
    shortLabel: "Scroll↑",
    isMouse: true,
  },
  WheelUp: {
    code: "MouseWheelUp",
    label: "Cuộn lên",
    shortLabel: "Scroll↑",
    isMouse: true,
  },
  MouseWheelDown: {
    code: "MouseWheelDown",
    label: "Cuộn xuống",
    shortLabel: "Scroll↓",
    isMouse: true,
  },
  WheelDown: {
    code: "MouseWheelDown",
    label: "Cuộn xuống",
    shortLabel: "Scroll↓",
    isMouse: true,
  },
};

const LOWER_KEY_TOKEN_MAP: Record<string, TokenSpec> = Object.fromEntries(
  Object.entries(KEY_TOKEN_MAP).map(([k, v]) => [k.toLowerCase(), v])
);

const MODIFIER_PREFIX_MAP: Record<string, "ctrl" | "shift" | "alt"> = {
  control: "ctrl",
  ctrl: "ctrl",
  lcontrol: "ctrl",
  rcontrol: "ctrl",
  leftcontrol: "ctrl",
  rightcontrol: "ctrl",
  lctrl: "ctrl",
  rctrl: "ctrl",
  shift: "shift",
  lshift: "shift",
  rshift: "shift",
  leftshift: "shift",
  rightshift: "shift",
  alt: "alt",
  lalt: "alt",
  ralt: "alt",
  leftalt: "alt",
  rightalt: "alt",
  menu: "alt",
  lmenu: "alt",
  rmenu: "alt",
};

function resolveMainToken(token: string): TokenSpec {
  const exact = KEY_TOKEN_MAP[token];
  if (exact) {
    return exact;
  }
  const lowered = LOWER_KEY_TOKEN_MAP[token.toLowerCase()];
  if (lowered) {
    return lowered;
  }
  // Single digit 0-9 or Digit0..9
  const digitMatch = /^(?:Digit)?([0-9])$/i.exec(token);
  if (digitMatch) {
    const d = digitMatch[1];
    return { code: `Digit${d}`, label: d };
  }
  // Numpad 0-9 (Numpad0..9, NumPad0..9, Num0..9)
  const numpadMatch = /^Num(?:pad)?([0-9])$/i.exec(token);
  if (numpadMatch) {
    const d = numpadMatch[1];
    return { code: `Numpad${d}`, label: `Num ${d}`, shortLabel: `Num${d}` };
  }
  // Single letter A-Z or KeyA..KeyZ
  const letterMatch = /^(?:Key)?([A-Za-z])$/i.exec(token);
  if (letterMatch) {
    const upper = letterMatch[1].toUpperCase();
    return { code: `Key${upper}`, label: upper };
  }
  // Function keys F1-F24
  const fnMatch = /^F([1-9]|1[0-9]|2[0-4])$/i.exec(token);
  if (fnMatch) {
    const fnLabel = `F${fnMatch[1]}`;
    return { code: fnLabel, label: fnLabel };
  }
  return { code: token, label: token, isUnknown: true };
}

/**
 * Returns true if the single raw AOE4 key token is recognized by the normalizer.
 */
export function isRecognizedAoe4KeyToken(token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed) return false;
  return !resolveMainToken(trimmed).isUnknown;
}

function detectBrowserConflict(
  code: string,
  ctrl: boolean,
  shift: boolean,
  alt: boolean,
  isMouse: boolean
): BrowserConflictKind | undefined {
  if (isMouse && (code === "MouseX1" || code === "MouseX2")) {
    return "mouse-nav";
  }
  if (ctrl && !alt && (code === "KeyW" || code === "KeyT" || code === "KeyN")) {
    return "close-tab";
  }
  if (ctrl && code === "Tab") {
    return "switch-tab";
  }
  if (
    ctrl &&
    (code === "KeyR" ||
      code === "KeyD" ||
      code === "KeyF" ||
      code === "KeyG" ||
      code === "KeyS" ||
      code === "KeyA" ||
      code === "KeyP")
  ) {
    return "browser-shortcut";
  }
  if (/^F([1-9]|1[0-2])$/.test(code) && !shift && !alt) {
    return "function-key";
  }
  if (code === "Escape") {
    return "escape";
  }
  return undefined;
}

export function buildSignature(params: {
  code: string;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  doubleTap: boolean;
}): string {
  const parts: string[] = [];
  if (params.ctrl) parts.push("ctrl");
  if (params.shift) parts.push("shift");
  if (params.alt) parts.push("alt");
  parts.push(params.code);
  const base = parts.join("+");
  return params.doubleTap ? `${base}:x2` : base;
}

export function normalizeAoe4Combo(
  rawCombo: string,
  repeatCount = -1
): NormalizedKeyCombo | null {
  const trimmed = rawCombo.trim();
  if (!trimmed) return null;

  const segments = trimmed
    .split("+")
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length === 0) return null;

  let ctrl = false;
  let shift = false;
  let alt = false;
  let unknownModifier: string | undefined;
  let mainSegment = segments[segments.length - 1];

  // If combo is solely a modifier (e.g. "Alt" or "LAlt"), treat it as main key
  if (segments.length > 1) {
    for (let i = 0; i < segments.length - 1; i++) {
      const mod = MODIFIER_PREFIX_MAP[segments[i].toLowerCase()];
      if (mod === "ctrl") ctrl = true;
      else if (mod === "shift") shift = true;
      else if (mod === "alt") alt = true;
      else if (!unknownModifier) unknownModifier = segments[i];
    }
    mainSegment = segments[segments.length - 1];
  }

  const spec = resolveMainToken(mainSegment);
  const doubleTap = repeatCount >= 1;
  const signature = buildSignature({
    code: spec.code,
    ctrl,
    shift,
    alt,
    doubleTap,
  });

  const tokens: string[] = [];
  if (ctrl) tokens.push("Ctrl");
  if (shift) tokens.push("Shift");
  if (alt) tokens.push("Alt");
  tokens.push(spec.shortLabel ?? spec.label);
  if (doubleTap) tokens.push("×2");

  const labelParts: string[] = [];
  if (ctrl) labelParts.push("Ctrl");
  if (shift) labelParts.push("Shift");
  if (alt) labelParts.push("Alt");
  labelParts.push(spec.label);
  const displayLabel = doubleTap
    ? `${labelParts.join(" + ")} (Bấm đúp)`
    : labelParts.join(" + ");

  const shortParts: string[] = [];
  if (ctrl) shortParts.push("Ctrl");
  if (shift) shortParts.push("Shift");
  if (alt) shortParts.push("Alt");
  shortParts.push(spec.shortLabel ?? spec.label);
  const shortLabel = doubleTap ? `${shortParts.join("+")} ×2` : shortParts.join("+");

  const unknownToken = spec.isUnknown ? mainSegment : unknownModifier;
  const isUnknownToken = Boolean(unknownToken);

  return {
    raw: trimmed,
    code: spec.code,
    isMouse: Boolean(spec.isMouse),
    mouseButton: spec.mouseButton,
    ctrl,
    shift,
    alt,
    doubleTap,
    signature,
    tokens,
    displayLabel,
    shortLabel,
    browserConflict: detectBrowserConflict(
      spec.code,
      ctrl,
      shift,
      alt,
      Boolean(spec.isMouse)
    ),
    ...(isUnknownToken ? { isUnknownToken: true, unknownToken } : {}),
  };
}

/**
 * Helper to create a NormalizedKeyCombo directly from a keyboard code (for virtual grid keys).
 */
export function createComboFromSpec(
  rawCombo: string,
  doubleTap = false
): NormalizedKeyCombo {
  const parsed = normalizeAoe4Combo(rawCombo, doubleTap ? 1 : -1);
  if (!parsed) {
    throw new Error(`Invalid combo spec: ${rawCombo}`);
  }
  return parsed;
}

/**
 * Extracts the primary non-modifier display token from a NormalizedKeyCombo
 * (e.g. "Ctrl + F" -> "F", "5 ×2" -> "5", standalone "Alt" -> "Alt").
 */
export function getMainKeyToken(combo?: NormalizedKeyCombo | null): string {
  if (!combo) return "";
  const nonMods = combo.tokens.filter(
    (t) => t !== "Ctrl" && t !== "Shift" && t !== "Alt" && t !== "×2"
  );
  return nonMods[nonMods.length - 1] ?? combo.shortLabel;
}

/**
 * Map a browser KeyboardEvent.code (or mouse code) into a clean keycap label for wrong-key feedback.
 */
export function formatCodeForFeedback(params: {
  code: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  doubleTap?: boolean;
}): string {
  const codeLabels: Record<string, string> = {
    Backquote: "`",
    BracketLeft: "[",
    BracketRight: "]",
    Backslash: "\\",
    Semicolon: ";",
    Quote: "'",
    Comma: ",",
    Period: ".",
    Slash: "/",
    Minus: "-",
    Equal: "=",
    Space: "Space",
    CapsLock: "Caps",
    Tab: "Tab",
    Escape: "Esc",
    Backspace: "Bksp",
    Delete: "Del",
    Insert: "Ins",
    Enter: "Enter",
    Home: "Home",
    End: "End",
    PageUp: "PgUp",
    PageDown: "PgDn",
    PrintScreen: "PrtSc",
    ScrollLock: "ScrLk",
    Pause: "Pause",
    NumLock: "NumLk",
    NumpadAdd: "Num +",
    NumpadSubtract: "Num -",
    NumpadMultiply: "Num *",
    NumpadDivide: "Num /",
    NumpadDecimal: "Num .",
    NumpadEnter: "Num Enter",
    MouseX1: "Mouse 4",
    MouseX2: "Mouse 5",
    MouseMiddle: "Mouse 3",
    MouseLeft: "Mouse 1",
    MouseRight: "Mouse 2",
    MouseWheelUp: "Scroll↑",
    MouseWheelDown: "Scroll↓",
  };
  let keyLabel = codeLabels[params.code];
  if (!keyLabel) {
    if (params.code.startsWith("Key")) keyLabel = params.code.slice(3);
    else if (params.code.startsWith("Digit")) keyLabel = params.code.slice(5);
    else if (params.code.startsWith("Numpad")) keyLabel = `Num ${params.code.slice(6)}`;
    else if (params.code.startsWith("Arrow")) keyLabel = params.code.slice(5);
    else keyLabel = params.code;
  }

  const parts: string[] = [];
  if (params.ctrl) parts.push("Ctrl");
  if (params.shift) parts.push("Shift");
  if (params.alt) parts.push("Alt");
  parts.push(keyLabel);
  return params.doubleTap ? `${parts.join("+")} ×2` : parts.join("+");
}
