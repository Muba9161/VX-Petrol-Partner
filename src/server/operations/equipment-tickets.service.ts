import { recordAudit } from "@/server/audit/audit.service";
import type { AuthContext } from "@/server/auth/auth.types";
import { assertOutletPermission } from "@/server/auth/permissions";
import { NotFoundError } from "@/server/lib/http";
import { findOutletById } from "@/server/outlets/outlet.repository";
import {
  findEquipmentInOutlet,
  findTicketInOutlet,
  insertEquipment,
  insertTicket,
  listEquipmentForOutlet,
  listTicketsForOutlet,
  updateEquipmentInOutlet,
  updateTicketInOutlet,
} from "./equipment-tickets.repository";
import type {
  CreateEquipmentInput,
  CreateTicketInput,
  UpdateEquipmentInput,
  UpdateTicketInput,
} from "./operations.validation";

export async function listOutletEquipment(ctx: AuthContext, outletId: string) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "equipment:read");
  const rows = await listEquipmentForOutlet(org.id, outlet!.id);
  return rows.map((e) => ({
    ...e,
    lastServicedAt: e.lastServicedAt ? e.lastServicedAt.toISOString() : null,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  }));
}

export async function createOutletEquipment(
  ctx: AuthContext,
  outletId: string,
  input: CreateEquipmentInput,
  meta: { ipAddress: string | null },
) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "equipment:write");

  const created = await insertEquipment({
    organizationId: org.id,
    outletId: outlet!.id,
    name: input.name,
    category: input.category,
    serialOrCode: input.serialOrCode,
    installedAt: input.installedAt ?? null,
    warrantyUntil: input.warrantyUntil ?? null,
    status: input.status ?? "operational",
  });

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Manager",
    action: "equipment.create",
    resourceType: "outlet_equipment",
    resourceId: created.id,
    metadata: { outletId: outlet!.id, category: created.category },
    ipAddress: meta.ipAddress,
  });

  return {
    ...created,
    lastServicedAt: created.lastServicedAt ? created.lastServicedAt.toISOString() : null,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function updateOutletEquipment(
  ctx: AuthContext,
  outletId: string,
  equipmentId: string,
  input: UpdateEquipmentInput,
  meta: { ipAddress: string | null },
) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "equipment:write");

  const existing = await findEquipmentInOutlet(org.id, outlet!.id, equipmentId);
  if (!existing) {
    throw new NotFoundError("Equipment record not found.");
  }

  const patch: Parameters<typeof updateEquipmentInOutlet>[3] = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.status !== undefined) patch.status = input.status;
  if (input.warrantyUntil !== undefined) patch.warrantyUntil = input.warrantyUntil;
  if (input.lastServicedAt !== undefined) {
    patch.lastServicedAt = input.lastServicedAt ? new Date(input.lastServicedAt) : null;
  }

  const updated = await updateEquipmentInOutlet(org.id, outlet!.id, equipmentId, patch);
  if (!updated) {
    throw new NotFoundError("Equipment record not found.");
  }

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Manager",
    action: "equipment.update",
    resourceType: "outlet_equipment",
    resourceId: updated.id,
    metadata: { status: updated.status },
    ipAddress: meta.ipAddress,
  });

  return {
    ...updated,
    lastServicedAt: updated.lastServicedAt ? updated.lastServicedAt.toISOString() : null,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function listOutletTickets(ctx: AuthContext, outletId: string) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "tickets:read");
  const rows = await listTicketsForOutlet(org.id, outlet!.id);
  return rows.map((r) => ({
    ...r.ticket,
    reporterName: r.reporterName,
    equipmentName: r.equipmentName ?? null,
    resolvedAt: r.ticket.resolvedAt ? r.ticket.resolvedAt.toISOString() : null,
    createdAt: r.ticket.createdAt.toISOString(),
    updatedAt: r.ticket.updatedAt.toISOString(),
  }));
}

export async function createOutletTicket(
  ctx: AuthContext,
  outletId: string,
  input: CreateTicketInput,
  meta: { ipAddress: string | null },
) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "tickets:create");

  if (input.equipmentId) {
    const eqItem = await findEquipmentInOutlet(org.id, outlet!.id, input.equipmentId);
    if (!eqItem) {
      throw new NotFoundError("Equipment record not found at this outlet.");
    }
  }

  const created = await insertTicket({
    organizationId: org.id,
    outletId: outlet!.id,
    equipmentId: input.equipmentId ?? null,
    title: input.title,
    description: input.description ?? "",
    priority: input.priority ?? "medium",
    reportedByUserId: ctx.user.id,
    assignedToUserId: input.assignedToUserId ?? null,
  });

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Staff",
    action: "ticket.create",
    resourceType: "maintenance_ticket",
    resourceId: created.id,
    metadata: { outletId: outlet!.id, priority: created.priority },
    ipAddress: meta.ipAddress,
  });

  return {
    ...created,
    reporterName: ctx.user.name,
    equipmentName: null,
    resolvedAt: null,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function updateOutletTicket(
  ctx: AuthContext,
  outletId: string,
  ticketId: string,
  input: UpdateTicketInput,
  meta: { ipAddress: string | null },
) {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "tickets:update");

  const existing = await findTicketInOutlet(org.id, outlet!.id, ticketId);
  if (!existing) {
    throw new NotFoundError("Maintenance ticket not found.");
  }

  const patch: Parameters<typeof updateTicketInOutlet>[3] = {};
  if (input.status !== undefined) {
    patch.status = input.status;
    patch.resolvedAt = input.status === "resolved" ? new Date() : null;
  }
  if (input.priority !== undefined) patch.priority = input.priority;
  if (input.assignedToUserId !== undefined) patch.assignedToUserId = input.assignedToUserId;
  if (input.resolutionNotes !== undefined) patch.resolutionNotes = input.resolutionNotes;

  const updated = await updateTicketInOutlet(org.id, outlet!.id, ticketId, patch);
  if (!updated) {
    throw new NotFoundError("Maintenance ticket not found.");
  }

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Manager",
    action: "ticket.update",
    resourceType: "maintenance_ticket",
    resourceId: updated.id,
    metadata: { status: updated.status },
    ipAddress: meta.ipAddress,
  });

  return {
    ...updated,
    resolvedAt: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}
