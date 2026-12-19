"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

export function usePwaUpdater(): PwaController {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [isStandalone, setIsStandalone] = useState(false);
  const regRef = useRef<ServiceWorkerRegistration | null>(null);
  const reloadingRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsOnline(navigator.onLine);
    setIsStandalone(isRunningStandalonePwa());

    const triggerSilentSync = () => {
      if (navigator.onLine) {
        void reconcileVersionSilently(regRef.current);
      }
    };

    const onOnline = () => {
      setIsOnline(true);
      triggerSilentSync();
    };
    const onOffline = () => setIsOnline(false);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    let cleanupSw = () => {};

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((reg) => {
          regRef.current = reg;
          triggerSilentSync();
        })
        .catch(() => {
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
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
      cleanupSw();
    };
  }, []);

  const installPwa = useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  return {
    isOnline,
    isStandalone,
    canInstall: Boolean(deferredPrompt) && !isStandalone,
    installPwa,
  };
}
