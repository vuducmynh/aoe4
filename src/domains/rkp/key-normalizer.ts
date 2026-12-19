import type { BrowserConflictKind, NormalizedKeyCombo } from "./types";

interface TokenSpec {
  code: string;
  label: string;
  shortLabel?: string;
  isMouse?: boolean;
  mouseButton?: number;
}

const KEY_TOKEN_MAP: Record<string, TokenSpec> = {
  // Top symbols & punctuation
  Grave: { code: "Backquote", label: "` (~)", shortLabel: "`" },
  Minus: { code: "Minus", label: "-" },
  Equal: { code: "Equal", label: "=" },
  LBracket: { code: "BracketLeft", label: "[" },
  RBracket: { code: "BracketRight", label: "]" },
  Backslash: { code: "Backslash", label: "\\" },
  Semicolon: { code: "Semicolon", label: ";" },
  Apostrophe: { code: "Quote", label: "'" },
  Comma: { code: "Comma", label: "," },
  Period: { code: "Period", label: "." },
  Slash: { code: "Slash", label: "/" },

  // Navigation & control keys
  Escape: { code: "Escape", label: "Esc" },
  Tab: { code: "Tab", label: "Tab" },
  CapsLock: { code: "CapsLock", label: "Caps Lock", shortLabel: "Caps" },
  Space: { code: "Space", label: "Space", shortLabel: "Space" },
  Enter: { code: "Enter", label: "Enter" },
  Backspace: { code: "Backspace", label: "Backspace", shortLabel: "Bksp" },
  Delete: { code: "Delete", label: "Delete", shortLabel: "Del" },
  Insert: { code: "Insert", label: "Insert", shortLabel: "Ins" },
  Home: { code: "Home", label: "Home" },
  End: { code: "End", label: "End" },
  PageUp: { code: "PageUp", label: "Page Up", shortLabel: "PgUp" },
  PageDown: { code: "PageDown", label: "Page Down", shortLabel: "PgDn" },
  Pause: { code: "Pause", label: "Pause" },

  // Arrows
  Up: { code: "ArrowUp", label: "↑" },
  Down: { code: "ArrowDown", label: "↓" },
  Left: { code: "ArrowLeft", label: "←" },
  Right: { code: "ArrowRight", label: "→" },

  // Standalone modifiers
  Alt: { code: "AltLeft", label: "Alt" },
  Control: { code: "ControlLeft", label: "Ctrl" },
  Shift: { code: "ShiftLeft", label: "Shift" },

  // Numpad operators & enter
  NumpadAdd: { code: "NumpadAdd", label: "Num +", shortLabel: "Num+" },
  NumpadPlus: { code: "NumpadAdd", label: "Num +", shortLabel: "Num+" },
  NumpadSubtract: { code: "NumpadSubtract", label: "Num -", shortLabel: "Num-" },
  NumpadMinus: { code: "NumpadSubtract", label: "Num -", shortLabel: "Num-" },
  NumpadMultiply: { code: "NumpadMultiply", label: "Num *", shortLabel: "Num*" },
  NumpadDivide: { code: "NumpadDivide", label: "Num /", shortLabel: "Num/" },
  NumpadDecimal: { code: "NumpadDecimal", label: "Num .", shortLabel: "Num." },
  NumpadPeriod: { code: "NumpadDecimal", label: "Num .", shortLabel: "Num." },
  NumpadEnter: { code: "NumpadEnter", label: "Num Enter", shortLabel: "Num↵" },

  // Mouse buttons
  MouseX1: {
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
  MouseMiddle: {
    code: "MouseMiddle",
    label: "Chuột giữa",
    shortLabel: "M3",
    isMouse: true,
    mouseButton: 1,
  },
  MouseWheelUp: {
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
};

function resolveMainToken(token: string): TokenSpec {
  if (KEY_TOKEN_MAP[token]) {
    return KEY_TOKEN_MAP[token];
  }
  // Single digit 0-9
  if (/^[0-9]$/.test(token)) {
    return { code: `Digit${token}`, label: token };
  }
  // Numpad 0-9
  if (/^Numpad([0-9])$/.test(token)) {
    const d = token.slice(6);
    return { code: `Numpad${d}`, label: `Num ${d}`, shortLabel: `Num${d}` };
  }
  // Single letter A-Z
  if (/^[A-Za-z]$/.test(token)) {
    const upper = token.toUpperCase();
    return { code: `Key${upper}`, label: upper };
  }
  // Function keys F1-F12
  if (/^F([1-9]|1[0-2])$/.test(token)) {
    return { code: token, label: token };
  }
  return { code: token, label: token };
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
  if (ctrl && (code === "KeyR" || code === "KeyF" || code === "KeyG" || code === "KeyS" || code === "KeyA" || code === "KeyP")) {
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

  const segments = trimmed.split("+").map((s) => s.trim()).filter(Boolean);
  if (segments.length === 0) return null;

  let ctrl = false;
  let shift = false;
  let alt = false;
  let mainSegment = segments[segments.length - 1];

  // If combo is solely a modifier (e.g. "Alt"), treat it as main key
  if (segments.length > 1) {
    for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i].toLowerCase();
      if (seg === "control" || seg === "ctrl") ctrl = true;
      else if (seg === "shift") shift = true;
      else if (seg === "alt") alt = true;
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
    PageUp: "PgUp",
    PageDown: "PgDn",
    NumpadAdd: "Num +",
    NumpadSubtract: "Num -",
    NumpadMultiply: "Num *",
    NumpadDivide: "Num /",
    NumpadDecimal: "Num .",
    NumpadEnter: "Num Enter",
    MouseX1: "Mouse 4",
    MouseX2: "Mouse 5",
    MouseMiddle: "Mouse 3",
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
