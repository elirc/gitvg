export function createTtlCache(now) {
  const entries=new Map();
  return {
    set(key,value,ttlSeconds) {
      if (value === undefined) throw new TypeError('undefined is reserved for misses');
      if (typeof ttlSeconds !== 'number' || !Number.isFinite(ttlSeconds) || ttlSeconds < 0) throw new RangeError('Invalid TTL');
      entries.set(key,{value,expiresAt:now()+ttlSeconds*1000});
    },
    get(key) {
      const entry=entries.get(key);
      if (!entry) return undefined;
      if (now() >= entry.expiresAt) {entries.delete(key);return undefined;}
      return entry.value;
    },
    delete(key) {return entries.delete(key);}
  };
}
