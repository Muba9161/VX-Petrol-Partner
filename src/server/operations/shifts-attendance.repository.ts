import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  attendanceLogs,
  leaveRequests,
  outletMemberships,
  shiftChecklists,
  staffShifts,
  users,
  type ChecklistEntryItem,
} from "@/db/schema";
import type { LeaveStatus, LeaveType, ShiftStatus } from "@/db/schema/enums";

export async function verifyUserBelongsToOutletOrg(
  organizationId: string,
  outletId: string,
  userId: string,
): Promise<boolean> {
  const db = getDb();
  const [row] = await db
    .select({ id: outletMemberships.id })
    .from(outletMemberships)
    .where(
      and(
        eq(outletMemberships.organizationId, organizationId),
        eq(outletMemberships.userId, userId),
        eq(outletMemberships.status, "active"),
      ),
    )
    .limit(1);
  if (!row) return false;

  const memberships = await db
    .select({ outletId: outletMemberships.outletId })
    .from(outletMemberships)
    .where(
      and(
        eq(outletMemberships.organizationId, organizationId),
        eq(outletMemberships.userId, userId),
        eq(outletMemberships.status, "active"),
      ),
    );
  return memberships.some((m) => m.outletId === null || m.outletId === outletId);
}

export async function listShiftsForOutlet(
  organizationId: string,
  outletId: string,
  onlyUserId?: string,
) {
  const db = getDb();
  const whereClause = onlyUserId
    ? and(
        eq(staffShifts.organizationId, organizationId),
        eq(staffShifts.outletId, outletId),
        eq(staffShifts.userId, onlyUserId),
      )
    : and(
        eq(staffShifts.organizationId, organizationId),
        eq(staffShifts.outletId, outletId),
      );

  return db
    .select({
      shift: staffShifts,
      userName: users.name,
    })
    .from(staffShifts)
    .innerJoin(users, eq(staffShifts.userId, users.id))
    .where(whereClause)
    .orderBy(desc(staffShifts.shiftDate), desc(staffShifts.createdAt))
    .limit(100);
}

export async function insertShift(params: {
  organizationId: string;
  outletId: string;
  userId: string;
  shiftDate: string;
  startTime: string;
  endTime: string;
  roleLabel: string;
  status?: ShiftStatus;
}) {
  const db = getDb();
  const [row] = await db
    .insert(staffShifts)
    .values({ ...params, status: params.status ?? "scheduled" })
    .returning();
  return row!;
}

export async function findShiftInOutlet(
  organizationId: string,
  outletId: string,
  shiftId: string,
) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(staffShifts)
    .where(
      and(
        eq(staffShifts.id, shiftId),
        eq(staffShifts.organizationId, organizationId),
        eq(staffShifts.outletId, outletId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function listAttendanceForOutlet(
  organizationId: string,
  outletId: string,
  onlyUserId?: string,
) {
  const db = getDb();
  const whereClause = onlyUserId
    ? and(
        eq(attendanceLogs.organizationId, organizationId),
        eq(attendanceLogs.outletId, outletId),
        eq(attendanceLogs.userId, onlyUserId),
      )
    : and(
        eq(attendanceLogs.organizationId, organizationId),
        eq(attendanceLogs.outletId, outletId),
      );

  return db
    .select({
      log: attendanceLogs,
      userName: users.name,
    })
    .from(attendanceLogs)
    .innerJoin(users, eq(attendanceLogs.userId, users.id))
    .where(whereClause)
    .orderBy(desc(attendanceLogs.clockInAt))
    .limit(100);
}

export async function findOpenAttendanceForUser(userId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(attendanceLogs)
    .where(and(eq(attendanceLogs.userId, userId), isNull(attendanceLogs.clockOutAt)))
    .limit(1);
  return row ?? null;
}

export async function insertClockInLog(params: {
  organizationId: string;
  outletId: string;
  userId: string;
  shiftId: string | null;
  clockInAt: Date;
  notes: string | null;
}) {
  const db = getDb();
  const [row] = await db.insert(attendanceLogs).values(params).returning();
  return row!;
}

export async function completeClockOutLog(params: {
  logId: string;
  userId: string;
  clockOutAt: Date;
  durationMinutes: number;
  notes: string | null;
}) {
  const db = getDb();
  const [row] = await db
    .update(attendanceLogs)
    .set({
      clockOutAt: params.clockOutAt,
      durationMinutes: params.durationMinutes,
      ...(params.notes ? { notes: params.notes } : {}),
    })
    .where(
      and(
        eq(attendanceLogs.id, params.logId),
        eq(attendanceLogs.userId, params.userId),
        isNull(attendanceLogs.clockOutAt),
      ),
    )
    .returning();
  return row ?? null;
}

export async function listLeavesForOutlet(
  organizationId: string,
  outletId: string,
  onlyUserId?: string,
) {
  const db = getDb();
  const whereClause = onlyUserId
    ? and(
        eq(leaveRequests.organizationId, organizationId),
        eq(leaveRequests.outletId, outletId),
        eq(leaveRequests.userId, onlyUserId),
      )
    : and(
        eq(leaveRequests.organizationId, organizationId),
        eq(leaveRequests.outletId, outletId),
      );

  return db
    .select({
      leave: leaveRequests,
      userName: users.name,
    })
    .from(leaveRequests)
    .innerJoin(users, eq(leaveRequests.userId, users.id))
    .where(whereClause)
    .orderBy(desc(leaveRequests.createdAt))
    .limit(100);
}

export async function insertLeaveRequest(params: {
  organizationId: string;
  outletId: string;
  userId: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}) {
  const db = getDb();
  const [row] = await db
    .insert(leaveRequests)
    .values({ ...params, status: "pending" })
    .returning();
  return row!;
}

export async function findLeaveByIdInOutlet(
  organizationId: string,
  outletId: string,
  leaveId: string,
) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(leaveRequests)
    .where(
      and(
        eq(leaveRequests.id, leaveId),
        eq(leaveRequests.organizationId, organizationId),
        eq(leaveRequests.outletId, outletId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function updateLeaveDecision(params: {
  organizationId: string;
  outletId: string;
  leaveId: string;
  status: LeaveStatus;
  reviewedByUserId: string;
  reviewedAt: Date;
}) {
  const db = getDb();
  const [row] = await db
    .update(leaveRequests)
    .set({
      status: params.status,
      reviewedByUserId: params.reviewedByUserId,
      reviewedAt: params.reviewedAt,
    })
    .where(
      and(
        eq(leaveRequests.id, params.leaveId),
        eq(leaveRequests.organizationId, params.organizationId),
        eq(leaveRequests.outletId, params.outletId),
      ),
    )
    .returning();
  return row ?? null;
}

export async function findChecklistForDay(
  outletId: string,
  userId: string,
  shiftDate: string,
) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(shiftChecklists)
    .where(
      and(
        eq(shiftChecklists.outletId, outletId),
        eq(shiftChecklists.userId, userId),
        eq(shiftChecklists.shiftDate, shiftDate),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function upsertChecklistForDay(params: {
  organizationId: string;
  outletId: string;
  userId: string;
  shiftDate: string;
  itemsJson: ChecklistEntryItem[];
  submittedAt: Date | null;
}) {
  const db = getDb();
  const existing = await findChecklistForDay(params.outletId, params.userId, params.shiftDate);
  if (existing) {
    const [updated] = await db
      .update(shiftChecklists)
      .set({
        itemsJson: params.itemsJson,
        submittedAt: params.submittedAt ?? existing.submittedAt,
      })
      .where(eq(shiftChecklists.id, existing.id))
      .returning();
    return updated!;
  }

  const [created] = await db.insert(shiftChecklists).values(params).returning();
  return created!;
}
