// Public parcel results only. Expire from the first fetch. Never cache a failed load.
export function pageCache<T>(limit: number, ttlMs: number, clock = Date.now) {
  const entries = new Map<string, { until: number; pending: Promise<T> }>();
  return async (key: string, load: () => Promise<T>) => {
    const now = clock(),
      hit = entries.get(key);
    if (hit && hit.until > now) return structuredClone(await hit.pending);
    entries.delete(key);
    if (entries.size >= limit) entries.delete(entries.keys().next().value!);
    const pending = load();
    entries.set(key, { until: now + ttlMs, pending });
    try {
      return structuredClone(await pending);
    } catch (error) {
      if (entries.get(key)?.pending === pending) entries.delete(key);
      throw error;
    }
  };
}
