import { COUNTRY_META, SLUG_TO_COUNTRY_KEY } from "../data/countryCurricula";
import { canonicalCountrySlug } from "../data/countryThemes";
/**
 * "Save for offline" bridge to the service worker with a fast Cache API fallback
 * so offline saves complete immediately even before a service worker takes control.
 */

const DIRECT_CACHE_NAME = "nu-offline-ward-v1";

/** Everything a reader needs to open this eBook with no connection. */
export function ebookOfflineUrls(ebook) {
  if (!ebook?.slug) return [];

  const urls = [
    `/ebooks/${ebook.slug}`,
    "/assets/data/ebooks.json"
  ];

  if (ebook.hasFullBookData) {
    urls.push(`/assets/data/books/${ebook.slug}.json`);
  }
  if (ebook.coverImage) {
    urls.push(ebook.coverImage.startsWith("/") ? ebook.coverImage : `/${ebook.coverImage}`);
  }

  (ebook.figures || []).forEach((fig) => {
    const src = fig?.src || fig?.image || fig?.url;
    if (src) urls.push(src.startsWith("/") ? src : `/${src}`);
  });
  (ebook.chapters || []).forEach((ch) => {
    (ch.figures || []).forEach((fig) => {
      const src = fig?.src || fig?.image || fig?.url;
      if (src) urls.push(src.startsWith("/") ? src : `/${src}`);
    });
  });

  return Array.from(new Set(urls));
}

export function offlineSupported() {
  return typeof window !== "undefined" && "caches" in window;
}

async function directCacheOps(type, urls = []) {
  if (!offlineSupported() || !Array.isArray(urls) || urls.length === 0) return { saved: false, savedCount: 0 };
  const cache = await window.caches.open(DIRECT_CACHE_NAME);
  if (type === "IS_EBOOK_SAVED") {
    const matches = await Promise.all(urls.slice(0, 6).map((u) => cache.match(u)));
    const count = matches.filter(Boolean).length;
    return { saved: count >= Math.min(2, urls.length), count };
  }
  if (type === "REMOVE_EBOOK") {
    await Promise.all(urls.map((u) => cache.delete(u)));
    return { saved: false, removed: true };
  }
  if (type === "SAVE_EBOOK") {
    let savedCount = 0;
    await Promise.all(
      urls.map(async (u) => {
        try {
          const res = await fetch(u, { credentials: "same-origin" });
          if (res.ok) {
            await cache.put(u, res);
            savedCount++;
          }
        } catch {
          // Ignore individual offline asset misses
        }
      })
    );
    return { saved: savedCount > 0, savedCount };
  }
  return { saved: false };
}

/** Ask the active service worker with quick timeout, falling back to Cache API. */
function ask(type, payload, timeoutMs = 4500) {
  const urls = payload?.urls || [];
  return new Promise((resolve) => {
    if (
      typeof navigator !== "undefined" &&
      "serviceWorker" in navigator &&
      navigator.serviceWorker.controller
    ) {
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        resolve(val);
      };
      const timer = setTimeout(() => {
        directCacheOps(type, urls).then(done).catch(() => done({ saved: false }));
      }, timeoutMs);
      navigator.serviceWorker.ready
        .then((registration) => {
          const worker = registration.active;
          if (!worker) {
            clearTimeout(timer);
            directCacheOps(type, urls).then(done).catch(() => done({ saved: false }));
            return;
          }
          const channel = new MessageChannel();
          channel.port1.onmessage = (event) => {
            clearTimeout(timer);
            done(event.data || { saved: false });
          };
          worker.postMessage({ type, payload }, [channel.port2]);
        })
        .catch(() => {
          clearTimeout(timer);
          directCacheOps(type, urls).then(done).catch(() => done({ saved: false }));
        });
      return;
    }

    directCacheOps(type, urls).then(resolve).catch(() => resolve({ saved: false }));
  });
}

export const saveEbookOffline = (urls) => ask("SAVE_EBOOK", { urls }, 12000);
export const removeEbookOffline = (urls) => ask("REMOVE_EBOOK", { urls }, 4000);
export const isEbookSavedOffline = (urls) => ask("IS_EBOOK_SAVED", { urls }, 2500);

export const saveOfflinePack = (urls) => ask("SAVE_EBOOK", { urls }, 12000);
export const removeOfflinePack = (urls) => ask("REMOVE_EBOOK", { urls }, 4000);
export const isOfflinePackSaved = (urls) => ask("IS_EBOOK_SAVED", { urls }, 2500);

export function getCountryHubOfflineUrls(targetSlug, featuredPlates = []) {
  if (!targetSlug) return [];
  const canonical = canonicalCountrySlug(targetSlug || "");
  const countryKey = SLUG_TO_COUNTRY_KEY[canonical];
  const hubRoute = COUNTRY_META[countryKey]?.route;
  const urls = [
    "/assets/data/country-study-hubs.json",
    "/assets/data/medical-images.json",
    "/assets/data/canonical-lessons-index.json",
    "/assets/images/brand/nursing-uganda-logo-light.svg",
    "/assets/images/brand/nu-variant-3-192.png"
  ];
  if (hubRoute) urls.push(hubRoute);
  if (countryKey && countryKey !== "uganda") urls.push(`/assets/data/country-exams/${countryKey}.json`);
  if (canonical === "united-states-nclex") urls.push("/nclex-rn");

  (featuredPlates || []).forEach((p) => {
    if (p?.src) urls.push(p.src.startsWith("/") ? p.src : `/${p.src}`);
  });

  return Array.from(new Set(urls));
}
