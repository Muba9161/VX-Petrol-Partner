export interface FixedWindowCounterDeps {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
}

/**
 * Records one hit in a window that opens on the first hit and returns the hits so far.
 * INCR is atomic, so concurrent callers always receive distinct counts.
 */
export async function countFixedWindowHit(
  redis: FixedWindowCounterDeps,
  key: string,
  windowSeconds: number,
): Promise<number> {
  const hits = await redis.incr(key);
  if (hits === 1) await redis.expire(key, windowSeconds);
  return hits;
}
