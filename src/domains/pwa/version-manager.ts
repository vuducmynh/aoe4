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

let inFlightReconcile: Promise<boolean> | null = null;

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

async function runReconcileVersionSilently(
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
    // Check/update SW BEFORE purging caches so offline assets aren't wiped on network drop
    if (registration) {
      await registration.update();
    }
  } catch {
    // If update fails while offline, abort cache wipe to preserve offline usability
    if (!navigator.onLine) {
      return false;
    }
  }

  try {
    if (!navigator.onLine) {
      return false;
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if (registration?.waiting) {
      registration.waiting.postMessage({ type: "SKIP_WAITING" });
    }
    localStorage.setItem(STORED_BUILD_KEY, remote.buildId);
  } catch {
    // ignore cleanup errors before reload
  }

  window.location.reload();
  return true;
}

/**
 * Silent self-healing version reconciliation with in-flight deduplication mutex:
 * Compares local bundle buildId against live `/version.json`.
 * If mismatched (new deployment pushed), updates the Service Worker first,
 * then purges stale caches and refreshes seamlessly without user friction.
 */
export function reconcileVersionSilently(
  registration: ServiceWorkerRegistration | null
): Promise<boolean> {
  if (inFlightReconcile) {
    return inFlightReconcile;
  }

  inFlightReconcile = runReconcileVersionSilently(registration).finally(() => {
    inFlightReconcile = null;
  });
  return inFlightReconcile;
}
