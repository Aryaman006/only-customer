/**
 * PWA bootstrap — registers /sw.js only on the published origin.
 *
 * Why so cautious? Lovable's editor preview renders inside an iframe; a service
 * worker registered there caches a stale shell that no future build can dislodge.
 * We therefore:
 *   1. Detect iframe / Lovable preview hosts and *unregister* any existing SW.
 *   2. Only register on standalone, non-preview origins.
 *   3. Use a NetworkFirst SW (see public/sw.js) so the production shell still
 *      revalidates on every navigation.
 */

function isInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function isPreviewHost(): boolean {
  const h = window.location.hostname;
  if (h === "localhost" || h === "127.0.0.1") return true;
  if (h.startsWith("id-preview--") || h.startsWith("preview--")) return true;
  if (h === "lovableproject.com" || h.endsWith(".lovableproject.com")) return true;
  if (h === "lovableproject-dev.com" || h.endsWith(".lovableproject-dev.com")) return true;
  if (h === "beta.lovable.dev" || h.endsWith(".beta.lovable.dev")) return true;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  return false;
}

export function registerPwa() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (process.env.NODE_ENV !== "production") {
    // Dev: aggressively unregister to keep HMR happy.
    navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
    return;
  }

  const unsafe = isInIframe() || isPreviewHost();
  if (unsafe) {
    // Clean up any SW + caches left behind from a prior visit to the published origin.
    // A stale SW will intercept JS module requests and serve cached HTML, producing
    // "Expected a JavaScript-or-Wasm module script but got MIME type text/html".
    (async () => {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        const hadSw = regs.length > 0;
        await Promise.all(regs.map((r) => r.unregister()));
        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if (hadSw) window.location.reload();
      } catch {
        /* noop */
      }
    })();
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch((err) => console.warn("[pwa] register failed", err));
  });

  // Drain offline outbox when the SW asks us to.
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (e.data?.type === "FLUSH_OUTBOX") {
      window.dispatchEvent(new CustomEvent("only:flush-outbox"));
    }
  });
}
