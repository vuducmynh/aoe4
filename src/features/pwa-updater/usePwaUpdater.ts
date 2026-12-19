"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  isRunningStandalonePwa,
  reconcileVersionSilently,
} from "@/domains/pwa";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface PwaController {
  isOnline: boolean;
  isStandalone: boolean;
  canInstall: boolean;
  installPwa: () => Promise<void>;
}

function subscribeOnline(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", onStoreChange);
  window.addEventListener("offline", onStoreChange);
  return () => {
    window.removeEventListener("online", onStoreChange);
    window.removeEventListener("offline", onStoreChange);
  };
}

function getOnlineSnapshot(): boolean {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

function getOnlineServerSnapshot(): boolean {
  return true;
}

function subscribeStandalone(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia?.("(display-mode: standalone)");
  window.addEventListener("appinstalled", onStoreChange);

  if (mql) {
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", onStoreChange);
    } else {
      mql.addListener(onStoreChange);
    }
  }

  return () => {
    window.removeEventListener("appinstalled", onStoreChange);
    if (mql) {
      if (typeof mql.removeEventListener === "function") {
        mql.removeEventListener("change", onStoreChange);
      } else {
        mql.removeListener(onStoreChange);
      }
    }
  };
}

function getStandaloneSnapshot(): boolean {
  return isRunningStandalonePwa();
}

function getStandaloneServerSnapshot(): boolean {
  return false;
}

export function usePwaUpdater(): PwaController {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getOnlineServerSnapshot
  );
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    getStandaloneServerSnapshot
  );
  const regRef = useRef<ServiceWorkerRegistration | null>(null);
  const reloadingRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;

    const triggerSilentSync = () => {
      if (navigator.onLine) {
        void reconcileVersionSilently(regRef.current);
      }
    };

    const onOnline = () => {
      triggerSilentSync();
    };

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    let cleanupSw = () => {};

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((reg) => {
          if (!active) return;
          regRef.current = reg;
          triggerSilentSync();
        })
        .catch(() => {
          if (!active) return;
          // Even without SW, still reconcile version against /version.json
          triggerSilentSync();
        });

      const onControllerChange = () => {
        if (reloadingRef.current) return;
        reloadingRef.current = true;
        window.location.reload();
      };
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        onControllerChange
      );

      const onVisibility = () => {
        if (document.visibilityState === "visible") {
          triggerSilentSync();
        }
      };
      document.addEventListener("visibilitychange", onVisibility);

      cleanupSw = () => {
        navigator.serviceWorker.removeEventListener(
          "controllerchange",
          onControllerChange
        );
        document.removeEventListener("visibilitychange", onVisibility);
      };
    }

    return () => {
      active = false;
      regRef.current = null;
      window.removeEventListener("online", onOnline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
      cleanupSw();
    };
  }, []);

  const installPwa = useCallback(async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } catch {
      // Prompt may be unavailable or cancelled by browser
    } finally {
      // BeforeInstallPromptEvent is single-use per spec
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  const canInstall = Boolean(deferredPrompt) && !isStandalone;

  return useMemo<PwaController>(
    () => ({
      isOnline,
      isStandalone,
      canInstall,
      installPwa,
    }),
    [isOnline, isStandalone, canInstall, installPwa]
  );
}
