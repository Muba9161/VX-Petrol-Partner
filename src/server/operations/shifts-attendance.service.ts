import type { ChecklistEntryItem } from "@/db/schema";
import { recordAudit } from "@/server/audit/audit.service";
import type { AuthContext } from "@/server/auth/auth.types";
import { assertOutletPermission, hasOutletPermission } from "@/server/auth/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/server/lib/http";
import { findOutletById } from "@/server/outlets/outlet.repository";
import { formatDurationMinutes, formatIstTime12h, getTodayIstDateString } from "./date-utils";
import type {
  ClockInInput,
  ClockOutInput,
  CreateLeaveInput,
  CreateShiftInput,
  DecideLeaveInput,
  SaveChecklistInput,
} from "./operations.validation";
import {
  completeClockOutLog,
  findChecklistForDay,
  findLeaveByIdInOutlet,
  findOpenAttendanceForUser,
  findShiftInOutlet,
  insertClockInLog,
  insertLeaveRequest,
  insertShift,
  listAttendanceForOutlet,
  listLeavesForOutlet,
  listShiftsForOutlet,
  updateLeaveDecision,
  upsertChecklistForDay,
  verifyUserBelongsToOutletOrg,
} from "./shifts-attendance.repository";

export const DEFAULT_CHECKLIST_TEMPLATE: Omit<ChecklistEntryItem, "checked" | "checkedAt">[] = [
  { id: "c-nozzle", label: "Check dispenser nozzles & hoses for leaks", category: "safety" },
  { id: "c-fire", label: "Confirm fire extinguishers & sand buckets in place", category: "safety" },
  { id: "c-pos", label: "Verify POS & UPI payment terminal connectivity", category: "forecourt" },
  { id: "c-air", label: "Inspect air & water station pressure", category: "forecourt" },
  { id: "c-lights", label: "Check canopy lights & emergency cutoff switch", category: "safety" },
];

export async function listOutletShifts(ctx: AuthContext, outletId: string) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "shifts:read");
  const canReadAll = hasOutletPermission(ctx, outlet!.id, "shifts:write");
  const rows = await listShiftsForOutlet(org.id, outlet!.id, canReadAll ? undefined : ctx.user.id);

  return rows.map((r) => ({
    id: r.shift.id,
    outletId: r.shift.outletId,
    userId: r.shift.userId,
    userName: r.userName,
    shiftDate: r.shift.shiftDate,
    startTime: r.shift.startTime,
    endTime: r.shift.endTime,
    roleLabel: r.shift.roleLabel,
    status: r.shift.status,
  }));
}

export async function createOutletShift(
  ctx: AuthContext,
  outletId: string,
  input: CreateShiftInput,
  meta: { ipAddress: string | null },
) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "shifts:write");

  const validStaff = await verifyUserBelongsToOutletOrg(org.id, outlet!.id, input.userId);
  if (!validStaff) {
    throw new ValidationError("Selected staff member is not assigned to this outlet.", {
      userId: "Selected staff member is not assigned to this outlet.",
    });
  }

  const created = await insertShift({
    organizationId: org.id,
    outletId: outlet!.id,
    userId: input.userId,
    shiftDate: input.shiftDate,
    startTime: input.startTime,
    endTime: input.endTime,
    roleLabel: input.roleLabel,
  });

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Owner",
    action: "shift.create",
    resourceType: "staff_shift",
    resourceId: created.id,
    metadata: { outletId: outlet!.id, shiftDate: created.shiftDate },
    ipAddress: meta.ipAddress,
  });

  return created;
}

export async function listOutletAttendance(ctx: AuthContext, outletId: string) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "attendance:self");
  const canReadAll = hasOutletPermission(ctx, outlet!.id, "attendance:read_all");

  const [rows, openSession] = await Promise.all([
    listAttendanceForOutlet(org.id, outlet!.id, canReadAll ? undefined : ctx.user.id),
    findOpenAttendanceForUser(ctx.user.id),
  ]);

  return {
    activeLog:
      openSession && openSession.outletId === outlet!.id
        ? {
            id: openSession.id,
            clockInAt: openSession.clockInAt.toISOString(),
            clockInLabel: formatIstTime12h(openSession.clockInAt),
          }
        : null,
    logs: rows.map((r) => ({
      id: r.log.id,
      userId: r.log.userId,
      userName: r.userName,
      outletId: r.log.outletId,
      shiftId: r.log.shiftId,
      clockInAt: r.log.clockInAt.toISOString(),
      clockOutAt: r.log.clockOutAt ? r.log.clockOutAt.toISOString() : null,
      clockInLabel: formatIstTime12h(r.log.clockInAt),
      clockOutLabel: r.log.clockOutAt ? formatIstTime12h(r.log.clockOutAt) : null,
      durationMinutes: r.log.durationMinutes,
      durationLabel: formatDurationMinutes(r.log.durationMinutes),
      dayLabel: r.log.clockInAt.toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      notes: r.log.notes,
    })),
  };
}

export async function clockIn(
  ctx: AuthContext,
  outletId: string,
  input: ClockInInput,
  meta: { ipAddress: string | null },
) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "attendance:self");

  const existingOpen = await findOpenAttendanceForUser(ctx.user.id);
  if (existingOpen) {
    throw new ConflictError("You already have an active clock-in session.");
  }

  if (input.shiftId) {
    const shift = await findShiftInOutlet(org.id, outlet!.id, input.shiftId);
    if (!shift || shift.userId !== ctx.user.id) {
      throw new NotFoundError("Shift not found for your account at this outlet.");
    }
  }

  const now = new Date();
  const created = await insertClockInLog({
    organizationId: org.id,
    outletId: outlet!.id,
    userId: ctx.user.id,
    shiftId: input.shiftId ?? null,
    clockInAt: now,
    notes: input.notes ?? null,
  });

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Staff",
    action: "attendance.clock_in",
    resourceType: "attendance_log",
    resourceId: created.id,
    metadata: { outletId: outlet!.id },
    ipAddress: meta.ipAddress,
  });

  return {
    id: created.id,
    clockInAt: created.clockInAt.toISOString(),
    clockInLabel: formatIstTime12h(created.clockInAt),
  };
}

export async function clockOut(
  ctx: AuthContext,
  outletId: string,
  input: ClockOutInput,
  meta: { ipAddress: string | null },
) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "attendance:self");

  const open = await findOpenAttendanceForUser(ctx.user.id);
  if (!open || open.outletId !== outlet!.id) {
    throw new NotFoundError("No active clock-in session found at this outlet.");
  }

  const clockOutAt = new Date();
  const durationMinutes = Math.max(
    0,
    Math.round((clockOutAt.getTime() - open.clockInAt.getTime()) / 60_000),
  );

  const updated = await completeClockOutLog({
    logId: open.id,
    userId: ctx.user.id,
    clockOutAt,
    durationMinutes,
    notes: input.notes ?? null,
  });

  if (!updated) {
    throw new ConflictError("Clock-in session was already closed.");
  }

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Staff",
    action: "attendance.clock_out",
    resourceType: "attendance_log",
    resourceId: updated.id,
    metadata: { outletId: outlet!.id, durationMinutes },
    ipAddress: meta.ipAddress,
  });

  return {
    id: updated.id,
    clockInAt: updated.clockInAt.toISOString(),
    clockOutAt: updated.clockOutAt!.toISOString(),
    durationMinutes,
    durationLabel: formatDurationMinutes(durationMinutes),
  };
}

export async function listOutletLeaves(ctx: AuthContext, outletId: string) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "leave:request_self");
  const canReview = hasOutletPermission(ctx, outlet!.id, "leave:review");

  const rows = await listLeavesForOutlet(org.id, outlet!.id, canReview ? undefined : ctx.user.id);
  return rows.map((r) => ({
    id: r.leave.id,
    outletId: r.leave.outletId,
    userId: r.leave.userId,
    userName: r.userName,
    leaveType: r.leave.leaveType,
    startDate: r.leave.startDate,
    endDate: r.leave.endDate,
    reason: r.leave.reason,
    status: r.leave.status,
    reviewedAt: r.leave.reviewedAt ? r.leave.reviewedAt.toISOString() : null,
    createdAt: r.leave.createdAt.toISOString(),
  }));
}

export async function createOutletLeave(
  ctx: AuthContext,
  outletId: string,
  input: CreateLeaveInput,
  meta: { ipAddress: string | null },
) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "leave:request_self");

  const created = await insertLeaveRequest({
    organizationId: org.id,
    outletId: outlet!.id,
    userId: ctx.user.id,
    leaveType: input.leaveType,
    startDate: input.startDate,
    endDate: input.endDate,
    reason: input.reason,
  });

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Staff",
    action: "leave.request",
    resourceType: "leave_request",
    resourceId: created.id,
    metadata: { outletId: outlet!.id, leaveType: created.leaveType },
    ipAddress: meta.ipAddress,
  });

  return created;
}

export async function decideOutletLeave(
  ctx: AuthContext,
  outletId: string,
  leaveId: string,
  input: DecideLeaveInput,
  meta: { ipAddress: string | null },
) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "leave:review");

  const existing = await findLeaveByIdInOutlet(org.id, outlet!.id, leaveId);
  if (!existing) {
    throw new NotFoundError("Leave request not found.");
  }
  if (existing.status !== "pending") {
    throw new ConflictError("This leave request has already been reviewed.");
  }

  const updated = await updateLeaveDecision({
    organizationId: org.id,
    outletId: outlet!.id,
    leaveId,
    status: input.status,
    reviewedByUserId: ctx.user.id,
    reviewedAt: new Date(),
  });

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Manager",
    action: "leave.decide",
    resourceType: "leave_request",
    resourceId: leaveId,
    metadata: { status: input.status },
    ipAddress: meta.ipAddress,
  });

  return updated!;
}

export async function getTodayChecklist(ctx: AuthContext, outletId: string) {
  const outlet = await findOutletById(outletId);
  assertOutletPermission(ctx, outlet, "checklists:read");

  const shiftDate = getTodayIstDateString();
  const existing = await findChecklistForDay(outlet!.id, ctx.user.id, shiftDate);

  if (existing) {
    return {
      id: existing.id,
      outletId: existing.outletId,
      shiftDate: existing.shiftDate,
      items: existing.itemsJson,
      submittedAt: existing.submittedAt ? existing.submittedAt.toISOString() : null,
    };
  }

  return {
    id: null,
    outletId: outlet!.id,
    shiftDate,
    items: DEFAULT_CHECKLIST_TEMPLATE.map((t) => ({
      ...t,
      checked: false,
      checkedAt: null,
    })),
    submittedAt: null,
  };
}

export async function saveTodayChecklist(
  ctx: AuthContext,
  outletId: string,
  input: SaveChecklistInput,
  meta: { ipAddress: string | null },
) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "checklists:submit");

  if (input.submit && input.items.some((i) => !i.checked)) {
    throw new ValidationError("Complete all checklist items before submitting.");
  }

  const shiftDate = getTodayIstDateString();
  const nowIso = new Date().toISOString();
  const normalizedItems: ChecklistEntryItem[] = input.items.map((item) => ({
    id: item.id,
    label: item.label,
    category: item.category,
    checked: item.checked,
    checkedAt: item.checked ? (item.checkedAt ?? nowIso) : null,
  }));

  const saved = await upsertChecklistForDay({
    organizationId: org.id,
    outletId: outlet!.id,
    userId: ctx.user.id,
    shiftDate,
    itemsJson: normalizedItems,
    submittedAt: input.submit ? new Date() : null,
  });

  if (input.submit) {
    await recordAudit({
      organizationId: org.id,
      actorUserId: ctx.user.id,
      actorRole: ctx.memberships[0]?.role ?? "Staff",
      action: "checklist.submit",
      resourceType: "shift_checklist",
      resourceId: saved.id,
      metadata: { outletId: outlet!.id, shiftDate },
      ipAddress: meta.ipAddress,
    });
  }

  return {
    id: saved.id,
    outletId: saved.outletId,
    shiftDate: saved.shiftDate,
    items: saved.itemsJson,
    submittedAt: saved.submittedAt ? saved.submittedAt.toISOString() : null,
  };
}
