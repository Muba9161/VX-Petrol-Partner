import { eq } from "drizzle-orm";
import { hashPassword } from "@/server/lib/crypto";
import { getDb } from "./index";
import { users } from "./schema";
import type { SystemRole } from "./schema/enums";

/**
 * Returns the user with this mobile, or creates an active, verified account for it.
 * An existing account is returned unchanged: its role and password are never overwritten.
 * Shared by the database scripts (demo seed and admin bootstrap).
 */
export async function upsertUser(params: {
  name: string;
  email: string | null;
  mobile: string;
  passwordPlain: string;
  systemRole: SystemRole;
}) {
  const db = getDb();
  const [existing] = await db.select().from(users).where(eq(users.mobile, params.mobile)).limit(1);
  if (existing) return existing;

  const passwordHash = await hashPassword(params.passwordPlain);
  const now = new Date();
  const [created] = await db
    .insert(users)
    .values({
      name: params.name,
      email: params.email,
      mobile: params.mobile,
      passwordHash,
      systemRole: params.systemRole,
      emailVerifiedAt: params.email ? now : null,
      mobileVerifiedAt: now,
      status: "active",
    })
    .returning();
  return created!;
}
