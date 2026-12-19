import { BUILD_INFO } from "@/shared/generated/build-info";

export interface RemoteVersionPayload {
  version: string;
  buildId: string;
  buildHash: string;
  gitSha: string;
  builtAt: string;
}

export interface PwaUpdateStatus {
  currentBuildId: string;
  remoteBuildId: string | null;
  updateAvailable: boolean;
  waitingWorkerReady: boolean;
  offlineReady: boolean;
  isStandalone: boolean;
  lastCheckedAt: string | null;
}

export function isRunningStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const mq = window.matchMedia?.("(display-mode: standalone)").matches;
  const navStandalone = Boolean((navigator as { standalone?: boolean }).standalone);
  return Boolean(mq || navStandalone);
}

/**
 * Fetches `/version.json?t=...` bypassing ALL HTTP & SW caches to guarantee
 * we immediately detect any newly deployed build and never stay stuck on stale assets.
 */
export async function fetchLatestBuildVersion(): Promise<RemoteVersionPayload | null> {
  if (typeof window === "undefined" || !navigator.onLine) return null;
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as RemoteVersionPayload;
    if (!data?.buildId) return null;
    return data;
  } catch {
    return null;
  }
}

export function isRemoteNewer(remote: RemoteVersionPayload | null): boolean {
  if (!remote) return false;
  return remote.buildId !== BUILD_INFO.buildId;
}

/**
 * Forces the waiting Service Worker to take over immediately, clears stale caches
 * if needed, and reloads the page cleanly onto the fresh build.
 */
export async function applyPendingUpdate(
  registration: ServiceWorkerRegistration | null
): Promise<void> {
  if (typeof window === "undefined") return;

  if (registration?.waiting) {
    registration.waiting.postMessage({ type: "SKIP_WAITING" });
    return;
  }

  // Fallback: force SW update check + wipe outdated cache buckets + hard reload
  try {
    if (registration) {
      await registration.update();
      if (registration.waiting) {
        registration.waiting.postMessage({ type: "SKIP_WAITING" });
        return;
      }
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore and reload anyway
  }
  window.location.reload();
}
