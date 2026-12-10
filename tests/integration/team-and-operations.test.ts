import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { InviteAcceptAccount } from "@/server/auth/auth.types";
import type {
  EquipmentCategory,
  EquipmentStatus,
  LeaveStatus,
  LeaveType,
  MembershipRole,
  MembershipStatus,
  ShiftStatus,
  TicketPriority,
  TicketStatus,
} from "@/db/schema/enums";
import type { ChecklistEntryItem } from "@/db/schema/operations";
import { resetServerEnvCache } from "@/server/config/env";
import { hashToken } from "@/server/lib/crypto";

const mem = {
  users: [] as {
    id: string;
    name: string;
    email: string | null;
    mobile: string;
    passwordHash: string | null;
    systemRole: "USER" | "VORLDX_ADMIN" | "COMPLIANCE_REVIEWER";
    emailVerifiedAt: Date | null;
    mobileVerifiedAt: Date | null;
    status: "active" | "suspended";
    createdAt: Date;
    updatedAt: Date;
  }[],
  orgs: [] as {
    id: string;
    ownerUserId: string;
    name: string;
    status: "active" | "suspended";
    foundingOfferClaimed: boolean;
    createdAt: Date;
    updatedAt: Date;
  }[],
  entities: [] as {
    id: string;
    organizationId: string;
    legalName: string;
    entityType: "proprietorship" | "partnership" | "llp" | "pvt_ltd" | "public_ltd";
    panEncrypted: string;
    panMasked: string;
    panHash: string;
    gstin: string | null;
    createdAt: Date;
    updatedAt: Date;
  }[],
  outlets: [] as {
    id: string;
    organizationId: string;
    businessEntityId: string;
    name: string;
    label: string;
    omcBrand: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    latitude: number | null;
    longitude: number | null;
    hours: string;
    fuels: ("petrol" | "diesel" | "cng")[];
    facilities: string[];
    isOpen: boolean;
    saarthiVisibilityEnabled: boolean;
    verificationStatus: "unverified" | "in_review" | "verified" | "action_required";
    createdAt: Date;
    updatedAt: Date;
  }[],
  memberships: [] as {
    id: string;
    organizationId: string;
    userId: string;
    outletId: string | null;
    role: MembershipRole;
    status: MembershipStatus;
    createdAt: Date;
    updatedAt: Date;
  }[],
  invites: [] as {
    id: string;
    organizationId: string;
    outletId: string | null;
    name: string;
    mobile: string;
    role: MembershipRole;
    tokenHash: string;
    invitedByUserId: string;
    expiresAt: Date;
    acceptedAt: Date | null;
    createdAt: Date;
  }[],
  sessions: [] as {
    id: string;
    userId: string;
    tokenJti: string;
    expiresAt: Date;
    revokedAt: Date | null;
    userAgent: string | null;
    ipAddress: string | null;
    createdAt: Date;
  }[],
  shifts: [] as {
    id: string;
    organizationId: string;
    outletId: string;
    userId: string;
    shiftDate: string;
    startTime: string;
    endTime: string;
    roleLabel: string;
    status: ShiftStatus;
    createdAt: Date;
    updatedAt: Date;
  }[],
  attendance: [] as {
    id: string;
    organizationId: string;
    outletId: string;
    userId: string;
    shiftId: string | null;
    clockInAt: Date;
    clockOutAt: Date | null;
    durationMinutes: number | null;
    notes: string | null;
    createdAt: Date;
  }[],
  leaves: [] as {
    id: string;
    organizationId: string;
    outletId: string;
    userId: string;
    leaveType: LeaveType;
    startDate: string;
    endDate: string;
    reason: string;
    status: LeaveStatus;
    reviewedByUserId: string | null;
    reviewedAt: Date | null;
    createdAt: Date;
  }[],
  checklists: [] as {
    id: string;
    organizationId: string;
    outletId: string;
    userId: string;
    shiftDate: string;
    itemsJson: ChecklistEntryItem[];
    submittedAt: Date | null;
    createdAt: Date;
  }[],
  equipment: [] as {
    id: string;
    organizationId: string;
    outletId: string;
    name: string;
    category: EquipmentCategory;
    serialOrCode: string;
    installedAt: string | null;
    warrantyUntil: string | null;
    status: EquipmentStatus;
    lastServicedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }[],
  tickets: [] as {
    id: string;
    organizationId: string;
    outletId: string;
    equipmentId: string | null;
    title: string;
    description: string;
    priority: TicketPriority;
    status: TicketStatus;
    reportedByUserId: string;
    assignedToUserId: string | null;
    resolutionNotes: string | null;
    resolvedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }[],
  sessionCache: new Map<string, { userId: string; status: "active" | "revoked" }>(),
  auditLogs: [] as Record<string, unknown>[],
};

vi.mock("@/server/audit/audit.service", () => ({
  recordAudit: vi.fn(async (input: Record<string, unknown>) => {
    mem.auditLogs.push(input);
  }),
}));

vi.mock("@/server/redis/session.cache", () => ({
  cacheActiveSession: vi.fn(async (jti: string, userId: string) => {
    mem.sessionCache.set(jti, { userId, status: "active" });
  }),
  getCachedSession: vi.fn(async (jti: string) => mem.sessionCache.get(jti) ?? null),
  markSessionRevokedInCache: vi.fn(async (jti: string, userId: string) => {
    mem.sessionCache.set(jti, { userId, status: "revoked" });
  }),
}));

vi.mock("@/server/auth/auth.repository", () => ({
  findUserByEmail: vi.fn(async (email: string) =>
    mem.users.find((u) => u.email?.toLowerCase() === email.toLowerCase()) ?? null,
  ),
  findUserByMobile: vi.fn(async (mobile: string) =>
    mem.users.find((u) => u.mobile === mobile) ?? null,
  ),
  findUserById: vi.fn(async (id: string) => mem.users.find((u) => u.id === id) ?? null),
  createOwnerAccountTx: vi.fn(async (params: {
    name: string;
    email: string;
    mobile: string;
    passwordHash: string;
    organizationName: string;
  }) => {
    const now = new Date();
    const user = {
      id: crypto.randomUUID(),
      name: params.name,
      email: params.email,
      mobile: params.mobile,
      passwordHash: params.passwordHash,
      systemRole: "USER" as const,
      emailVerifiedAt: null,
      mobileVerifiedAt: null,
      status: "active" as const,
      createdAt: now,
      updatedAt: now,
    };
    const org = {
      id: crypto.randomUUID(),
      ownerUserId: user.id,
      name: params.organizationName,
      status: "active" as const,
      foundingOfferClaimed: false,
      createdAt: now,
      updatedAt: now,
    };
    const membership = {
      id: crypto.randomUUID(),
      organizationId: org.id,
      userId: user.id,
      outletId: null,
      role: "Owner" as const,
      status: "active" as const,
      createdAt: now,
      updatedAt: now,
    };
    mem.users.push(user);
    mem.orgs.push(org);
    mem.memberships.push(membership);
    return { user, organization: org, membership };
  }),
  insertSession: vi.fn(async (params: {
    userId: string;
    tokenJti: string;
    expiresAt: Date;
    userAgent: string | null;
    ipAddress: string | null;
  }) => {
    const s = { id: crypto.randomUUID(), ...params, revokedAt: null, createdAt: new Date() };
    mem.sessions.push(s);
    return s;
  }),
  findSessionByJti: vi.fn(async (jti: string) =>
    mem.sessions.find((s) => s.tokenJti === jti) ?? null,
  ),
  revokeSessionByJti: vi.fn(async () => null),
  revokeAllUserSessions: vi.fn(async () => []),
  updateUserPassword: vi.fn(async () => undefined),
  loadUserTenantContext: vi.fn(async (userId: string) => {
    const memberships = mem.memberships.filter(
      (m) => m.userId === userId && m.status === "active",
    );
    if (memberships.length === 0) {
      const org = mem.orgs.find((o) => o.ownerUserId === userId) ?? null;
      return { organization: org, memberships: [] };
    }
    const orgId = memberships[0]!.organizationId;
    const org = mem.orgs.find((o) => o.id === orgId) ?? null;
    return { organization: org, memberships: memberships.filter((m) => m.organizationId === orgId) };
  }),
  findInviteWithContextByHash: vi.fn(async (tokenHash: string) => {
    const invite = mem.invites.find((i) => i.tokenHash === tokenHash);
    if (!invite) return null;
    const org = mem.orgs.find((o) => o.id === invite.organizationId)!;
    const outlet = invite.outletId
      ? mem.outlets.find((o) => o.id === invite.outletId) ?? null
      : null;
    return { invite, organizationName: org.name, outletName: outlet?.name ?? null };
  }),
  acceptInviteTx: vi.fn(async (params: {
    inviteId: string;
    organizationId: string;
    outletId: string | null;
    name: string;
    mobile: string;
    role: MembershipRole;
    account: InviteAcceptAccount;
  }) => {
    const now = new Date();
    const existing = mem.users.find((u) => u.mobile === params.mobile);
    let user: (typeof mem.users)[number];
    if (params.account.kind === "existing") {
      if (!existing || existing.id !== params.account.userId) return null;
      user = existing;
    } else {
      if (existing) return null;
      user = {
        id: crypto.randomUUID(),
        name: params.name,
        email: null,
        mobile: params.mobile,
        passwordHash: params.account.passwordHash,
        systemRole: "USER" as const,
        emailVerifiedAt: null,
        mobileVerifiedAt: now,
        status: "active" as const,
        createdAt: now,
        updatedAt: now,
      };
      mem.users.push(user);
    }
    mem.memberships.push({
      id: crypto.randomUUID(),
      organizationId: params.organizationId,
      userId: user.id,
      outletId: params.outletId,
      role: params.role,
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    const inv = mem.invites.find((i) => i.id === params.inviteId);
    if (inv) inv.acceptedAt = now;
    return user;
  }),
}));

vi.mock("@/server/entities/entity.repository", () => ({
  listBusinessEntitiesByOrg: vi.fn(async (orgId: string) =>
    mem.entities.filter((e) => e.organizationId === orgId),
  ),
  findBusinessEntityInOrg: vi.fn(async (orgId: string, entityId: string) =>
    mem.entities.find((e) => e.id === entityId && e.organizationId === orgId) ?? null,
  ),
  findBusinessEntityByPanHash: vi.fn(async (orgId: string, panHash: string) =>
    mem.entities.find((e) => e.organizationId === orgId && e.panHash === panHash) ?? null,
  ),
  insertBusinessEntity: vi.fn(async (params: Omit<(typeof mem.entities)[0], "id" | "createdAt" | "updatedAt">) => {
    const now = new Date();
    const row = { id: crypto.randomUUID(), ...params, createdAt: now, updatedAt: now };
    mem.entities.push(row);
    return row;
  }),
  updateBusinessEntityInOrg: vi.fn(async () => null),
}));

vi.mock("@/server/outlets/outlet.repository", () => ({
  listOutletsByOrg: vi.fn(async (orgId: string) =>
    mem.outlets.filter((o) => o.organizationId === orgId),
  ),
  listOutletsByEntityInOrg: vi.fn(async () => []),
  findOutletById: vi.fn(async (outletId: string) =>
    mem.outlets.find((o) => o.id === outletId) ?? null,
  ),
  findOutletByLabelInOrg: vi.fn(async () => null),
  insertOutlet: vi.fn(async (params: Omit<(typeof mem.outlets)[0], "id" | "saarthiVisibilityEnabled" | "verificationStatus" | "createdAt" | "updatedAt">) => {
    const now = new Date();
    const row = {
      id: crypto.randomUUID(),
      ...params,
      saarthiVisibilityEnabled: false,
      verificationStatus: "unverified" as const,
      createdAt: now,
      updatedAt: now,
    };
    mem.outlets.push(row);
    return row;
  }),
  updateOutletInOrg: vi.fn(async () => null),
}));

vi.mock("@/server/documents/document.repository", () => ({
  syncOutletDocumentsTx: vi.fn(async () => undefined),
  recomputeOutletVerificationStatus: vi.fn(async () => "unverified"),
  listOutletDocumentsByOutlet: vi.fn(async () => ({
    docs: [],
    versionsById: new Map(),
    countsByDocId: new Map(),
  })),
  findOutletDocumentContextById: vi.fn(async () => null),
  listVersionsAndReviewsForDoc: vi.fn(async () => ({ versions: [], reviews: [] })),
  getNextVersionNumber: vi.fn(async () => 1),
  createDocumentVersionTx: vi.fn(),
  persistVerificationResultTx: vi.fn(),
  findVersionForDocument: vi.fn(async () => null),
  queryAdminReviews: vi.fn(async () => ({ rows: [], total: 0 })),
  applyReviewerDecisionTx: vi.fn(),
}));

vi.mock("@/server/team/team.repository", () => ({
  listTeamMemberships: vi.fn(async (orgId: string, permittedOutlets: string[] | null) =>
    mem.memberships
      .filter(
        (m) =>
          m.organizationId === orgId &&
          (permittedOutlets === null || (m.outletId !== null && permittedOutlets.includes(m.outletId))),
      )
      .map((membership) => ({
        membership,
        userName: mem.users.find((u) => u.id === membership.userId)?.name ?? "",
        userMobile: mem.users.find((u) => u.id === membership.userId)?.mobile ?? "",
        userEmail: mem.users.find((u) => u.id === membership.userId)?.email ?? null,
        outletLabel: membership.outletId
          ? mem.outlets.find((o) => o.id === membership.outletId)?.label ?? null
          : null,
      })),
  ),
  listPendingStaffInvites: vi.fn(async (orgId: string) =>
    mem.invites
      .filter((i) => i.organizationId === orgId && i.acceptedAt === null)
      .map((invite) => ({
        invite,
        outletLabel: invite.outletId
          ? mem.outlets.find((o) => o.id === invite.outletId)?.label ?? null
          : null,
      })),
  ),
  findActiveMembershipByMobileInOrg: vi.fn(async (orgId: string, mobile: string) => {
    const user = mem.users.find((u) => u.mobile === mobile);
    if (!user) return null;
    return (
      mem.memberships.find(
        (m) => m.organizationId === orgId && m.userId === user.id && m.status === "active",
      ) ?? null
    );
  }),
  insertStaffInvite: vi.fn(async (params: Omit<(typeof mem.invites)[0], "id" | "acceptedAt" | "createdAt">) => {
    const inv = { id: crypto.randomUUID(), ...params, acceptedAt: null, createdAt: new Date() };
    mem.invites.push(inv);
    return inv;
  }),
  findMembershipById: vi.fn(async (id: string) =>
    mem.memberships.find((m) => m.id === id) ?? null,
  ),
  countActiveOwnersInOrg: vi.fn(async (orgId: string) =>
    mem.memberships.filter(
      (m) => m.organizationId === orgId && m.role === "Owner" && m.status === "active",
    ).length,
  ),
  updateMembershipById: vi.fn(async (orgId: string, id: string, patch: { role?: MembershipRole; status?: MembershipStatus }) => {
    const m = mem.memberships.find((x) => x.id === id && x.organizationId === orgId);
    if (!m) return null;
    Object.assign(m, patch, { updatedAt: new Date() });
    return m;
  }),
}));

vi.mock("@/server/operations/shifts-attendance.repository", () => ({
  verifyUserBelongsToOutletOrg: vi.fn(async (orgId: string, outletId: string, userId: string) =>
    mem.memberships.some(
      (m) =>
        m.organizationId === orgId &&
        m.userId === userId &&
        m.status === "active" &&
        (m.outletId === null || m.outletId === outletId),
    ),
  ),
  listShiftsForOutlet: vi.fn(async (orgId: string, outletId: string, onlyUserId?: string) =>
    mem.shifts
      .filter(
        (s) =>
          s.organizationId === orgId &&
          s.outletId === outletId &&
          (!onlyUserId || s.userId === onlyUserId),
      )
      .map((shift) => ({
        shift,
        userName: mem.users.find((u) => u.id === shift.userId)?.name ?? "",
      })),
  ),
  insertShift: vi.fn(async (params: Omit<(typeof mem.shifts)[0], "id" | "status" | "createdAt" | "updatedAt">) => {
    const now = new Date();
    const row = { id: crypto.randomUUID(), ...params, status: "scheduled" as const, createdAt: now, updatedAt: now };
    mem.shifts.push(row);
    return row;
  }),
  findShiftInOutlet: vi.fn(async (orgId: string, outletId: string, shiftId: string) =>
    mem.shifts.find((s) => s.id === shiftId && s.organizationId === orgId && s.outletId === outletId) ?? null,
  ),
  listAttendanceForOutlet: vi.fn(async (orgId: string, outletId: string, onlyUserId?: string) =>
    mem.attendance
      .filter(
        (a) =>
          a.organizationId === orgId &&
          a.outletId === outletId &&
          (!onlyUserId || a.userId === onlyUserId),
      )
      .map((log) => ({
        log,
        userName: mem.users.find((u) => u.id === log.userId)?.name ?? "",
      })),
  ),
  findOpenAttendanceForUser: vi.fn(async (userId: string) =>
    mem.attendance.find((a) => a.userId === userId && a.clockOutAt === null) ?? null,
  ),
  insertClockInLog: vi.fn(async (params: Omit<(typeof mem.attendance)[0], "id" | "clockOutAt" | "durationMinutes" | "createdAt">) => {
    const row = {
      id: crypto.randomUUID(),
      ...params,
      clockOutAt: null,
      durationMinutes: null,
      createdAt: new Date(),
    };
    mem.attendance.push(row);
    return row;
  }),
  completeClockOutLog: vi.fn(async (params: {
    logId: string;
    userId: string;
    clockOutAt: Date;
    durationMinutes: number;
    notes: string | null;
  }) => {
    const row = mem.attendance.find(
      (a) => a.id === params.logId && a.userId === params.userId && a.clockOutAt === null,
    );
    if (!row) return null;
    row.clockOutAt = params.clockOutAt;
    row.durationMinutes = params.durationMinutes;
    if (params.notes) row.notes = params.notes;
    return row;
  }),
  listLeavesForOutlet: vi.fn(async (orgId: string, outletId: string, onlyUserId?: string) =>
    mem.leaves
      .filter(
        (l) =>
          l.organizationId === orgId &&
          l.outletId === outletId &&
          (!onlyUserId || l.userId === onlyUserId),
      )
      .map((leave) => ({
        leave,
        userName: mem.users.find((u) => u.id === leave.userId)?.name ?? "",
      })),
  ),
  insertLeaveRequest: vi.fn(async (params: Omit<(typeof mem.leaves)[0], "id" | "status" | "reviewedByUserId" | "reviewedAt" | "createdAt">) => {
    const row = {
      id: crypto.randomUUID(),
      ...params,
      status: "pending" as const,
      reviewedByUserId: null,
      reviewedAt: null,
      createdAt: new Date(),
    };
    mem.leaves.push(row);
    return row;
  }),
  findLeaveByIdInOutlet: vi.fn(async (orgId: string, outletId: string, leaveId: string) =>
    mem.leaves.find((l) => l.id === leaveId && l.organizationId === orgId && l.outletId === outletId) ?? null,
  ),
  updateLeaveDecision: vi.fn(async (params: {
    organizationId: string;
    outletId: string;
    leaveId: string;
    status: LeaveStatus;
    reviewedByUserId: string;
    reviewedAt: Date;
  }) => {
    const row = mem.leaves.find(
      (l) => l.id === params.leaveId && l.organizationId === params.organizationId && l.outletId === params.outletId,
    );
    if (!row) return null;
    row.status = params.status;
    row.reviewedByUserId = params.reviewedByUserId;
    row.reviewedAt = params.reviewedAt;
    return row;
  }),
  findChecklistForDay: vi.fn(async (outletId: string, userId: string, shiftDate: string) =>
    mem.checklists.find((c) => c.outletId === outletId && c.userId === userId && c.shiftDate === shiftDate) ?? null,
  ),
  upsertChecklistForDay: vi.fn(async (params: Omit<(typeof mem.checklists)[0], "id" | "createdAt">) => {
    const existing = mem.checklists.find(
      (c) => c.outletId === params.outletId && c.userId === params.userId && c.shiftDate === params.shiftDate,
    );
    if (existing) {
      existing.itemsJson = params.itemsJson;
      existing.submittedAt = params.submittedAt ?? existing.submittedAt;
      return existing;
    }
    const row = { id: crypto.randomUUID(), ...params, createdAt: new Date() };
    mem.checklists.push(row);
    return row;
  }),
}));

vi.mock("@/server/operations/equipment-tickets.repository", () => ({
  listEquipmentForOutlet: vi.fn(async (orgId: string, outletId: string) =>
    mem.equipment.filter((e) => e.organizationId === orgId && e.outletId === outletId),
  ),
  findEquipmentInOutlet: vi.fn(async (orgId: string, outletId: string, id: string) =>
    mem.equipment.find((e) => e.id === id && e.organizationId === orgId && e.outletId === outletId) ?? null,
  ),
  insertEquipment: vi.fn(async (params: Omit<(typeof mem.equipment)[0], "id" | "installedAt" | "warrantyUntil" | "lastServicedAt" | "createdAt" | "updatedAt"> & { installedAt: string | null; warrantyUntil: string | null }) => {
    const now = new Date();
    const row = { id: crypto.randomUUID(), ...params, lastServicedAt: null, createdAt: now, updatedAt: now };
    mem.equipment.push(row);
    return row;
  }),
  updateEquipmentInOutlet: vi.fn(async (orgId: string, outletId: string, id: string, patch: Partial<(typeof mem.equipment)[0]>) => {
    const row = mem.equipment.find((e) => e.id === id && e.organizationId === orgId && e.outletId === outletId);
    if (!row) return null;
    Object.assign(row, patch, { updatedAt: new Date() });
    return row;
  }),
  listTicketsForOutlet: vi.fn(async (orgId: string, outletId: string) =>
    mem.tickets
      .filter((t) => t.organizationId === orgId && t.outletId === outletId)
      .map((ticket) => ({
        ticket,
        reporterName: mem.users.find((u) => u.id === ticket.reportedByUserId)?.name ?? "",
        equipmentName: ticket.equipmentId
          ? mem.equipment.find((e) => e.id === ticket.equipmentId)?.name ?? null
          : null,
      })),
  ),
  findTicketInOutlet: vi.fn(async (orgId: string, outletId: string, id: string) =>
    mem.tickets.find((t) => t.id === id && t.organizationId === orgId && t.outletId === outletId) ?? null,
  ),
  insertTicket: vi.fn(async (params: Omit<(typeof mem.tickets)[0], "id" | "status" | "resolutionNotes" | "resolvedAt" | "createdAt" | "updatedAt">) => {
    const now = new Date();
    const row = {
      id: crypto.randomUUID(),
      ...params,
      status: "open" as const,
      resolutionNotes: null,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    mem.tickets.push(row);
    return row;
  }),
  updateTicketInOutlet: vi.fn(async (orgId: string, outletId: string, id: string, patch: Partial<(typeof mem.tickets)[0]>) => {
    const row = mem.tickets.find((t) => t.id === id && t.organizationId === orgId && t.outletId === outletId);
    if (!row) return null;
    Object.assign(row, patch, { updatedAt: new Date() });
    return row;
  }),
}));

import { POST as registerPost } from "@/app/api/v1/auth/register/route";
import { POST as inviteAcceptPost } from "@/app/api/v1/auth/invite/accept/route";
import { POST as entitiesPost } from "@/app/api/v1/entities/route";
import { POST as outletsPost } from "@/app/api/v1/outlets/route";
import { GET as outletDocsGet } from "@/app/api/v1/outlets/[outletId]/documents/route";
import { GET as teamGet } from "@/app/api/v1/team/route";
import { POST as teamInvitePost } from "@/app/api/v1/team/invite/route";
import { PATCH as teamMemberPatch } from "@/app/api/v1/team/[membershipId]/route";
import { POST as shiftsPost } from "@/app/api/v1/outlets/[outletId]/shifts/route";
import { GET as attendanceGet } from "@/app/api/v1/outlets/[outletId]/attendance/route";
import { POST as clockInPost } from "@/app/api/v1/outlets/[outletId]/attendance/clock-in/route";
import { POST as clockOutPost } from "@/app/api/v1/outlets/[outletId]/attendance/clock-out/route";
import { POST as leavePost } from "@/app/api/v1/outlets/[outletId]/leave/route";
import { PATCH as leaveDecidePatch } from "@/app/api/v1/outlets/[outletId]/leave/[leaveId]/route";
import { GET as checklistGet, POST as checklistPost } from "@/app/api/v1/outlets/[outletId]/checklists/today/route";
import { POST as equipmentPost } from "@/app/api/v1/outlets/[outletId]/equipment/route";
import { POST as ticketPost } from "@/app/api/v1/outlets/[outletId]/tickets/route";
import { PATCH as ticketPatch } from "@/app/api/v1/outlets/[outletId]/tickets/[ticketId]/route";

function extractCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") ?? "";
  const match = /pp_session=([^;]+)/.exec(raw);
  if (!match) throw new Error("Missing pp_session cookie");
  return `pp_session=${match[1]}`;
}

function jsonReq(url: string, method: string, body?: unknown, cookie?: string): Request {
  return new Request(url, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

beforeAll(() => {
  process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test_db";
  process.env.REDIS_URL = "redis://localhost:6379";
  process.env.JWT_SECRET = "test-jwt-secret-must-be-at-least-32-chars-long";
  process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
  resetServerEnvCache();
});

beforeEach(() => {
  mem.users.length = 0;
  mem.orgs.length = 0;
  mem.entities.length = 0;
  mem.outlets.length = 0;
  mem.memberships.length = 0;
  mem.invites.length = 0;
  mem.sessions.length = 0;
  mem.shifts.length = 0;
  mem.attendance.length = 0;
  mem.leaves.length = 0;
  mem.checklists.length = 0;
  mem.equipment.length = 0;
  mem.tickets.length = 0;
  mem.sessionCache.clear();
  mem.auditLogs.length = 0;
});

describe("Phase 3 Team, Attendance, Checklists, Leave, Equipment & Tickets integration", () => {
  it("runs team invites, sole-owner protection, clock-in/out duration, checklists, leave approval, tickets & cross-tenant isolation", async () => {
    // 1. Register Tenant A and Tenant B
    const regA = await registerPost(
      jsonReq("http://localhost/api/v1/auth/register", "POST", {
        name: "Owner A",
        email: "ownera@example.in",
        mobile: "9811011111",
        password: "Password@123",
        termsAccepted: true,
      }),
    );
    const cookieOwnerA = extractCookie(regA);

    const regB = await registerPost(
      jsonReq("http://localhost/api/v1/auth/register", "POST", {
        name: "Owner B",
        email: "ownerb@example.in",
        mobile: "9822022222",
        password: "Password@123",
        termsAccepted: true,
      }),
    );
    const cookieOwnerB = extractCookie(regB);

    const entA = (
      await (
        await entitiesPost(
          jsonReq(
            "http://localhost/api/v1/entities",
            "POST",
            { legalName: "Alpha Fuels", entityType: "proprietorship", pan: "AABCA1111A" },
            cookieOwnerA,
          ),
        )
      ).json()
    ).data;

    const outletA = (
      await (
        await outletsPost(
          jsonReq(
            "http://localhost/api/v1/outlets",
            "POST",
            {
              businessEntityId: entA.id,
              name: "Alpha Station",
              label: "Alpha",
              omcBrand: "IOCL",
              address: "NH-48 Sector 37 Gurugram",
              city: "Gurugram",
              state: "Haryana",
              pincode: "122001",
              fuels: ["petrol", "diesel"],
            },
            cookieOwnerA,
          ),
        )
      ).json()
    ).data;

    // 2. Owner A invites a Fuel attendant -> accepts invite
    const invRes = await teamInvitePost(
      jsonReq(
        "http://localhost/api/v1/team/invite",
        "POST",
        {
          name: "Vikram J.",
          mobile: "9811055555",
          role: "Fuel attendant",
          outletId: outletA.id,
        },
        cookieOwnerA,
      ),
    );
    expect(invRes.status).toBe(201);
    const invData = (await invRes.json()).data;
    const rawToken = String(invData.inviteUrl).split("/invite/")[1]!;
    expect(mem.invites[0]!.tokenHash).toBe(hashToken(rawToken));

    const acceptRes = await inviteAcceptPost(
      jsonReq("http://localhost/api/v1/auth/invite/accept", "POST", {
        token: rawToken,
        password: "StaffPass@2026",
      }),
    );
    expect(acceptRes.status).toBe(200);
    const cookieAttendant = extractCookie(acceptRes);

    // 3. Sole Owner cannot be demoted or deactivated
    const ownerMembership = mem.memberships.find((m) => m.role === "Owner")!;
    const demoteOwner = await teamMemberPatch(
      jsonReq(
        `http://localhost/api/v1/team/${ownerMembership.id}`,
        "PATCH",
        { role: "Accountant" },
        cookieOwnerA,
      ),
      { params: Promise.resolve({ membershipId: ownerMembership.id }) },
    );
    expect(demoteOwner.status).toBe(409);

    const deactivateOwner = await teamMemberPatch(
      jsonReq(
        `http://localhost/api/v1/team/${ownerMembership.id}`,
        "PATCH",
        { status: "deactivated" },
        cookieOwnerA,
      ),
      { params: Promise.resolve({ membershipId: ownerMembership.id }) },
    );
    expect(deactivateOwner.status).toBe(409);

    // 4. Fuel attendant gets 403 on documents, team listing/invite, and shift creation
    expect(
      (
        await outletDocsGet(
          jsonReq(`http://localhost/api/v1/outlets/${outletA.id}/documents`, "GET", undefined, cookieAttendant),
          { params: Promise.resolve({ outletId: outletA.id }) },
        )
      ).status,
    ).toBe(403);
    expect(
      (await teamGet(jsonReq("http://localhost/api/v1/team", "GET", undefined, cookieAttendant))).status,
    ).toBe(403);
    expect(
      (
        await shiftsPost(
          jsonReq(
            `http://localhost/api/v1/outlets/${outletA.id}/shifts`,
            "POST",
            {
              userId: mem.users[0]!.id,
              shiftDate: "2026-12-06",
              startTime: "6:00 am",
              endTime: "2:00 pm",
              roleLabel: "Attendant",
            },
            cookieAttendant,
          ),
          { params: Promise.resolve({ outletId: outletA.id }) },
        )
      ).status,
    ).toBe(403);

    // 5. Attendance clock-in -> duplicate blocked (409) -> clock-out computes exact durationMinutes
    const ci1 = await clockInPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/attendance/clock-in`,
        "POST",
        {},
        cookieAttendant,
      ),
      { params: Promise.resolve({ outletId: outletA.id }) },
    );
    expect(ci1.status).toBe(201);

    const ciDup = await clockInPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/attendance/clock-in`,
        "POST",
        {},
        cookieAttendant,
      ),
      { params: Promise.resolve({ outletId: outletA.id }) },
    );
    expect(ciDup.status).toBe(409);

    // Backdate clockInAt by 95 minutes in memory to test exact server duration math
    mem.attendance[0]!.clockInAt = new Date(Date.now() - 95 * 60_000);
    const coRes = await clockOutPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/attendance/clock-out`,
        "POST",
        {},
        cookieAttendant,
      ),
      { params: Promise.resolve({ outletId: outletA.id }) },
    );
    expect(coRes.status).toBe(200);
    const coData = (await coRes.json()).data;
    expect(coData.durationMinutes).toBe(95);
    expect(coData.durationLabel).toBe("1h 35m");

    // 6. Shift checklist: cannot submit unchecked (400), succeeds once all checked
    const clInitial = (
      await (
        await checklistGet(
          jsonReq(
            `http://localhost/api/v1/outlets/${outletA.id}/checklists/today`,
            "GET",
            undefined,
            cookieAttendant,
          ),
          { params: Promise.resolve({ outletId: outletA.id }) },
        )
      ).json()
    ).data;

    const incompleteSubmit = await checklistPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/checklists/today`,
        "POST",
        { items: clInitial.items, submit: true },
        cookieAttendant,
      ),
      { params: Promise.resolve({ outletId: outletA.id }) },
    );
    expect(incompleteSubmit.status).toBe(400);

    const allChecked = clInitial.items.map((item: ChecklistEntryItem) => ({
      ...item,
      checked: true,
    }));
    const validSubmit = await checklistPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/checklists/today`,
        "POST",
        { items: allChecked, submit: true },
        cookieAttendant,
      ),
      { params: Promise.resolve({ outletId: outletA.id }) },
    );
    expect(validSubmit.status).toBe(200);
    expect((await validSubmit.json()).data.submittedAt).not.toBeNull();

    // 7. Leave request & approval workflow
    const lvCreate = await leavePost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/leave`,
        "POST",
        {
          leaveType: "casual",
          startDate: "2026-12-10",
          endDate: "2026-12-11",
          reason: "Family travel",
        },
        cookieAttendant,
      ),
      { params: Promise.resolve({ outletId: outletA.id }) },
    );
    expect(lvCreate.status).toBe(201);
    const leaveId = (await lvCreate.json()).data.id;

    // Attendant cannot approve their own leave (403)
    expect(
      (
        await leaveDecidePatch(
          jsonReq(
            `http://localhost/api/v1/outlets/${outletA.id}/leave/${leaveId}`,
            "PATCH",
            { status: "approved" },
            cookieAttendant,
          ),
          { params: Promise.resolve({ outletId: outletA.id, leaveId }) },
        )
      ).status,
    ).toBe(403);

    // Owner approves (200)
    const lvApprove = await leaveDecidePatch(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/leave/${leaveId}`,
        "PATCH",
        { status: "approved" },
        cookieOwnerA,
      ),
      { params: Promise.resolve({ outletId: outletA.id, leaveId }) },
    );
    expect(lvApprove.status).toBe(200);

    // 8. Equipment & Maintenance tickets lifecycle
    expect(
      (
        await equipmentPost(
          jsonReq(
            `http://localhost/api/v1/outlets/${outletA.id}/equipment`,
            "POST",
            { name: "Dispenser 1", category: "dispenser", serialOrCode: "D-01" },
            cookieAttendant,
          ),
          { params: Promise.resolve({ outletId: outletA.id }) },
        )
      ).status,
    ).toBe(403);

    const eqRes = await equipmentPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/equipment`,
        "POST",
        { name: "Dispenser 1", category: "dispenser", serialOrCode: "D-01" },
        cookieOwnerA,
      ),
      { params: Promise.resolve({ outletId: outletA.id }) },
    );
    expect(eqRes.status).toBe(201);
    const equipId = (await eqRes.json()).data.id;

    const tkCreate = await ticketPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/tickets`,
        "POST",
        {
          equipmentId: equipId,
          title: "Nozzle 2 trigger stuck",
          priority: "high",
        },
        cookieAttendant,
      ),
      { params: Promise.resolve({ outletId: outletA.id }) },
    );
    expect(tkCreate.status).toBe(201);
    const ticketId = (await tkCreate.json()).data.id;

    // Attendant cannot resolve/update ticket (403); Owner moves open -> in_progress -> resolved
    expect(
      (
        await ticketPatch(
          jsonReq(
            `http://localhost/api/v1/outlets/${outletA.id}/tickets/${ticketId}`,
            "PATCH",
            { status: "resolved" },
            cookieAttendant,
          ),
          { params: Promise.resolve({ outletId: outletA.id, ticketId }) },
        )
      ).status,
    ).toBe(403);

    const tkResolved = await ticketPatch(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/tickets/${ticketId}`,
        "PATCH",
        { status: "resolved", resolutionNotes: "Replaced trigger assembly" },
        cookieOwnerA,
      ),
      { params: Promise.resolve({ outletId: outletA.id, ticketId }) },
    );
    expect(tkResolved.status).toBe(200);
    expect((await tkResolved.json()).data.resolvedAt).not.toBeNull();

    // 9. Cross-tenant isolation (Owner B receives 404 on Outlet A's operations endpoints)
    expect(
      (
        await attendanceGet(
          jsonReq(`http://localhost/api/v1/outlets/${outletA.id}/attendance`, "GET", undefined, cookieOwnerB),
          { params: Promise.resolve({ outletId: outletA.id }) },
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await ticketPatch(
          jsonReq(
            `http://localhost/api/v1/outlets/${outletA.id}/tickets/${ticketId}`,
            "PATCH",
            { status: "open" },
            cookieOwnerB,
          ),
          { params: Promise.resolve({ outletId: outletA.id, ticketId }) },
        )
      ).status,
    ).toBe(404);
  });
});
