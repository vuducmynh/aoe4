import { BUILD_INFO } from "@/shared/generated/build-info";

export interface RemoteVersionPayload {
  version: string;
  buildId: string;
  buildHash: string;
  gitSha: string;
  builtAt: string;
}

const STORED_BUILD_KEY = "aoe4_active_build_id";
const RELOAD_GUARD_KEY = "aoe4_auto_upgraded_to";

export function isRunningStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const mq = window.matchMedia?.("(display-mode: standalone)").matches;
  const navStandalone = Boolean((navigator as { standalone?: boolean }).standalone);
  return Boolean(mq || navStandalone);
}

export async function fetchLatestBuildVersion(): Promise<RemoteVersionPayload | null> {
  if (typeof window === "undefined" || !navigator.onLine) return null;
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as RemoteVersionPayload;
    return data?.buildId ? data : null;
  } catch {
    return null;
  }
}

/**
 * Silent self-healing version reconciliation:
 * Compares local bundle buildId against live `/version.json`.
 * If mismatched (new deployment pushed), automatically purges stale caches,
 * updates the Service Worker, and refreshes seamlessly without user friction.
 */
export async function reconcileVersionSilently(
  registration: ServiceWorkerRegistration | null
): Promise<boolean> {
  if (typeof window === "undefined" || !navigator.onLine) return false;

  try {
    localStorage.setItem(STORED_BUILD_KEY, BUILD_INFO.buildId);
  } catch {
    // ignore storage quota errors
  }

  const remote = await fetchLatestBuildVersion();
  if (!remote || remote.buildId === BUILD_INFO.buildId) {
    return false;
  }

  // Guard against infinite reload loops if server CDN serves mismatched HTML temporarily
  try {
    if (sessionStorage.getItem(RELOAD_GUARD_KEY) === remote.buildId) {
      return false;
    }
    sessionStorage.setItem(RELOAD_GUARD_KEY, remote.buildId);
  } catch {
    // proceed
  }

  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if (registration) {
      await registration.update().catch(() => {});
      if (registration.waiting) {
        registration.waiting.postMessage({ type: "SKIP_WAITING" });
      }
    }
    localStorage.setItem(STORED_BUILD_KEY, remote.buildId);
  } catch {
    // ignore cleanup errors before reload
  }

  window.location.reload();
  return true;
}
