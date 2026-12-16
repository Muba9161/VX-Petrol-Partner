import type { Equipment, Ticket } from "@/features/operations/schemas";

/** A ticket as `GET /api/v1/outlets/:id/tickets` returns one, with the given fields changed. */
export function makeTicket(fields: Partial<Ticket> & Pick<Ticket, "id">): Ticket {
  return {
    equipmentId: null,
    equipmentName: null,
    title: "Nozzle 3 leaking",
    description: "",
    priority: "medium",
    status: "open",
    reporterName: "Vikram J.",
    createdAt: "2026-12-14T05:30:00.000Z",
    ...fields,
  };
}

export function makeEquipment(fields: Partial<Equipment> & Pick<Equipment, "id">): Equipment {
  return {
    name: "Dispenser 1",
    category: "dispenser",
    serialOrCode: "MPD-01",
    warrantyUntil: null,
    status: "operational",
    lastServicedAt: null,
    ...fields,
  };
}
