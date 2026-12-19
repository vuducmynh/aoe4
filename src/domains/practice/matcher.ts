import { formatCodeForFeedback, type NormalizedKeyCombo } from "@/domains/rkp";
import type { InputSnapshot, MatchResult } from "./types";

const PURE_MODIFIER_CODES = new Set([
  "ControlLeft",
  "ControlRight",
  "ShiftLeft",
  "ShiftRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
]);

/** System / utility keys that should never trigger a false "wrong key" buzz unless explicitly bound. */
const SYSTEM_NON_GAME_CODES = new Set([
  "Escape",
  "ContextMenu",
  "PrintScreen",
  "ScrollLock",
  "NumLock",
  "AudioVolumeUp",
  "AudioVolumeDown",
  "AudioVolumeMute",
  "MediaPlayPause",
  "MediaTrackNext",
  "MediaTrackPrevious",
]);

export const DOUBLE_TAP_WINDOW_MS = 650;

export interface DoubleTapState {
  code: string;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  timestamp: number;
}

function matchesSingleStep(
  input: InputSnapshot,
  target: NormalizedKeyCombo
): boolean {
  if (target.isMouse !== input.isMouse) return false;
  if (target.isMouse) {
    return (
      target.mouseButton === input.mouseButton &&
      target.ctrl === input.ctrl &&
      target.shift === input.shift &&
      target.alt === input.alt
    );
  }
  return (
    target.code === input.code &&
    target.ctrl === input.ctrl &&
    target.shift === input.shift &&
    target.alt === input.alt
  );
}

function findMissingModifiers(
  input: InputSnapshot,
  acceptedCombos: NormalizedKeyCombo[]
): ("Ctrl" | "Shift" | "Alt")[] | undefined {
  let best: ("Ctrl" | "Shift" | "Alt")[] | undefined;

  for (const combo of acceptedCombos) {
    const sameMainKey =
      combo.isMouse === input.isMouse &&
      (combo.isMouse
        ? combo.mouseButton === input.mouseButton
        : combo.code === input.code);

    if (!sameMainKey) continue;

    const missing: ("Ctrl" | "Shift" | "Alt")[] = [];
    if (combo.ctrl && !input.ctrl) missing.push("Ctrl");
    if (combo.shift && !input.shift) missing.push("Shift");
    if (combo.alt && !input.alt) missing.push("Alt");

    if (missing.length > 0 && (!best || missing.length < best.length)) {
      best = missing;
    }
  }

  return best;
}

/**
 * Pure, deterministic input matcher supporting physical KeyboardEvent.code (immune to
 * Vietnamese Unikey/IME & CapsLock!), modifiers, double-tap sequences, alternate bindings,
 * and Mouse X1/X2 side buttons.
 */
export function evaluatePracticeInput(params: {
  input: InputSnapshot;
  acceptedCombos: NormalizedKeyCombo[];
  pendingDoubleTap: DoubleTapState | null;
}): { result: MatchResult; nextDoubleTap: DoubleTapState | null } {
  const { input, acceptedCombos, pendingDoubleTap } = params;

  // Never penalize holding down standalone Ctrl / Shift / Alt / Meta
  if (!input.isMouse && PURE_MODIFIER_CODES.has(input.code)) {
    return { result: { status: "ignore" }, nextDoubleTap: pendingDoubleTap };
  }

  // Ignore non-game system keys (Escape, PrintScreen, Volume, etc.) unless expected
  if (
    !input.isMouse &&
    SYSTEM_NON_GAME_CODES.has(input.code) &&
    !acceptedCombos.some((c) => !c.isMouse && c.code === input.code)
  ) {
    return { result: { status: "ignore" }, nextDoubleTap: pendingDoubleTap };
  }

  // First check direct single-tap targets
  for (const combo of acceptedCombos) {
    if (!combo.doubleTap && matchesSingleStep(input, combo)) {
      return {
        result: { status: "correct", matchedCombo: combo },
        nextDoubleTap: null,
      };
    }
  }

  // Next check double-tap targets
  const matchingDoubleTap = acceptedCombos.find(
    (combo) => combo.doubleTap && matchesSingleStep(input, combo)
  );

  if (matchingDoubleTap) {
    const isValidSecondTap =
      pendingDoubleTap !== null &&
      pendingDoubleTap.code === input.code &&
      pendingDoubleTap.ctrl === input.ctrl &&
      pendingDoubleTap.shift === input.shift &&
      pendingDoubleTap.alt === input.alt &&
      input.timestamp - pendingDoubleTap.timestamp <= DOUBLE_TAP_WINDOW_MS;

    if (isValidSecondTap) {
      return {
        result: { status: "correct", matchedCombo: matchingDoubleTap },
        nextDoubleTap: null,
      };
    }

    return {
      result: { status: "awaiting-double-tap", code: input.code },
      nextDoubleTap: {
        code: input.code,
        ctrl: input.ctrl,
        shift: input.shift,
        alt: input.alt,
        timestamp: input.timestamp,
      },
    };
  }

  // Wrong input
  const pressedLabel = formatCodeForFeedback({
    code: input.code,
    ctrl: input.ctrl,
    shift: input.shift,
    alt: input.alt,
  });
  const missingModifiers = findMissingModifiers(input, acceptedCombos);

  return {
    result: {
      status: "wrong",
      pressedLabel,
      pressedCode: input.code,
      ...(missingModifiers ? { missingModifiers } : {}),
    },
    nextDoubleTap: null,
  };
}

export function snapshotFromKeyboardEvent(e: KeyboardEvent): InputSnapshot {
  return {
    code: e.code,
    isMouse: false,
    ctrl: e.ctrlKey,
    shift: e.shiftKey,
    alt: e.altKey,
    timestamp: Date.now(),
  };
}

export function snapshotFromMouseEvent(e: MouseEvent): InputSnapshot | null {
  // Only capture middle (1), Mouse 4 / X1 (3), Mouse 5 / X2 (4)
  const codeByButton: Record<number, string> = {
    1: "MouseMiddle",
    3: "MouseX1",
    4: "MouseX2",
  };
  const code = codeByButton[e.button];
  if (!code) return null;
  return {
    code,
    isMouse: true,
    mouseButton: e.button,
    ctrl: e.ctrlKey,
    shift: e.shiftKey,
    alt: e.altKey,
    timestamp: Date.now(),
  };
}
