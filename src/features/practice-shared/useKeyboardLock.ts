"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  disableArenaKeyboardLock,
  enableArenaKeyboardLock,
} from "@/domains/practice";

interface KeyboardLockSnapshot {
  isFullscreen: boolean;
  isLocked: boolean;
  lockNotice: string | null;
}

const SERVER_SNAPSHOT: KeyboardLockSnapshot = {
  isFullscreen: false,
  isLocked: false,
  lockNotice: null,
};

let snapshot: KeyboardLockSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();
let teardownFullscreenListener: (() => void) | null = null;

function isDocumentFullscreen(): boolean {
  return typeof document !== "undefined" && Boolean(document.fullscreenElement);
}

function publish(next: KeyboardLockSnapshot): void {
  if (
    snapshot.isFullscreen === next.isFullscreen &&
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

function syncFromDocument(): void {
  const fs = isDocumentFullscreen();
  if (!fs && (snapshot.isFullscreen || snapshot.isLocked || snapshot.lockNotice)) {
    publish({ isFullscreen: false, isLocked: false, lockNotice: null });
  } else if (fs && !snapshot.isFullscreen) {
    publish({ ...snapshot, isFullscreen: true });
  }
}

function ensureFullscreenListener(): void {
  if (teardownFullscreenListener || typeof document === "undefined") return;

  const onFsChange = () => {
    syncFromDocument();
  };

  document.addEventListener("fullscreenchange", onFsChange);
  teardownFullscreenListener = () => {
    document.removeEventListener("fullscreenchange", onFsChange);
    teardownFullscreenListener = null;
  };
}

function subscribe(listener: () => void): () => void {
  ensureFullscreenListener();
  syncFromDocument();
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && teardownFullscreenListener) {
      teardownFullscreenListener();
    }
  };
}

function getSnapshot(): KeyboardLockSnapshot {
  const fs = isDocumentFullscreen();
  if (!fs && (snapshot.isFullscreen || snapshot.isLocked)) {
    snapshot = { isFullscreen: false, isLocked: false, lockNotice: null };
  } else if (fs && !snapshot.isFullscreen) {
    snapshot = { ...snapshot, isFullscreen: true };
  }
  return snapshot;
}

function getServerSnapshot(): KeyboardLockSnapshot {
  return SERVER_SNAPSHOT;
}

async function exitFullscreen(): Promise<void> {
  await disableArenaKeyboardLock();
  publish({ isFullscreen: false, isLocked: false, lockNotice: null });
}

async function toggleKeyboardLock(): Promise<void> {
  if (isDocumentFullscreen() || snapshot.isFullscreen || snapshot.isLocked) {
    await exitFullscreen();
    return;
  }

  const res = await enableArenaKeyboardLock();
  const isFullscreen = res.fullscreen || isDocumentFullscreen();
  const actuallyLocked = isFullscreen && res.locked;
  publish({
    isFullscreen,
    isLocked: actuallyLocked,
    lockNotice: actuallyLocked
      ? null
      : (res.reason ?? "Không thể khóa phím trình duyệt."),
  });
}

export interface KeyboardLockState {
  isFullscreen: boolean;
  isLocked: boolean;
  lockNotice: string | null;
  toggleKeyboardLock: () => Promise<void>;
  exitFullscreen: () => Promise<void>;
}

/**
 * Module-backed Fullscreen & Keyboard Lock store that persists across route navigations,
 * tracks fullscreen independently from keyboard.lock(), and always allows 1-click exit.
 */
export function useKeyboardLock(): KeyboardLockState {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return useMemo(
    () => ({
      isFullscreen: state.isFullscreen,
      isLocked: state.isLocked,
      lockNotice: state.lockNotice,
      toggleKeyboardLock,
      exitFullscreen,
    }),
    [state]
  );
}
