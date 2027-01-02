import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getServerEnv } from "@/server/config/env";
import * as schema from "./schema";

type GlobalWithDb = typeof globalThis & {
  __ppPgPool?: Pool;
};

function getPool(): Pool {
  const g = globalThis as GlobalWithDb;
  if (!g.__ppPgPool) {
    const { DATABASE_URL } = getServerEnv();
    g.__ppPgPool = new Pool({
      connectionString: DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
    });
  }
  return g.__ppPgPool;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}

export type Database = ReturnType<typeof getDb>;
export type DbTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export async function closeDbPool(): Promise<void> {
  const g = globalThis as GlobalWithDb;
  if (g.__ppPgPool) {
    await g.__ppPgPool.end();
    g.__ppPgPool = undefined;
  }
}
