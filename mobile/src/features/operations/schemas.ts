import { z } from "zod";
import { LEAVE_TYPES } from "@/features/attendant/schemas";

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

export const SHIFT_STATUSES = ["scheduled", "active", "completed", "missed"] as const;
export const LEAVE_STATUSES = ["pending", "approved", "declined"] as const;

export const shiftSchema = z.object({
  id: z.string(),
  userName: z.string(),
  /** YYYY-MM-DD. */
  shiftDate: z.string(),
  /** As the scheduler typed them, for example "6:00 am". */
  startTime: z.string(),
  endTime: z.string(),
  roleLabel: z.string(),
  status: z.enum(SHIFT_STATUSES),
});

/** A new shift is the bare row (without the person's name); the list reloads afterwards. */
export const createdShiftSchema = z.object({ id: z.string() });

/** A staff member's leave request, as the people who decide it see it. */
export const staffLeaveSchema = z.object({
  id: z.string(),
  userName: z.string(),
  leaveType: z.enum(LEAVE_TYPES),
  startDate: z.string(),
  endDate: z.string(),
  reason: z.string(),
  status: z.enum(LEAVE_STATUSES),
});

export const leaveDecisionSchema = z.object({ id: z.string(), status: z.enum(LEAVE_STATUSES) });

export type Ticket = z.infer<typeof ticketSchema>;
export type Equipment = z.infer<typeof equipmentSchema>;
export type Shift = z.infer<typeof shiftSchema>;
export type ShiftStatus = Shift["status"];
export type StaffLeave = z.infer<typeof staffLeaveSchema>;
export type LeaveDecision = "approved" | "declined";

export interface ShiftInput {
  userId: string;
  /** YYYY-MM-DD. */
  shiftDate: string;
  startTime: string;
  endTime: string;
  roleLabel: string;
}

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
