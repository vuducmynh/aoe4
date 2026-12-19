"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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
import { getDeviceSnapshot } from "@/features/device/useDeviceProfile";
import { clearAllPressedKeys, setKeyPressed } from "./pressed-keys-store";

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
  stickyModifiers: StickyModifierState;
  clearStickyModifiers: () => void;
  toggleModifier: (mod: ModifierKeyName) => void;
  handleVirtualKeyClick: (
    code: string,
    isMouse?: boolean,
    mouseButton?: number
  ) => void;
}

const MAC_CAPSLOCK_FALLBACK_WINDOW_MS = 250;

/**
 * Unified keyboard, mouse side-button, and touch virtual-key input hook
 * with fine-grained pressed-key store updates, sticky modifier latching,
 * standalone modifier target support, macOS CapsLock recovery, and safe
 * Desktop browser-conflict escape hatch.
 */
export function usePracticeInput(
  options: UsePracticeInputOptions
): UsePracticeInputResult {
  const {
    enabled,
    allowEnterWhenDisabled = false,
    captureMouse = true,
  } = options;

  const [stickyModifiers, setStickyModifiers] = useState<StickyModifierState>(
    EMPTY_STICKY_MODIFIERS
  );

  const optionsRef = useRef(options);
  const stickyRef = useRef<StickyModifierState>(EMPTY_STICKY_MODIFIERS);
  const lastCapsLockDownAtRef = useRef<number>(0);

  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  const clearStickyModifiers = useCallback(() => {
    if (!hasAnyStickyModifier(stickyRef.current)) return;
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
      clearAllPressedKeys();

      if (!allowEnterWhenDisabled || !hasEnterHandler) {
        return;
      }

      const onDisabledKeyDown = (e: KeyboardEvent) => {
        if (!e.code || e.code === "Unidentified") return;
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
      if (!e.code || e.code === "Unidentified") return;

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

      preventBrowserDefaultForPractice(e, expected, true);
      if (e.repeat) return;

      if (e.code === "CapsLock") {
        lastCapsLockDownAtRef.current = performance.now();
      }

      setKeyPressed(e.code, true);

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
      if (!e.code || e.code === "Unidentified") return;

      setKeyPressed(e.code, false);

      // macOS CapsLock OFF emits only `keyup` without a preceding `keydown`
      if (e.code === "CapsLock") {
        const now = performance.now();
        if (now - lastCapsLockDownAtRef.current > MAC_CAPSLOCK_FALLBACK_WINDOW_MS) {
          lastCapsLockDownAtRef.current = 0;
          const opts = optionsRef.current;
          if (!shouldIgnorePracticeKeyEvent(e, opts.expectedCombos)) {
            if (hasAnyStickyModifier(stickyRef.current)) {
              stickyRef.current = EMPTY_STICKY_MODIFIERS;
              setStickyModifiers(EMPTY_STICKY_MODIFIERS);
            }
            opts.onInput(snapshotFromKeyboardEvent(e));
          }
        }
      }
    };

    const onBlur = () => {
      clearAllPressedKeys();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        clearAllPressedKeys();
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (isUiOverlayOrInputActive(e.target)) return;
      const snap = snapshotFromMouseEvent(e);
      if (!snap) return;
      e.preventDefault();
      e.stopPropagation();
      optionsRef.current.onInput(snap);
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 3 || e.button === 4) {
        e.preventDefault();
      }
    };

    const onAuxClick = (e: MouseEvent) => {
      if (e.button === 1 || e.button === 3 || e.button === 4) {
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibilityChange);
    if (captureMouse) {
      window.addEventListener("mousedown", onMouseDown, { capture: true });
      window.addEventListener("mouseup", onMouseUp, { capture: true });
      window.addEventListener("auxclick", onAuxClick, { capture: true });
    }

    return () => {
      clearAllPressedKeys();
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp, { capture: true });
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (captureMouse) {
        window.removeEventListener("mousedown", onMouseDown, { capture: true });
        window.removeEventListener("mouseup", onMouseUp, { capture: true });
        window.removeEventListener("auxclick", onAuxClick, { capture: true });
      }
    };
  }, [enabled, allowEnterWhenDisabled, captureMouse, hasEnterHandler]);

  const handleVirtualKeyClick = useCallback(
    (code: string, isMouse?: boolean, mouseButton?: number) => {
      const opts = optionsRef.current;
      if (!opts.enabled || !code || code === "Unidentified") return;

      const mod = !isMouse ? getModifierFromCode(code) : null;
      if (mod !== null) {
        // Standalone modifier target (e.g. orbit = "Alt"): submit directly instead of latching
        const standaloneModTarget = !hasAnyStickyModifier(stickyRef.current)
          ? opts.expectedCombos.find(
              (combo) =>
                !combo.isMouse &&
                getModifierFromCode(combo.code) === mod &&
                (mod === "ctrl" || !combo.ctrl) &&
                (mod === "shift" || !combo.shift) &&
                (mod === "alt" || !combo.alt)
            )
          : undefined;

        if (standaloneModTarget) {
          opts.onInput({
            code: standaloneModTarget.code,
            isMouse: false,
            ctrl: standaloneModTarget.ctrl,
            shift: standaloneModTarget.shift,
            alt: standaloneModTarget.alt,
            timestamp: Date.now(),
          });
          return;
        }

        const next = toggleStickyModifier(stickyRef.current, mod);
        stickyRef.current = next;
        setStickyModifiers(next);
        return;
      }

      // Desktop-only safe escape hatch for browser-reserved combos & side mouse buttons
      if (
        getDeviceSnapshot().inputModality === "keyboard" &&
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
            combo.browserConflict === "browser-shortcut" ||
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
      const hadSticky = hasAnyStickyModifier(stickyRef.current);
      const { snapshot, nextState } = consumeStickyModifiers(stickyRef.current, {
        code,
        isMouse: Boolean(isMouse),
        mouseButton,
      });
      if (hadSticky) {
        const cleanNext = hasAnyStickyModifier(nextState)
          ? nextState
          : EMPTY_STICKY_MODIFIERS;
        stickyRef.current = cleanNext;
        setStickyModifiers((prev) => (prev === cleanNext ? prev : cleanNext));
      }
      opts.onInput(snapshot);
    },
    []
  );

  return {
    stickyModifiers,
    clearStickyModifiers,
    toggleModifier,
    handleVirtualKeyClick,
  };
}
