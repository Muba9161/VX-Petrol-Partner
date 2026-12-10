import { getDb, type DbTransaction } from "@/db";
import { auditLogs } from "@/db/schema";

export interface InsertAuditLogInput {
  organizationId: string | null;
  actorUserId: string | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function insertAuditLog(
  input: InsertAuditLogInput,
  tx?: DbTransaction,
): Promise<void> {
  const executor = tx ?? getDb();
  await executor.insert(auditLogs).values({
    organizationId: input.organizationId,
    actorUserId: input.actorUserId,
    actorRole: input.actorRole,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    metadata: input.metadata ?? {},
    ipAddress: input.ipAddress ?? null,
  });
}
