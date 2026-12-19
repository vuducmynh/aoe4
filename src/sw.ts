/// <reference lib="webworker" />
import {
  CacheFirst,
  NetworkFirst,
  NetworkOnly,
  Serwist,
  type PrecacheEntry,
  type SerwistGlobalConfig,
} from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;
declare const __APP_BUILD_ID__: string;

const BUILD_TAG = typeof __APP_BUILD_ID__ === "string" ? __APP_BUILD_ID__ : "dev";

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST ?? [],
  skipWaiting: false, // Controlled smoothly via UI banner or explicit upgrade message
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // NEVER cache version.json — always hit network to detect new deployments instantly
    {
      matcher: ({ url }) => url.pathname === "/version.json",
      handler: new NetworkOnly(),
    },
    // HTML document navigations: NetworkFirst with quick fallback to precached offline shell
    {
      matcher: ({ request }) => request.mode === "navigate",
      handler: new NetworkFirst({
        cacheName: `aoe4-pages-${BUILD_TAG}`,
        networkTimeoutSeconds: 4,
      }),
    },
    // Immutable Next.js build chunks & bundled AOE4 PNG icons
    {
      matcher: ({ url }) =>
        url.pathname.startsWith("/_next/static/") ||
        url.pathname.startsWith("/assets/aoe4/") ||
        url.pathname.startsWith("/icons/"),
      handler: new CacheFirst({
        cacheName: `aoe4-assets-${BUILD_TAG}`,
      }),
    },
  ],
});

// Delete ALL stale versioned runtime caches from older builds on activation
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter(
            (name) =>
              (name.startsWith("aoe4-pages-") || name.startsWith("aoe4-assets-")) &&
              !name.endsWith(BUILD_TAG)
          )
          .map((oldCache) => caches.delete(oldCache))
      );
      await self.clients.claim();
    })()
  );
});

// Listen for explicit instant-upgrade signal from our PWA Update Banner
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});

serwist.addEventListeners();
