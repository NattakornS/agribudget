/**
 * Tiny in-memory query cache for Supabase reads.
 *
 * - Concurrent callers of the same key share one in-flight request.
 * - Results are reused for `ttl` ms, so navigating between pages does not refetch.
 * - Mutations call `invalidate(...)` so the next read goes to the network.
 * - Listeners are notified when a key gets fresh data (used by derived state such as years).
 */
export type CacheKey = "crops" | "income" | "expenses" | "plans" | "invitations";

interface Entry {
  promise: Promise<unknown>;
  at: number;
  settled: boolean;
}

const DEFAULT_TTL = 60_000;
const store = new Map<CacheKey, Entry>();
const listeners = new Set<(key: CacheKey) => void>();

export function cached<T>(key: CacheKey, fetcher: () => Promise<T>, ttl = DEFAULT_TTL): Promise<T> {
  const hit = store.get(key);
  if (hit && (!hit.settled || Date.now() - hit.at < ttl)) return hit.promise as Promise<T>;

  const entry: Entry = { promise: Promise.resolve(), at: Date.now(), settled: false };
  entry.promise = fetcher().then(
    (data) => {
      entry.settled = true;
      entry.at = Date.now();
      listeners.forEach((fn) => fn(key));
      return data;
    },
    (err) => {
      // Never cache failures
      if (store.get(key) === entry) store.delete(key);
      throw err;
    },
  );
  store.set(key, entry);
  return entry.promise as Promise<T>;
}

export function invalidate(...keys: CacheKey[]) {
  keys.forEach((k) => store.delete(k));
}

export function clearCache() {
  store.clear();
}

export function onCacheUpdate(fn: (key: CacheKey) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** The cached (or in-flight) value for a key, without triggering a fetch. */
export function peek<T>(key: CacheKey): Promise<T> | undefined {
  return store.get(key)?.promise as Promise<T> | undefined;
}
