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
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Always hit network for version.json so client immediately detects new builds
    {
      matcher: ({ url }) => url.pathname === "/version.json",
      handler: new NetworkOnly(),
    },
    // HTML pages: NetworkFirst so fresh deployments arrive immediately, offline falls back cleanly to precache
    {
      matcher: ({ request }) => request.mode === "navigate",
      handler: new NetworkFirst({
        cacheName: `aoe4-pages-${BUILD_TAG}`,
        networkTimeoutSeconds: 3,
      }),
    },
    // Immutable build chunks & bundled AOE4 PNG assets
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

// Automatically purge all stale cache buckets from older builds upon activation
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

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});

serwist.addEventListeners();
