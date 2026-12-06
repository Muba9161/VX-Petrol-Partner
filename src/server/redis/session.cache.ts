import { getRedis } from "./client";

export type CachedSessionState = "active" | "revoked";

export interface CachedSessionEntry {
  userId: string;
  status: CachedSessionState;
}

const DEFAULT_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function sessionCacheKey(jti: string): string {
  return `session:${jti}`;
}

export async function cacheActiveSession(
  jti: string,
  userId: string,
  ttlSeconds = DEFAULT_SESSION_TTL_SECONDS,
): Promise<void> {
  const redis = getRedis();
  const payload: CachedSessionEntry = { userId, status: "active" };
  await redis.set(sessionCacheKey(jti), JSON.stringify(payload), "EX", ttlSeconds);
}

export async function getCachedSession(jti: string): Promise<CachedSessionEntry | null> {
  const redis = getRedis();
  const raw = await redis.get(sessionCacheKey(jti));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CachedSessionEntry;
  } catch {
    return null;
  }
}

export async function markSessionRevokedInCache(
  jti: string,
  userId: string,
  ttlSeconds = DEFAULT_SESSION_TTL_SECONDS,
): Promise<void> {
  const redis = getRedis();
  const payload: CachedSessionEntry = { userId, status: "revoked" };
  await redis.set(sessionCacheKey(jti), JSON.stringify(payload), "EX", ttlSeconds);
}
