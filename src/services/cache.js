// Простий кеш у пам'яті процесу з TTL (для рідко змінюваних даних, напр. статистики)
const store = new Map();

export function cached(key, ttlMs, loader) {
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.value);
  return loader().then((value) => {
    store.set(key, { value, expires: Date.now() + ttlMs });
    return value;
  });
}

export function invalidate(prefix) {
  for (const key of store.keys()) if (key.startsWith(prefix)) store.delete(key);
}
