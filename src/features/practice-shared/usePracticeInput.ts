"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  EMPTY_STICKY_MODIFIERS,
  consumeStickyModifiers,
  getModifierFromCode,
  hasAnyStickyModifier,
  isSafeAppNavKey,
  isUiOverlayOrInputActive,
  preventBrowserDefaultForPractice,
  shouldIgnorePracticeKeyEvent,
  snapshotFromKeyboardEvent,
  snapshotFromMouseEvent,
  toggleStickyModifier,
  type InputSnapshot,
  type ModifierKeyName,
  type StickyModifierState,
} from "@/domains/practice";
import type { NormalizedKeyCombo } from "@/domains/rkp";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";

export interface UsePracticeInputOptions {
  enabled: boolean;
  expectedCombos: NormalizedKeyCombo[];
  onInput: (snapshot: InputSnapshot) => void;
  onArrowRight?: () => void;
  onArrowLeft?: () => void;
  onEnter?: () => void;
  allowEnterWhenDisabled?: boolean;
  captureMouse?: boolean;
}

export interface UsePracticeInputResult {
  pressedCodes: Set<string>;
  stickyModifiers: StickyModifierState;
  clearStickyModifiers: () => void;
  toggleModifier: (mod: ModifierKeyName) => void;
  handleVirtualKeyClick: (
    code: string,
    isMouse?: boolean,
    mouseButton?: number
  ) => void;
}

/**
 * Unified keyboard, mouse side-button, and touch virtual-key input hook
 * with sticky modifier latching for mobile/tablet touch play and safe
 * Desktop browser-conflict escape hatch (Ctrl+W, Ctrl+Tab, Mouse X1/X2).
 */
export function usePracticeInput(
  options: UsePracticeInputOptions
): UsePracticeInputResult {
  const {
    enabled,
    allowEnterWhenDisabled = false,
    captureMouse = true,
  } = options;

  const device = useDeviceProfile();
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(() => new Set());
  const [stickyModifiers, setStickyModifiers] = useState<StickyModifierState>(
    EMPTY_STICKY_MODIFIERS
  );

  const optionsRef = useRef(options);
  optionsRef.current = options;

  const stickyRef = useRef<StickyModifierState>(EMPTY_STICKY_MODIFIERS);
  const inputModalityRef = useRef(device.inputModality);
  inputModalityRef.current = device.inputModality;

  const clearStickyModifiers = useCallback(() => {
    stickyRef.current = EMPTY_STICKY_MODIFIERS;
    setStickyModifiers(EMPTY_STICKY_MODIFIERS);
  }, []);

  const toggleModifier = useCallback((mod: ModifierKeyName) => {
    const next = toggleStickyModifier(stickyRef.current, mod);
    stickyRef.current = next;
    setStickyModifiers(next);
  }, []);

  const hasEnterHandler = Boolean(options.onEnter);

  useEffect(() => {
    if (!enabled) {
      setPressedCodes((prev) => (prev.size === 0 ? prev : new Set()));

      if (!allowEnterWhenDisabled || !hasEnterHandler) {
        return;
      }

      const onDisabledKeyDown = (e: KeyboardEvent) => {
        if (shouldIgnorePracticeKeyEvent(e, [])) return;
        if (isSafeAppNavKey(e, [], "Enter")) {
          e.preventDefault();
          optionsRef.current.onEnter?.();
        }
      };

      window.addEventListener("keydown", onDisabledKeyDown, { capture: true });
      return () => {
        window.removeEventListener("keydown", onDisabledKeyDown, {
          capture: true,
        });
      };
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const opts = optionsRef.current;
      const expected = opts.expectedCombos;

      if (shouldIgnorePracticeKeyEvent(e, expected)) return;

      if (opts.onArrowRight && isSafeAppNavKey(e, expected, "ArrowRight")) {
        e.preventDefault();
        opts.onArrowRight();
        return;
      }

      if (opts.onArrowLeft && isSafeAppNavKey(e, expected, "ArrowLeft")) {
        e.preventDefault();
        opts.onArrowLeft();
        return;
      }

      if (opts.onEnter && isSafeAppNavKey(e, expected, "Enter")) {
        e.preventDefault();
        opts.onEnter();
        return;
      }

      preventBrowserDefaultForPractice(e, expected);
      if (e.repeat) return;

      setPressedCodes((prev) => {
        if (prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });

      if (
        getModifierFromCode(e.code) === null &&
        hasAnyStickyModifier(stickyRef.current)
      ) {
        stickyRef.current = EMPTY_STICKY_MODIFIERS;
        setStickyModifiers(EMPTY_STICKY_MODIFIERS);
      }

      opts.onInput(snapshotFromKeyboardEvent(e));
    };

    const onKeyUp = (e: KeyboardEvent) => {
      setPressedCodes((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    const onBlur = () => {
      setPressedCodes((prev) => (prev.size === 0 ? prev : new Set()));
    };

    const onMouseDown = (e: MouseEvent) => {
      if (isUiOverlayOrInputActive(e.target)) return;
      const snap = snapshotFromMouseEvent(e);
      if (!snap) return;
      e.preventDefault();
      e.stopPropagation();
      optionsRef.current.onInput(snap);
    };

    const onAuxClick = (e: MouseEvent) => {
      if (e.button === 1 || e.button === 3 || e.button === 4) {
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    window.addEventListener("blur", onBlur);
    if (captureMouse) {
      window.addEventListener("mousedown", onMouseDown, { capture: true });
      window.addEventListener("auxclick", onAuxClick, { capture: true });
    }

    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp, { capture: true });
      window.removeEventListener("blur", onBlur);
      if (captureMouse) {
        window.removeEventListener("mousedown", onMouseDown, { capture: true });
        window.removeEventListener("auxclick", onAuxClick, { capture: true });
      }
    };
  }, [enabled, allowEnterWhenDisabled, captureMouse, hasEnterHandler]);

  const handleVirtualKeyClick = useCallback(
    (code: string, isMouse?: boolean, mouseButton?: number) => {
      const opts = optionsRef.current;
      if (!opts.enabled) return;

      const mod = !isMouse ? getModifierFromCode(code) : null;
      if (mod !== null) {
        const next = toggleStickyModifier(stickyRef.current, mod);
        stickyRef.current = next;
        setStickyModifiers(next);
        return;
      }

      // Desktop-only safe escape hatch for browser-reserved combos & side mouse buttons
      if (
        inputModalityRef.current === "keyboard" &&
        !hasAnyStickyModifier(stickyRef.current)
      ) {
        const conflictMatch = opts.expectedCombos.find((combo) => {
          const sameKey = isMouse
            ? combo.isMouse &&
              (mouseButton !== undefined
                ? combo.mouseButton === mouseButton
                : combo.code === code)
            : !combo.isMouse && combo.code === code;
          if (!sameKey) return false;
          return (
            combo.browserConflict === "close-tab" ||
            combo.browserConflict === "switch-tab" ||
            combo.browserConflict === "mouse-nav" ||
            combo.isMouse
          );
        });

        if (conflictMatch) {
          opts.onInput({
            code,
            isMouse: Boolean(isMouse),
            mouseButton: mouseButton ?? conflictMatch.mouseButton,
            ctrl: conflictMatch.ctrl,
            shift: conflictMatch.shift,
            alt: conflictMatch.alt,
            timestamp: Date.now(),
          });
          return;
        }
      }

      // Standard path (and 100% of touch interactions): consume sticky modifiers & reset
      const { snapshot, nextState } = consumeStickyModifiers(stickyRef.current, {
        code,
        isMouse: Boolean(isMouse),
        mouseButton,
      });
      stickyRef.current = nextState;
      setStickyModifiers(nextState);
      opts.onInput(snapshot);
    },
    []
  );

  return {
    pressedCodes,
    stickyModifiers,
    clearStickyModifiers,
    toggleModifier,
    handleVirtualKeyClick,
  };
}
