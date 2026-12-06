import Redis from "ioredis";
import { getServerEnv } from "@/server/config/env";

type GlobalWithRedis = typeof globalThis & {
  __ppRedis?: Redis;
};

export function getRedis(): Redis {
  const g = globalThis as GlobalWithRedis;
  if (!g.__ppRedis) {
    const { REDIS_URL } = getServerEnv();
    const client = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      lazyConnect: true,
    });
    client.on("error", (err) => {
      if (process.env.NODE_ENV !== "test") {
        console.error("[redis] connection error:", err.message);
      }
    });
    g.__ppRedis = client;
  }
  return g.__ppRedis;
}

export async function closeRedis(): Promise<void> {
  const g = globalThis as GlobalWithRedis;
  if (g.__ppRedis) {
    await g.__ppRedis.quit().catch(() => g.__ppRedis?.disconnect());
    g.__ppRedis = undefined;
  }
}
