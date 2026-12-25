import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** Writes sw.js with the list of built files, so the site opens without a connection. The Android app has them inside already. */
const offlineShell = (): Plugin => ({
  name: "offline-shell",
  apply: "build",
  enforce: "post",
  generateBundle(_, bundle) {
    // Browsers that can run this app read woff2, so the older font copies are left out.
    const files = ["/", "/icon.svg", "/manifest.webmanifest", ...Object.keys(bundle).filter((f) => !f.endsWith(".woff") && !f.endsWith(".html")).map((f) => `/${f}`)];
    const html = bundle["index.html"];
    const version = createHash("sha256").update(files.join() + (html && "source" in html ? html.source : "")).digest("hex").slice(0, 12);
    this.emitFile({ type: "asset", fileName: "sw.js", source: `const SHELL = "hidaya-shell-${version}";
const FILES = ${JSON.stringify(files)};
// Some hosts answer with Vary: Origin, which would make saved scripts look like different files.
const saved = (request) => caches.match(request, { cacheName: SHELL, ignoreVary: true });
addEventListener("install", (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("hidaya-shell-") && k !== SHELL).map((k) => caches.delete(k)))).then(() => clients.claim())));
addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Pages come from the network when it answers, so a new version shows at once.
  if (e.request.mode === "navigate") return e.respondWith(fetch(e.request).catch(() => saved("/")));
  e.respondWith(saved(e.request).then((hit) => hit || fetch(e.request)));
});
` });
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineShell()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "jsdom", testTimeout: 60000, hookTimeout: 60000 },
});
