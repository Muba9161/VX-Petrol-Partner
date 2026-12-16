import { z } from "zod";
import { MEMBERSHIP_ROLES } from "@/features/auth/roles";

/** Only the fields the Overview reads; extra fields from the server are ignored. */

export const saarthiStatusSchema = z.object({
  outletId: z.string(),
  eligible: z.boolean(),
  visible: z.boolean(),
  conditions: z.array(
    z.object({ key: z.string(), label: z.string(), detail: z.string(), ok: z.boolean() }),
  ),
});

export const DOCUMENT_STATUSES = [
  "missing",
  "uploaded",
  "processing",
  "registry_matched",
  "partially_verified",
  "manual_review",
  "verified",
  "rejected",
  "expired",
] as const;

export const documentSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(DOCUMENT_STATUSES),
  expiresAt: z.string().nullable(),
  rejectionReason: z.string().nullable(),
});

export const TICKET_STATUSES = ["open", "in_progress", "resolved"] as const;

export const ticketSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  status: z.enum(TICKET_STATUSES),
  equipmentName: z.string().nullable(),
  reporterName: z.string(),
});

export const teamSchema = z.object({
  members: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      name: z.string(),
      role: z.enum(MEMBERSHIP_ROLES),
      status: z.enum(["invited", "active", "deactivated"]),
      outletId: z.string().nullable(),
    }),
  ),
});

export const billingSummarySchema = z.object({
  subscription: z.object({ status: z.string() }).nullable(),
  invoices: z.array(
    z.object({
      id: z.string(),
      status: z.enum(["draft", "issued", "paid", "void"]),
      totalPaise: z.number().int(),
    }),
  ),
});

export const outletVisibilitySchema = z.object({
  id: z.string(),
  saarthiVisibilityEnabled: z.boolean(),
});

export type SaarthiStatus = z.infer<typeof saarthiStatusSchema>;
export type SaarthiCondition = SaarthiStatus["conditions"][number];
export type OutletDocument = z.infer<typeof documentSchema>;
export type DocumentStatus = OutletDocument["status"];
export type Ticket = z.infer<typeof ticketSchema>;
export type TicketStatus = Ticket["status"];
export type Team = z.infer<typeof teamSchema>;
export type TeamMember = Team["members"][number];
export type BillingSummary = z.infer<typeof billingSummarySchema>;
