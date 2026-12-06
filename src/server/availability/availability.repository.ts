import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  availabilityLogs,
  organizations,
  outletFuelAvailability,
  outlets,
  saarthiSyncLogs,
  users,
} from "@/db/schema";
import type {
  AvailabilitySource,
  AvailabilityState,
  FuelCode,
  SaarthiSyncStatus,
  SaarthiSyncType,
} from "@/db/schema/enums";

export async function findOrganizationById(organizationId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);
  return row ?? null;
}

export async function findOutletWithOrganizationById(outletId: string) {
  const db = getDb();
  const [row] = await db
    .select({ outlet: outlets, organization: organizations })
    .from(outlets)
    .innerJoin(organizations, eq(outlets.organizationId, organizations.id))
    .where(eq(outlets.id, outletId))
    .limit(1);
  return row ?? null;
}

export async function listEligibleOutletsWithOrganizations() {
  const db = getDb();
  return db
    .select({ outlet: outlets, organization: organizations })
    .from(outlets)
    .innerJoin(organizations, eq(outlets.organizationId, organizations.id))
    .where(
      and(
        eq(organizations.status, "active"),
        eq(outlets.verificationStatus, "verified"),
        eq(outlets.saarthiVisibilityEnabled, true),
        eq(outlets.isOpen, true),
        isNotNull(outlets.latitude),
        isNotNull(outlets.longitude),
      ),
    );
}

export async function listAvailabilityRowsForOutlet(outletId: string) {
  const db = getDb();
  return db
    .select()
    .from(outletFuelAvailability)
    .where(eq(outletFuelAvailability.outletId, outletId));
}

export async function listAvailabilityRowsForOutlets(outletIds: string[]) {
  if (outletIds.length === 0) return [];
  const db = getDb();
  return db
    .select()
    .from(outletFuelAvailability)
    .where(inArray(outletFuelAvailability.outletId, outletIds));
}

export async function listAvailabilityLogsForOutlet(outletId: string, limit = 30) {
  const db = getDb();
  return db
    .select({
      log: availabilityLogs,
      updatedByName: users.name,
    })
    .from(availabilityLogs)
    .leftJoin(users, eq(availabilityLogs.updatedByUserId, users.id))
    .where(eq(availabilityLogs.outletId, outletId))
    .orderBy(desc(availabilityLogs.createdAt))
    .limit(limit);
}

export async function listSaarthiSyncLogsForOutlet(outletId: string, limit = 20) {
  const db = getDb();
  return db
    .select()
    .from(saarthiSyncLogs)
    .where(eq(saarthiSyncLogs.outletId, outletId))
    .orderBy(desc(saarthiSyncLogs.createdAt))
    .limit(limit);
}

export async function upsertAvailabilityAndLogTx(params: {
  organizationId: string;
  outletId: string;
  updatedByUserId: string | null;
  updateSource: AvailabilitySource;
  reportedAt: Date;
  updates: Array<{
    fuelCode: FuelCode;
    previousState: AvailabilityState | null;
    newState: AvailabilityState;
    note: string | null;
  }>;
}) {
  const db = getDb();
  return db.transaction(async (tx) => {
    for (const item of params.updates) {
      await tx
        .insert(outletFuelAvailability)
        .values({
          organizationId: params.organizationId,
          outletId: params.outletId,
          fuelCode: item.fuelCode,
          state: item.newState,
          updatedByUserId: params.updatedByUserId,
          updateSource: params.updateSource,
          note: item.note,
          reportedAt: params.reportedAt,
          updatedAt: params.reportedAt,
        })
        .onConflictDoUpdate({
          target: [outletFuelAvailability.outletId, outletFuelAvailability.fuelCode],
          set: {
            state: item.newState,
            updatedByUserId: params.updatedByUserId,
            updateSource: params.updateSource,
            note: item.note,
            reportedAt: params.reportedAt,
            updatedAt: params.reportedAt,
          },
        });
    }

    if (params.updates.length > 0) {
      await tx.insert(availabilityLogs).values(
        params.updates.map((item) => ({
          organizationId: params.organizationId,
          outletId: params.outletId,
          fuelCode: item.fuelCode,
          previousState: item.previousState,
          newState: item.newState,
          updatedByUserId: params.updatedByUserId,
          updateSource: params.updateSource,
          note: item.note,
          createdAt: params.reportedAt,
        })),
      );
    }
  });
}

export async function insertSaarthiSyncLog(params: {
  organizationId: string;
  outletId: string;
  syncType: SaarthiSyncType;
  eligible: boolean;
  payloadSnapshot: Record<string, unknown> | null;
  status: SaarthiSyncStatus;
  errorMessage?: string | null;
}) {
  const db = getDb();
  const [row] = await db
    .insert(saarthiSyncLogs)
    .values({
      organizationId: params.organizationId,
      outletId: params.outletId,
      syncType: params.syncType,
      eligible: params.eligible,
      payloadSnapshot: params.payloadSnapshot,
      status: params.status,
      errorMessage: params.errorMessage ?? null,
    })
    .returning();
  return row!;
}
