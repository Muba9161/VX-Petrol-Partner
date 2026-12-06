import { z } from "zod";
import {
  equipmentCategoryEnum,
  equipmentStatusEnum,
  leaveTypeEnum,
  ticketPriorityEnum,
  ticketStatusEnum,
} from "@/db/schema/enums";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const createShiftSchema = z.object({
  userId: z.string().uuid("Select a valid staff member."),
  shiftDate: z.string().regex(DATE_RE, "Use YYYY-MM-DD date format."),
  startTime: z.string().trim().min(2, "Enter shift start time.").max(16),
  endTime: z.string().trim().min(2, "Enter shift end time.").max(16),
  roleLabel: z.string().trim().min(2, "Enter role label.").max(80),
});

export const clockInSchema = z.object({
  shiftId: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const clockOutSchema = z.object({
  notes: z.string().trim().max(300).optional().nullable(),
});

export const createLeaveSchema = z
  .object({
    leaveType: z.enum(leaveTypeEnum.enumValues),
    startDate: z.string().regex(DATE_RE, "Use YYYY-MM-DD date format."),
    endDate: z.string().regex(DATE_RE, "Use YYYY-MM-DD date format."),
    reason: z.string().trim().min(3, "Enter a brief reason.").max(400),
  })
  .refine((d) => d.endDate >= d.startDate, {
    path: ["endDate"],
    message: "End date must be on or after start date.",
  });

export const decideLeaveSchema = z.object({
  status: z.enum(["approved", "declined"]),
});

export const checklistItemInputSchema = z.object({
  id: z.string().trim().min(1).max(64),
  label: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(64),
  checked: z.boolean(),
  checkedAt: z.string().nullable().optional(),
});

export const saveChecklistSchema = z.object({
  items: z.array(checklistItemInputSchema).min(1, "Checklist cannot be empty.").max(40),
  submit: z.boolean().optional().default(false),
});

export const createEquipmentSchema = z.object({
  name: z.string().trim().min(2, "Enter equipment name.").max(160),
  category: z.enum(equipmentCategoryEnum.enumValues),
  serialOrCode: z.string().trim().min(1, "Enter serial number or code.").max(80),
  installedAt: z.string().regex(DATE_RE).optional().nullable(),
  warrantyUntil: z.string().regex(DATE_RE).optional().nullable(),
  status: z.enum(equipmentStatusEnum.enumValues).optional().default("operational"),
});

export const updateEquipmentSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  status: z.enum(equipmentStatusEnum.enumValues).optional(),
  warrantyUntil: z.string().regex(DATE_RE).optional().nullable(),
  lastServicedAt: z.string().datetime().optional().nullable(),
});

export const createTicketSchema = z.object({
  equipmentId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(3, "Describe what needs attention.").max(180),
  description: z.string().trim().max(1000).optional().default(""),
  priority: z.enum(ticketPriorityEnum.enumValues).optional().default("medium"),
  assignedToUserId: z.string().uuid().optional().nullable(),
});

export const updateTicketSchema = z.object({
  status: z.enum(ticketStatusEnum.enumValues).optional(),
  priority: z.enum(ticketPriorityEnum.enumValues).optional(),
  assignedToUserId: z.string().uuid().optional().nullable(),
  resolutionNotes: z.string().trim().max(1000).optional().nullable(),
});

export type CreateShiftInput = z.infer<typeof createShiftSchema>;
export type ClockInInput = z.infer<typeof clockInSchema>;
export type ClockOutInput = z.infer<typeof clockOutSchema>;
export type CreateLeaveInput = z.infer<typeof createLeaveSchema>;
export type DecideLeaveInput = z.infer<typeof decideLeaveSchema>;
export type SaveChecklistInput = z.infer<typeof saveChecklistSchema>;
export type CreateEquipmentInput = z.infer<typeof createEquipmentSchema>;
export type UpdateEquipmentInput = z.infer<typeof updateEquipmentSchema>;
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
