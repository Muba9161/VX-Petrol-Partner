import { getRedis } from "@/server/redis/client";

export const SAARTHI_PUBLIC_OUTLETS_CACHE_KEY = "saarthi:outlets:public";
export const SAARTHI_CACHE_TTL_SECONDS = 60;

export function saarthiPublicOutletCacheKey(outletId: string): string {
  return `saarthi:outlet:public:${outletId}`;
}

export async function getCachedSaarthiJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await getRedis().get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setCachedSaarthiJson<T>(
  key: string,
  payload: T,
  ttlSeconds = SAARTHI_CACHE_TTL_SECONDS,
): Promise<void> {
  try {
    await getRedis().set(key, JSON.stringify(payload), "EX", ttlSeconds);
  } catch {
    // Graceful fallback when Redis is unavailable
  }
}

export async function invalidateSaarthiCache(outletId?: string): Promise<void> {
  try {
    const keys = [SAARTHI_PUBLIC_OUTLETS_CACHE_KEY];
    if (outletId) {
      keys.push(saarthiPublicOutletCacheKey(outletId));
    }
    await getRedis().del(...keys);
  } catch {
    // Graceful fallback when Redis is unavailable
  }
}
