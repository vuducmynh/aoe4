"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  applyPendingUpdate,
  fetchLatestBuildVersion,
  isRemoteNewer,
  isRunningStandalonePwa,
  type PwaUpdateStatus,
} from "@/domains/pwa";
import { BUILD_INFO } from "@/shared/generated/build-info";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface PwaController {
  status: PwaUpdateStatus;
  isOnline: boolean;
  canInstall: boolean;
  isChecking: boolean;
  installPwa: () => Promise<void>;
  checkForUpdates: () => Promise<boolean>;
  applyUpdateNow: () => Promise<void>;
  forceRebuildCache: () => Promise<void>;
}

export function usePwaUpdater(): PwaController {
  const [registration, setRegistration] =
    useState<ServiceWorkerRegistration | null>(null);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [isChecking, setIsChecking] = useState(false);
  const reloadingRef = useRef(false);

  const [status, setStatus] = useState<PwaUpdateStatus>({
    currentBuildId: BUILD_INFO.buildId,
    remoteBuildId: null,
    updateAvailable: false,
    waitingWorkerReady: false,
    offlineReady: false,
    isStandalone: false,
    lastCheckedAt: null,
  });

  const checkForUpdates = useCallback(async (): Promise<boolean> => {
    if (typeof window === "undefined") return false;
    setIsChecking(true);
    try {
      if (registration) {
        try {
          await registration.update();
        } catch {
          // Offline or dev mode without sw.js
        }
      }
      const remote = await fetchLatestBuildVersion();
      const newer = isRemoteNewer(remote);
      setStatus((prev) => ({
        ...prev,
        remoteBuildId: remote?.buildId ?? prev.remoteBuildId,
        updateAvailable: newer || Boolean(registration?.waiting),
        waitingWorkerReady: Boolean(registration?.waiting),
        lastCheckedAt: new Date().toISOString(),
      }));
      return newer || Boolean(registration?.waiting);
    } finally {
      setIsChecking(false);
    }
  }, [registration]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsOnline(navigator.onLine);
    setStatus((prev) => ({
      ...prev,
      isStandalone: isRunningStandalonePwa(),
    }));

    const onOnline = () => {
      setIsOnline(true);
      void checkForUpdates();
    };
    const onOffline = () => setIsOnline(false);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setStatus((prev) => ({ ...prev, isStandalone: true }));
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    // Register Service Worker (only when /sw.js exists in production builds)
    let activeReg: ServiceWorkerRegistration | null = null;
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((reg) => {
          activeReg = reg;
          setRegistration(reg);
          setStatus((prev) => ({
            ...prev,
            offlineReady: Boolean(reg.active),
            waitingWorkerReady: Boolean(reg.waiting),
            updateAvailable: prev.updateAvailable || Boolean(reg.waiting),
          }));

          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (
                installing.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                setStatus((prev) => ({
                  ...prev,
                  updateAvailable: true,
                  waitingWorkerReady: true,
                }));
              } else if (installing.state === "activated") {
                setStatus((prev) => ({ ...prev, offlineReady: true }));
              }
            });
          });
        })
        .catch(() => {
          // Graceful fallback if SW registration unavailable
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

      // Re-check version whenever user focuses tab or returns to PWA
      const onVisibility = () => {
        if (document.visibilityState === "visible" && navigator.onLine) {
          void activeReg?.update().catch(() => {});
          void fetchLatestBuildVersion().then((remote) => {
            if (isRemoteNewer(remote)) {
              setStatus((prev) => ({
                ...prev,
                remoteBuildId: remote?.buildId ?? null,
                updateAvailable: true,
                lastCheckedAt: new Date().toISOString(),
              }));
            }
          });
        }
      };
      document.addEventListener("visibilitychange", onVisibility);

      // Initial silent version check on load
      void fetchLatestBuildVersion().then((remote) => {
        setStatus((prev) => ({
          ...prev,
          remoteBuildId: remote?.buildId ?? null,
          updateAvailable: prev.updateAvailable || isRemoteNewer(remote),
          lastCheckedAt: new Date().toISOString(),
        }));
      });

      return () => {
        window.removeEventListener("online", onOnline);
        window.removeEventListener("offline", onOffline);
        window.removeEventListener("beforeinstallprompt", onBeforeInstall);
        window.removeEventListener("appinstalled", onAppInstalled);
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
    };
  }, [checkForUpdates]);

  const installPwa = useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  const applyUpdateNow = useCallback(async () => {
    await applyPendingUpdate(registration);
  }, [registration]);

  const forceRebuildCache = useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } finally {
      window.location.reload();
    }
  }, []);

  return {
    status,
    isOnline,
    canInstall: Boolean(deferredPrompt) && !status.isStandalone,
    isChecking,
    installPwa,
    checkForUpdates,
    applyUpdateNow,
    forceRebuildCache,
  };
}
