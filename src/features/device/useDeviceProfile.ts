"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_DESKTOP_SIGNALS,
  resolveDeviceLayout,
  type DeviceProfile,
  type DeviceSignals,
  type InputModality,
} from "@/domains/device";
import { supportsKeyboardLock } from "@/domains/practice";

const DEFAULT_DESKTOP_PROFILE: DeviceProfile = resolveDeviceLayout(
  DEFAULT_DESKTOP_SIGNALS
);

let sharedSignals: DeviceSignals = DEFAULT_DESKTOP_SIGNALS;
let sharedProfile: DeviceProfile = DEFAULT_DESKTOP_PROFILE;
let hasSyncedClient = false;

const listeners = new Set<() => void>();
let teardownListeners: (() => void) | null = null;
let coarseMql: MediaQueryList | null = null;
let hoverMql: MediaQueryList | null = null;

function profilesEqual(a: DeviceProfile, b: DeviceProfile): boolean {
  return (
    a.viewportClass === b.viewportClass &&
    a.orientation === b.orientation &&
    a.isCoarsePointer === b.isCoarsePointer &&
    a.hasHover === b.hasHover &&
    a.inputModality === b.inputModality &&
    a.keyboardSurface === b.keyboardSurface &&
    a.navPlacement === b.navPlacement &&
    a.showDesktopShortcuts === b.showDesktopShortcuts &&
    a.canUseKeyboardLock === b.canUseKeyboardLock &&
    a.hideGridKeyboard === b.hideGridKeyboard
  );
}

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

function ensureMediaQueries(): {
  coarse: MediaQueryList;
  hover: MediaQueryList;
} {
  if (!coarseMql) {
    coarseMql = window.matchMedia("(pointer: coarse)");
  }
  if (!hoverMql) {
    hoverMql = window.matchMedia("(hover: hover)");
  }
  return { coarse: coarseMql, hover: hoverMql };
}

function readWindowMetrics(): Omit<DeviceSignals, "inputModality"> {
  const { coarse, hover } = ensureMediaQueries();
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    isCoarsePointer: coarse.matches,
    hasHover: hover.matches,
    keyboardLockSupported: supportsKeyboardLock(),
  };
}

function publishSignals(next: DeviceSignals, notify: boolean): void {
  sharedSignals = next;
  const nextProfile = resolveDeviceLayout(next);
  if (profilesEqual(sharedProfile, nextProfile)) {
    return;
  }
  sharedProfile = nextProfile;
  if (notify) {
    for (const listener of listeners) {
      listener();
    }
  }
}

function syncMetrics(resetModalityOnInitial: boolean, notify: boolean): void {
  const metrics = readWindowMetrics();
  let inputModality: InputModality = sharedSignals.inputModality;

  if (
    resetModalityOnInitial ||
    metrics.isCoarsePointer !== sharedSignals.isCoarsePointer
  ) {
    inputModality = metrics.isCoarsePointer ? "touch" : "keyboard";
  }

  publishSignals(
    {
      ...metrics,
      inputModality,
    },
    notify
  );
}

function ensureGlobalListeners(): void {
  if (teardownListeners || typeof window === "undefined") return;

  const { coarse, hover } = ensureMediaQueries();

  if (!hasSyncedClient) {
    hasSyncedClient = true;
    syncMetrics(true, false);
  } else {
    syncMetrics(false, false);
  }

  let orientationRaf: number | null = null;

  const onViewportOrMediaChange = () => {
    syncMetrics(false, true);
  };

  const onOrientationChange = () => {
    syncMetrics(false, true);
    if (orientationRaf !== null) {
      window.cancelAnimationFrame(orientationRaf);
    }
    orientationRaf = window.requestAnimationFrame(() => {
      orientationRaf = null;
      syncMetrics(false, true);
    });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!e.isTrusted || isEditableTarget(e.target)) return;
    if (sharedSignals.inputModality === "keyboard") return;
    publishSignals(
      {
        ...sharedSignals,
        inputModality: "keyboard",
      },
      true
    );
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "touch") {
      if (sharedSignals.inputModality === "touch") return;
      publishSignals(
        {
          ...sharedSignals,
          inputModality: "touch",
        },
        true
      );
    } else if (e.pointerType === "mouse") {
      // Restore keyboard/desktop modality on touchscreen laptops when user uses a mouse
      if (sharedSignals.inputModality === "keyboard") return;
      publishSignals(
        {
          ...sharedSignals,
          inputModality: "keyboard",
        },
        true
      );
    }
  };

  const visualViewport = window.visualViewport;

  window.addEventListener("resize", onViewportOrMediaChange, { passive: true });
  window.addEventListener("orientationchange", onOrientationChange, {
    passive: true,
  });
  visualViewport?.addEventListener("resize", onViewportOrMediaChange, {
    passive: true,
  });
  window.addEventListener("keydown", onKeyDown, { passive: true, capture: true });
  window.addEventListener("pointerdown", onPointerDown, {
    passive: true,
    capture: true,
  });

  if (typeof coarse.addEventListener === "function") {
    coarse.addEventListener("change", onViewportOrMediaChange);
  } else {
    coarse.addListener(onViewportOrMediaChange);
  }

  if (typeof hover.addEventListener === "function") {
    hover.addEventListener("change", onViewportOrMediaChange);
  } else {
    hover.addListener(onViewportOrMediaChange);
  }

  teardownListeners = () => {
    if (orientationRaf !== null) {
      window.cancelAnimationFrame(orientationRaf);
      orientationRaf = null;
    }
    window.removeEventListener("resize", onViewportOrMediaChange);
    window.removeEventListener("orientationchange", onOrientationChange);
    visualViewport?.removeEventListener("resize", onViewportOrMediaChange);
    window.removeEventListener("keydown", onKeyDown, { capture: true });
    window.removeEventListener("pointerdown", onPointerDown, { capture: true });

    if (typeof coarse.removeEventListener === "function") {
      coarse.removeEventListener("change", onViewportOrMediaChange);
    } else {
      coarse.removeListener(onViewportOrMediaChange);
    }

    if (typeof hover.removeEventListener === "function") {
      hover.removeEventListener("change", onViewportOrMediaChange);
    } else {
      hover.removeListener(onViewportOrMediaChange);
    }

    teardownListeners = null;
  };
}

function subscribeDevice(listener: () => void): () => void {
  ensureGlobalListeners();
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && teardownListeners) {
      teardownListeners();
    }
  };
}

export function getDeviceSnapshot(): DeviceProfile {
  if (typeof window === "undefined") {
    return DEFAULT_DESKTOP_PROFILE;
  }
  if (!hasSyncedClient) {
    hasSyncedClient = true;
    syncMetrics(true, false);
  }
  return sharedProfile;
}

function getDeviceServerSnapshot(): DeviceProfile {
  return DEFAULT_DESKTOP_PROFILE;
}

function getHasHoverSnapshot(): boolean {
  return getDeviceSnapshot().hasHover;
}

function getHasHoverServerSnapshot(): boolean {
  return DEFAULT_DESKTOP_PROFILE.hasHover;
}

/**
 * SSR-safe reactive device & input modality hook backed by `useSyncExternalStore`.
 * Deduplicates on canonical `DeviceProfile` equality so pixel resizes never trigger
 * unnecessary re-renders, and client route transitions read live device layout on frame 1.
 */
export function useDeviceProfile(): DeviceProfile {
  return useSyncExternalStore(
    subscribeDevice,
    getDeviceSnapshot,
    getDeviceServerSnapshot
  );
}

/**
 * Narrow boolean selector for tooltips and hover-only affordances so they never
 * re-render on viewport class or modality changes.
 */
export function useHasHover(): boolean {
  return useSyncExternalStore(
    subscribeDevice,
    getHasHoverSnapshot,
    getHasHoverServerSnapshot
  );
}
