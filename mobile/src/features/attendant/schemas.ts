import { z } from "zod";
import { FUEL_CODES } from "@/features/outlets/fuels";

const availabilityState = z.enum(["available", "limited", "unavailable", "unknown"]);

export const fuelAvailabilitySchema = z.object({
  fuelCode: z.enum(FUEL_CODES),
  state: availabilityState,
  ageMinutes: z.number().nullable(),
});

export const AVAILABILITY_SOURCES = ["owner_portal", "attendant_app", "system_expiry"] as const;

/** One change in the outlet's availability history, newest first from the server. */
export const availabilityLogSchema = z.object({
  id: z.string(),
  fuelCode: z.enum(FUEL_CODES),
  newState: availabilityState,
  updateSource: z.enum(AVAILABILITY_SOURCES),
  note: z.string().nullable(),
  updatedByName: z.string().nullable(),
  createdAt: z.string(),
});

export const outletAvailabilitySchema = z.object({
  outletId: z.string(),
  fuels: z.array(fuelAvailabilitySchema),
  logs: z.array(availabilityLogSchema),
});

export const checklistItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  category: z.string(),
  checked: z.boolean(),
  checkedAt: z.string().nullable(),
});

export const checklistSchema = z.object({
  items: z.array(checklistItemSchema),
  submittedAt: z.string().nullable(),
});

export const attendanceSchema = z.object({
  activeLog: z.object({ id: z.string(), clockInLabel: z.string() }).nullable(),
  logs: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      userName: z.string(),
      dayLabel: z.string(),
      clockInLabel: z.string(),
      clockOutLabel: z.string().nullable(),
      clockOutAt: z.string().nullable(),
      durationLabel: z.string(),
    }),
  ),
});

export const clockInSchema = z.object({ id: z.string(), clockInLabel: z.string() });
export const clockOutSchema = z.object({ id: z.string(), durationLabel: z.string() });

export const LEAVE_TYPES = ["casual", "sick", "emergency", "unpaid"] as const;

export const leaveSchema = z.object({
  id: z.string(),
  leaveType: z.enum(LEAVE_TYPES),
  startDate: z.string(),
  endDate: z.string(),
  status: z.enum(["pending", "approved", "declined"]),
});

export type AvailabilityState = z.infer<typeof availabilityState>;
export type FuelAvailability = z.infer<typeof fuelAvailabilitySchema>;
export type OutletAvailability = z.infer<typeof outletAvailabilitySchema>;
export type AvailabilityLog = z.infer<typeof availabilityLogSchema>;
export type AvailabilitySource = (typeof AVAILABILITY_SOURCES)[number];
/** The sources a person can send; "system_expiry" is written by the server only. */
export type ClientAvailabilitySource = Exclude<AvailabilitySource, "system_expiry">;
export type ChecklistItem = z.infer<typeof checklistItemSchema>;
export type Checklist = z.infer<typeof checklistSchema>;
export type Attendance = z.infer<typeof attendanceSchema>;
export type AttendanceLog = Attendance["logs"][number];
export type Leave = z.infer<typeof leaveSchema>;
export type LeaveType = (typeof LEAVE_TYPES)[number];
