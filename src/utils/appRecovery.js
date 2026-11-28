/**
 * Recovery from a failed lazy-chunk import.
 *
 * Why this exists: every deploy gives the bundle new content hashes. A tab that
 * was already open still holds the previous entry bundle, which asks for a
 * chunk filename the server no longer has. The import 404s and the user lands
 * on the "Page update ready" boundary.
 *
 * A plain reload used to be enough. It no longer is: the service worker caches
 * /assets/app/* cache-first and permanently (they are content-hashed and served
 * immutable), so anything bad that got cached would be served again on reload,
 * forever. Purging the code caches first guarantees the reload actually fetches
 * the current build.
 *
 * Deliberately NOT purged:
 *   nu-ebooks-*  eBooks and ward packs the user explicitly saved for offline
 *   nu-media-*   images; content-addressed and expensive to refetch on mobile data
 *   nu-data-*    JSON; already stale-while-revalidate, so it self-heals
 */

const PURGE_PREFIXES = ["nu-app-", "nu-pages-", "nu-shell-"];
const RELOAD_KEY = "nu.chunk_reload_at";
const RELOAD_WINDOW_MS = 15000;

/** Drop the caches holding application code and HTML. Never throws. */
export async function purgeCodeCaches() {
  if (typeof caches === "undefined") return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => PURGE_PREFIXES.some((p) => k.startsWith(p)))
        .map((k) => caches.delete(k))
    );
  } catch {
    // Storage may be unavailable (private mode, quota); reloading is still worth a try.
  }
}

/**
 * Purge code caches, then reload.
 *
 * Guarded so a chunk that is genuinely missing from the server cannot put the
 * page into a reload loop — after one attempt inside the window we let the
 * error boundary show instead.
 *
 * @param {boolean} force skip the guard (used by the boundary's own button,
 *                        where the user asked for the reload)
 * @returns {Promise<boolean>} whether a reload was triggered
 */
export async function recoverFromChunkError(force = false) {
  let allowed = true;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    allowed = force || Date.now() - last > RELOAD_WINDOW_MS;
    if (allowed) sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    allowed = true; // no sessionStorage: better to reload than to dead-end
  }

  if (!allowed) return false;

  await purgeCodeCaches();
  window.location.reload();
  return true;
}
