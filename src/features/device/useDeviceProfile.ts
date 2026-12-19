"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_DESKTOP_SIGNALS,
  resolveDeviceLayout,
  type DeviceProfile,
  type DeviceSignals,
  type InputModality,
} from "@/domains/device";
import { supportsKeyboardLock } from "@/domains/practice";

type SignalListener = (signals: DeviceSignals) => void;

let sharedSignals: DeviceSignals = DEFAULT_DESKTOP_SIGNALS;
let hasSyncedClient = false;
const subscribers = new Set<SignalListener>();
let teardownListeners: (() => void) | null = null;

function signalsEqual(a: DeviceSignals, b: DeviceSignals): boolean {
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.isCoarsePointer === b.isCoarsePointer &&
    a.hasHover === b.hasHover &&
    a.inputModality === b.inputModality &&
    a.keyboardLockSupported === b.keyboardLockSupported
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

function readWindowMetrics(): Omit<DeviceSignals, "inputModality"> {
  const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const hasHover = window.matchMedia("(hover: hover)").matches;
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    isCoarsePointer,
    hasHover,
    keyboardLockSupported: supportsKeyboardLock(),
  };
}

function publishSignals(next: DeviceSignals): void {
  if (signalsEqual(sharedSignals, next)) return;
  sharedSignals = next;
  for (const listener of subscribers) {
    listener(next);
  }
}

function ensureGlobalListeners(): void {
  if (teardownListeners || typeof window === "undefined") return;

  const coarseMql = window.matchMedia("(pointer: coarse)");
  const hoverMql = window.matchMedia("(hover: hover)");

  const syncMetrics = (resetModalityOnInitial: boolean) => {
    const metrics = readWindowMetrics();
    let inputModality: InputModality = sharedSignals.inputModality;

    if (resetModalityOnInitial || metrics.isCoarsePointer !== sharedSignals.isCoarsePointer) {
      inputModality = metrics.isCoarsePointer ? "touch" : "keyboard";
    }

    publishSignals({
      ...metrics,
      inputModality,
    });
  };

  if (!hasSyncedClient) {
    hasSyncedClient = true;
    syncMetrics(true);
  } else {
    syncMetrics(false);
  }

  const onViewportOrMediaChange = () => {
    syncMetrics(false);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!e.isTrusted || isEditableTarget(e.target)) return;
    if (sharedSignals.inputModality === "keyboard") return;
    publishSignals({
      ...sharedSignals,
      inputModality: "keyboard",
    });
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== "touch") return;
    if (sharedSignals.inputModality === "touch") return;
    publishSignals({
      ...sharedSignals,
      inputModality: "touch",
    });
  };

  window.addEventListener("resize", onViewportOrMediaChange, { passive: true });
  window.addEventListener("orientationchange", onViewportOrMediaChange, {
    passive: true,
  });
  window.addEventListener("keydown", onKeyDown, { passive: true, capture: true });
  window.addEventListener("pointerdown", onPointerDown, {
    passive: true,
    capture: true,
  });

  if (typeof coarseMql.addEventListener === "function") {
    coarseMql.addEventListener("change", onViewportOrMediaChange);
  } else {
    coarseMql.addListener(onViewportOrMediaChange);
  }

  if (typeof hoverMql.addEventListener === "function") {
    hoverMql.addEventListener("change", onViewportOrMediaChange);
  } else {
    hoverMql.addListener(onViewportOrMediaChange);
  }

  teardownListeners = () => {
    window.removeEventListener("resize", onViewportOrMediaChange);
    window.removeEventListener("orientationchange", onViewportOrMediaChange);
    window.removeEventListener("keydown", onKeyDown, { capture: true });
    window.removeEventListener("pointerdown", onPointerDown, { capture: true });

    if (typeof coarseMql.removeEventListener === "function") {
      coarseMql.removeEventListener("change", onViewportOrMediaChange);
    } else {
      coarseMql.removeListener(onViewportOrMediaChange);
    }

    if (typeof hoverMql.removeEventListener === "function") {
      hoverMql.removeEventListener("change", onViewportOrMediaChange);
    } else {
      hoverMql.removeListener(onViewportOrMediaChange);
    }

    teardownListeners = null;
  };
}

function subscribeToDeviceSignals(listener: SignalListener): () => void {
  ensureGlobalListeners();
  subscribers.add(listener);
  listener(sharedSignals);

  return () => {
    subscribers.delete(listener);
    if (subscribers.size === 0 && teardownListeners) {
      teardownListeners();
    }
  };
}

/**
 * SSR-safe reactive device & input modality hook.
 * Starts from DEFAULT_DESKTOP_SIGNALS to guarantee zero hydration mismatch on Desktop,
 * then syncs real viewport/media signals and live touch/keyboard switching on mount.
 */
export function useDeviceProfile(): DeviceProfile {
  const [signals, setSignals] = useState<DeviceSignals>(DEFAULT_DESKTOP_SIGNALS);

  useEffect(() => {
    return subscribeToDeviceSignals((next) => {
      setSignals((prev) => (signalsEqual(prev, next) ? prev : next));
    });
  }, []);

  return useMemo(() => resolveDeviceLayout(signals), [signals]);
}
