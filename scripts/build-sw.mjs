import fs from "node:fs";
import path from "node:path";
import esbuild from "esbuild";
import { injectManifest } from "@serwist/build";

const root = process.cwd();
const versionInfo = JSON.parse(fs.readFileSync(path.join(root, "public", "version.json"), "utf8"));

const swEntry = path.join(root, "src", "sw.ts");
const swTemp = path.join(root, ".next", "sw-bundled.js");
const swOut = path.join(root, "public", "sw.js");

async function main() {
  // 1. Bundle TypeScript Service Worker with esbuild
  await esbuild.build({
    entryPoints: [swEntry],
    outfile: swTemp,
    bundle: true,
    minify: true,
    format: "iife",
    target: ["es2022"],
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
      "__APP_BUILD_ID__": JSON.stringify(versionInfo.buildId),
    },
  });

  // 2. Collect precache entries from public assets + Next.js static chunks + core app routes
  const additionalEntries = [];
  const rev = versionInfo.buildHash;

  // Precache all core App Router HTML routes under current build revision
  const appRoutes = ["/", "/learn", "/combo", "/grid", "/inspect"];
  for (const route of appRoutes) {
    additionalEntries.push({ url: route, revision: rev });
  }

  // Also precache Next.js immutable static chunks (.next/static -> /_next/static)
  const nextStaticDir = path.join(root, ".next", "static");
  function walk(dir, prefixUrl) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const urlPath = `${prefixUrl}/${entry.name}`;
      if (entry.isDirectory()) {
        walk(full, urlPath);
      } else if (!entry.name.endsWith(".map") && !entry.name.endsWith(".nft.json")) {
        // Files under /_next/static/chunks or /_next/static/css already have content hashes in filenames
        additionalEntries.push({ url: urlPath, revision: rev });
      }
    }
  }
  walk(nextStaticDir, "/_next/static");

  const valdyProfilePath = path.join(root, "public", "profiles", "Valdy.rkp");
  if (!fs.existsSync(valdyProfilePath) || fs.statSync(valdyProfilePath).size === 0) {
    throw new Error("[build-sw] Missing or empty public/profiles/Valdy.rkp required for offline download.");
  }

  // Inject manifest into bundled SW, automatically hashing all files in public/assets, public/icons, public/profiles
  const { count, size, warnings } = await injectManifest({
    swSrc: swTemp,
    swDest: swOut,
    globDirectory: path.join(root, "public"),
    globPatterns: [
      "assets/**/*.{png,svg,webp,json}",
      "icons/**/*.{png,svg}",
      "profiles/**/*.rkp",
    ],
    globIgnores: ["sw.js", "sw.js.map", "version.json"],
    additionalPrecacheEntries: additionalEntries,
    maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
  });

  const builtSwContent = fs.readFileSync(swOut, "utf8");
  if (!builtSwContent.includes("profiles/Valdy.rkp")) {
    throw new Error("[build-sw] Built public/sw.js failed to precache profiles/Valdy.rkp.");
  }

  if (warnings.length > 0) {
    console.warn("[build-sw] Warnings:", warnings);
  }
  console.log(`[build-sw] Built public/sw.js (${versionInfo.buildId}) — precached ${count} files (${(size / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error("[build-sw] Failed:", err);
  process.exit(1);
});
