import { RateLimitError } from "@/server/lib/http";
import { getRedis } from "./client";

export interface FixedWindowCounterDeps {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
}

interface LoginAttemptReleaseDeps {
  del(key: string): Promise<number>;
  decr(key: string): Promise<number>;
}

const LOGIN_WINDOW_SECONDS = 900; // 15 minutes
const MAX_LOGIN_ATTEMPTS_PER_IDENTITY = 5;
const MAX_LOGIN_ATTEMPTS_PER_IP = 15;
const LOGIN_RATE_LIMIT_MESSAGE = "Too many sign-in attempts. Please try again in 15 minutes.";

function loginIdentityKey(identity: string): string {
  return `login:rl:id:${identity}`;
}

function loginIpKey(ip: string): string {
  return `login:rl:ip:${ip}`;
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

/**
 * Call before the password is checked: every attempt counts, including those for unknown
 * accounts, so parallel guesses cannot outrun the limit and a 429 reveals nothing.
 */
export async function assertPasswordLoginAllowed(
  params: { normalizedIdentity: string; ipAddress: string | null },
  redis: FixedWindowCounterDeps = getRedis(),
): Promise<void> {
  if (params.ipAddress) {
    const ipHits = await countFixedWindowHit(redis, loginIpKey(params.ipAddress), LOGIN_WINDOW_SECONDS);
    if (ipHits > MAX_LOGIN_ATTEMPTS_PER_IP) {
      throw new RateLimitError(LOGIN_RATE_LIMIT_MESSAGE);
    }
  }

  const identityHits = await countFixedWindowHit(
    redis,
    loginIdentityKey(params.normalizedIdentity),
    LOGIN_WINDOW_SECONDS,
  );
  if (identityHits > MAX_LOGIN_ATTEMPTS_PER_IDENTITY) {
    throw new RateLimitError(LOGIN_RATE_LIMIT_MESSAGE);
  }
}

/**
 * Call after a successful sign-in: only failures should use up the limits, so staff who share
 * one outlet network at shift change are not locked out by each other's sign-ins.
 */
export async function releasePasswordLoginAttempt(
  params: { normalizedIdentity: string; ipAddress: string | null },
  redis: LoginAttemptReleaseDeps = getRedis(),
): Promise<void> {
  await redis.del(loginIdentityKey(params.normalizedIdentity));
  if (params.ipAddress) await redis.decr(loginIpKey(params.ipAddress));
}

const DEVICE_LOGIN_WINDOW_SECONDS = 900; // 15 minutes
const MAX_DEVICE_LOGINS_PER_TOKEN = 10;
const MAX_DEVICE_LOGINS_PER_IP = 30;
const DEVICE_LOGIN_RATE_LIMIT_MESSAGE = "Too many attempts. Please try again in 15 minutes.";

/** Call before a device token is looked up: every attempt counts, valid or not. */
export async function assertDeviceLoginAllowed(
  params: { tokenHash: string; ipAddress: string | null },
  redis: FixedWindowCounterDeps = getRedis(),
): Promise<void> {
  if (params.ipAddress) {
    const ipHits = await countFixedWindowHit(
      redis,
      `device:rl:ip:${params.ipAddress}`,
      DEVICE_LOGIN_WINDOW_SECONDS,
    );
    if (ipHits > MAX_DEVICE_LOGINS_PER_IP) throw new RateLimitError(DEVICE_LOGIN_RATE_LIMIT_MESSAGE);
  }

  const tokenHits = await countFixedWindowHit(
    redis,
    `device:rl:token:${params.tokenHash}`,
    DEVICE_LOGIN_WINDOW_SECONDS,
  );
  if (tokenHits > MAX_DEVICE_LOGINS_PER_TOKEN) {
    throw new RateLimitError(DEVICE_LOGIN_RATE_LIMIT_MESSAGE);
  }
}
