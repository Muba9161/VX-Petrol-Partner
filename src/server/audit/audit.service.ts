import type { DbTransaction } from "@/db";
import { insertAuditLog, type InsertAuditLogInput } from "./audit.repository";

export async function recordAudit(
  input: InsertAuditLogInput,
  tx?: DbTransaction,
): Promise<void> {
  await insertAuditLog(input, tx);
}
