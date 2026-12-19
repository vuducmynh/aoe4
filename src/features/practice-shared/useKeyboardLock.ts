"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  disableArenaKeyboardLock,
  enableArenaKeyboardLock,
} from "@/domains/practice";

interface KeyboardLockSnapshot {
  isLocked: boolean;
  lockNotice: string | null;
}

const SERVER_SNAPSHOT: KeyboardLockSnapshot = {
  isLocked: false,
  lockNotice: null,
};

let snapshot: KeyboardLockSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();
let teardownFullscreenListener: (() => void) | null = null;

function publish(next: KeyboardLockSnapshot): void {
  if (
    snapshot.isLocked === next.isLocked &&
    snapshot.lockNotice === next.lockNotice
  ) {
    return;
  }
  snapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

function ensureFullscreenListener(): void {
  if (teardownFullscreenListener || typeof document === "undefined") return;

  const onFsChange = () => {
    if (!document.fullscreenElement && (snapshot.isLocked || snapshot.lockNotice)) {
      publish({ isLocked: false, lockNotice: null });
    }
  };

  document.addEventListener("fullscreenchange", onFsChange);
  teardownFullscreenListener = () => {
    document.removeEventListener("fullscreenchange", onFsChange);
    teardownFullscreenListener = null;
  };
}

function subscribe(listener: () => void): () => void {
  ensureFullscreenListener();
  if (
    typeof document !== "undefined" &&
    snapshot.isLocked &&
    !document.fullscreenElement
  ) {
    snapshot = { isLocked: false, lockNotice: null };
  }
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && teardownFullscreenListener) {
      teardownFullscreenListener();
    }
  };
}

function getSnapshot(): KeyboardLockSnapshot {
  if (
    typeof document !== "undefined" &&
    snapshot.isLocked &&
    !document.fullscreenElement
  ) {
    snapshot = { isLocked: false, lockNotice: null };
  }
  return snapshot;
}

function getServerSnapshot(): KeyboardLockSnapshot {
  return SERVER_SNAPSHOT;
}

async function toggleKeyboardLock(): Promise<void> {
  if (snapshot.isLocked) {
    await disableArenaKeyboardLock();
    publish({ isLocked: false, lockNotice: null });
    return;
  }

  const res = await enableArenaKeyboardLock();
  const actuallyLocked = res.fullscreen && res.locked;
  publish({
    isLocked: actuallyLocked,
    lockNotice: actuallyLocked
      ? null
      : (res.reason ?? "Không thể khóa phím trình duyệt."),
  });
}

export interface KeyboardLockState {
  isLocked: boolean;
  lockNotice: string | null;
  toggleKeyboardLock: () => Promise<void>;
}

/**
 * Module-backed Keyboard Lock store that persists across route navigations
 * and only marks `isLocked = true` when BOTH Fullscreen and Keyboard Lock API succeed.
 */
export function useKeyboardLock(): KeyboardLockState {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return useMemo(
    () => ({
      isLocked: state.isLocked,
      lockNotice: state.lockNotice,
      toggleKeyboardLock,
    }),
    [state]
  );
}
