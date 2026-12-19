"use client";

import { useCallback, useSyncExternalStore } from "react";

const pressedSet = new Set<string>();
const keyListeners = new Map<string, Set<() => void>>();

function notifyKey(code: string): void {
  const bucket = keyListeners.get(code);
  if (!bucket) return;
  for (const listener of bucket) {
    listener();
  }
}

export function setKeyPressed(code: string, pressed: boolean): void {
  if (!code) return;
  if (pressed) {
    if (pressedSet.has(code)) return;
    pressedSet.add(code);
    notifyKey(code);
  } else {
    if (!pressedSet.has(code)) return;
    pressedSet.delete(code);
    notifyKey(code);
  }
}

export function clearAllPressedKeys(): void {
  if (pressedSet.size === 0) return;
  const previous = Array.from(pressedSet);
  pressedSet.clear();
  for (const code of previous) {
    notifyKey(code);
  }
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * Fine-grained per-key pressed subscription using `useSyncExternalStore`.
 * Keydown / keyup re-renders ONLY the 1 affected keycap button instead of
 * the whole practice view and all 87+ keyboard buttons.
 */
export function useIsKeyPressed(code: string): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!code) return () => {};
      let bucket = keyListeners.get(code);
      if (!bucket) {
        bucket = new Set();
        keyListeners.set(code, bucket);
      }
      bucket.add(onStoreChange);

      return () => {
        const current = keyListeners.get(code);
        if (!current) return;
        current.delete(onStoreChange);
        if (current.size === 0) {
          keyListeners.delete(code);
        }
      };
    },
    [code]
  );

  const getSnapshot = useCallback(() => {
    return code ? pressedSet.has(code) : false;
  }, [code]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
