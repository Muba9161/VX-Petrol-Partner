import { z } from "zod";

/** Only the fields the app reads; extra fields from the server are ignored. */

export const TICKET_STATUSES = ["open", "in_progress", "resolved"] as const;
export const TICKET_PRIORITIES = ["low", "medium", "high", "critical"] as const;
export const EQUIPMENT_CATEGORIES = [
  "dispenser",
  "nozzle",
  "tank",
  "compressor",
  "generator",
  "pos_terminal",
  "safety",
] as const;
export const EQUIPMENT_STATUSES = ["operational", "needs_attention", "out_of_service"] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];
export type EquipmentCategory = (typeof EQUIPMENT_CATEGORIES)[number];
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

export const ticketSchema = z.object({
  id: z.string(),
  equipmentId: z.string().nullable(),
  equipmentName: z.string().nullable(),
  title: z.string(),
  description: z.string(),
  priority: z.enum(TICKET_PRIORITIES),
  status: z.enum(TICKET_STATUSES),
  reporterName: z.string(),
  createdAt: z.string(),
});

export const equipmentSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(EQUIPMENT_CATEGORIES),
  serialOrCode: z.string(),
  /** YYYY-MM-DD, or null when none was recorded. */
  warrantyUntil: z.string().nullable(),
  status: z.enum(EQUIPMENT_STATUSES),
  lastServicedAt: z.string().nullable(),
});

/** A ticket change returns the bare row (without the reporter's or equipment's name). */
export const ticketChangeSchema = z.object({ id: z.string(), status: z.enum(TICKET_STATUSES) });
/** A new ticket: the list reloads afterwards for the full details. */
export const createdTicketSchema = z.object({ id: z.string(), title: z.string() });

export type Ticket = z.infer<typeof ticketSchema>;
export type Equipment = z.infer<typeof equipmentSchema>;

export interface TicketInput {
  title: string;
  description: string;
  priority: TicketPriority;
  /** Null for a ticket about the outlet in general. */
  equipmentId: string | null;
}

export interface EquipmentInput {
  name: string;
  category: EquipmentCategory;
  serialOrCode: string;
  /** YYYY-MM-DD, or null. */
  warrantyUntil: string | null;
}
