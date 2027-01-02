import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { maintenanceTickets, outletEquipment, users } from "@/db/schema";
import type {
  EquipmentCategory,
  EquipmentStatus,
  TicketPriority,
  TicketStatus,
} from "@/db/schema/enums";

export async function listEquipmentForOutlet(organizationId: string, outletId: string) {
  const db = getDb();
  return db
    .select()
    .from(outletEquipment)
    .where(
      and(
        eq(outletEquipment.organizationId, organizationId),
        eq(outletEquipment.outletId, outletId),
      ),
    )
    .orderBy(desc(outletEquipment.createdAt))
    .limit(100);
}

export async function findEquipmentInOutlet(
  organizationId: string,
  outletId: string,
  equipmentId: string,
) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(outletEquipment)
    .where(
      and(
        eq(outletEquipment.id, equipmentId),
        eq(outletEquipment.organizationId, organizationId),
        eq(outletEquipment.outletId, outletId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function insertEquipment(params: {
  organizationId: string;
  outletId: string;
  name: string;
  category: EquipmentCategory;
  serialOrCode: string;
  installedAt: string | null;
  warrantyUntil: string | null;
  status: EquipmentStatus;
}) {
  const db = getDb();
  const [row] = await db.insert(outletEquipment).values(params).returning();
  return row!;
}

export async function updateEquipmentInOutlet(
  organizationId: string,
  outletId: string,
  equipmentId: string,
  patch: Partial<{
    name: string;
    status: EquipmentStatus;
    warrantyUntil: string | null;
    lastServicedAt: Date | null;
  }>,
) {
  const db = getDb();
  const [row] = await db
    .update(outletEquipment)
    .set({ ...patch, updatedAt: new Date() })
    .where(
      and(
        eq(outletEquipment.id, equipmentId),
        eq(outletEquipment.organizationId, organizationId),
        eq(outletEquipment.outletId, outletId),
      ),
    )
    .returning();
  return row ?? null;
}

export async function listTicketsForOutlet(organizationId: string, outletId: string) {
  const db = getDb();
  return db
    .select({
      ticket: maintenanceTickets,
      reporterName: users.name,
      equipmentName: outletEquipment.name,
    })
    .from(maintenanceTickets)
    .innerJoin(users, eq(maintenanceTickets.reportedByUserId, users.id))
    .leftJoin(outletEquipment, eq(maintenanceTickets.equipmentId, outletEquipment.id))
    .where(
      and(
        eq(maintenanceTickets.organizationId, organizationId),
        eq(maintenanceTickets.outletId, outletId),
      ),
    )
    .orderBy(desc(maintenanceTickets.createdAt))
    .limit(100);
}

export async function findTicketInOutlet(
  organizationId: string,
  outletId: string,
  ticketId: string,
) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(maintenanceTickets)
    .where(
      and(
        eq(maintenanceTickets.id, ticketId),
        eq(maintenanceTickets.organizationId, organizationId),
        eq(maintenanceTickets.outletId, outletId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function insertTicket(params: {
  organizationId: string;
  outletId: string;
  equipmentId: string | null;
  title: string;
  description: string;
  priority: TicketPriority;
  reportedByUserId: string;
  assignedToUserId: string | null;
}) {
  const db = getDb();
  const [row] = await db
    .insert(maintenanceTickets)
    .values({ ...params, status: "open" })
    .returning();
  return row!;
}

export async function updateTicketInOutlet(
  organizationId: string,
  outletId: string,
  ticketId: string,
  patch: Partial<{
    status: TicketStatus;
    priority: TicketPriority;
    assignedToUserId: string | null;
    resolutionNotes: string | null;
    resolvedAt: Date | null;
  }>,
) {
  const db = getDb();
  const [row] = await db
    .update(maintenanceTickets)
    .set({ ...patch, updatedAt: new Date() })
    .where(
      and(
        eq(maintenanceTickets.id, ticketId),
        eq(maintenanceTickets.organizationId, organizationId),
        eq(maintenanceTickets.outletId, outletId),
      ),
    )
    .returning();
  return row ?? null;
}
