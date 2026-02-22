interface QueryCacheEntry<T> {
  data?: T;
  expiresAt: number;
  inFlight?: Promise<T>;
}

const cacheStore = new Map<string, QueryCacheEntry<unknown>>();

interface CachedRequestOptions {
  ttlMs: number;
  swr?: boolean;
}

function nowMs() {
  return Date.now();
}

function hasFreshValue<T>(entry: QueryCacheEntry<T> | undefined, now: number) {
  return Boolean(entry?.data !== undefined && entry.expiresAt > now);
}

function runFetcher<T>(
  key: string,
  previous: QueryCacheEntry<T> | undefined,
  fetcher: () => Promise<T>,
  ttlMs: number,
) {
  const inFlight = fetcher()
    .then((data) => {
      cacheStore.set(key, {
        data,
        expiresAt: nowMs() + ttlMs,
      });
      return data;
    })
    .catch((error) => {
      if (previous?.data !== undefined) {
        cacheStore.set(key, {
          data: previous.data,
          expiresAt: previous.expiresAt,
        });
      } else {
        cacheStore.delete(key);
      }
      throw error;
    });

  cacheStore.set(key, {
    data: previous?.data,
    expiresAt: previous?.expiresAt ?? 0,
    inFlight,
  });

  return inFlight;
}

export async function cachedQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: CachedRequestOptions,
): Promise<T> {
  const now = nowMs();
  const existing = cacheStore.get(key) as QueryCacheEntry<T> | undefined;

  if (hasFreshValue(existing, now)) {
    if (options.swr && !existing?.inFlight) {
      void runFetcher(key, existing, fetcher, options.ttlMs);
    }
    return existing?.data as T;
  }

  if (existing?.inFlight) {
    return existing.inFlight;
  }

  if (options.swr && existing?.data !== undefined) {
    void runFetcher(key, existing, fetcher, options.ttlMs);
    return existing.data;
  }

  return runFetcher(key, existing, fetcher, options.ttlMs);
}

export function invalidateCachedQuery(prefix?: string) {
  if (!prefix) {
    cacheStore.clear();
    return;
  }

  const keys = Array.from(cacheStore.keys());
  for (const key of keys) {
    if (key.startsWith(prefix)) {
      cacheStore.delete(key);
    }
  }
}
