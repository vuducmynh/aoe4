import type { InputSnapshot } from "./types";

export interface StickyModifierState {
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
}

export type ModifierKeyName = "ctrl" | "shift" | "alt";

export const EMPTY_STICKY_MODIFIERS: StickyModifierState = Object.freeze({
  ctrl: false,
  shift: false,
  alt: false,
});

const CODE_TO_MODIFIER: Record<string, ModifierKeyName> = {
  ControlLeft: "ctrl",
  ControlRight: "ctrl",
  ShiftLeft: "shift",
  ShiftRight: "shift",
  AltLeft: "alt",
  AltRight: "alt",
};

export function getModifierFromCode(code: string): ModifierKeyName | null {
  return CODE_TO_MODIFIER[code] ?? null;
}

export function toggleStickyModifier(
  state: StickyModifierState,
  mod: ModifierKeyName
): StickyModifierState {
  const next = {
    ...state,
    [mod]: !state[mod],
  };
  return !next.ctrl && !next.shift && !next.alt ? EMPTY_STICKY_MODIFIERS : next;
}

export function hasAnyStickyModifier(state: StickyModifierState): boolean {
  return state.ctrl || state.shift || state.alt;
}

/**
 * Applies currently latched sticky modifiers to a tapped key/mouse input and
 * automatically resets sticky modifier state for the next tap.
 */
export function consumeStickyModifiers(
  state: StickyModifierState,
  input: {
    code: string;
    isMouse?: boolean;
    mouseButton?: number;
    timestamp?: number;
  }
): { snapshot: InputSnapshot; nextState: StickyModifierState } {
  const snapshot: InputSnapshot = {
    code: input.code,
    isMouse: Boolean(input.isMouse),
    ...(input.mouseButton !== undefined
      ? { mouseButton: input.mouseButton }
      : {}),
    ctrl: state.ctrl,
    shift: state.shift,
    alt: state.alt,
    timestamp: input.timestamp ?? Date.now(),
  };

  return {
    snapshot,
    nextState: EMPTY_STICKY_MODIFIERS,
  };
}
