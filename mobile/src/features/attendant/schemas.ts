import { z } from "zod";
import { FUEL_CODES } from "@/features/outlets/fuels";

const availabilityState = z.enum(["available", "limited", "unavailable", "unknown"]);

export const fuelAvailabilitySchema = z.object({
  fuelCode: z.enum(FUEL_CODES),
  state: availabilityState,
  ageMinutes: z.number().nullable(),
});

export const outletAvailabilitySchema = z.object({
  outletId: z.string(),
  fuels: z.array(fuelAvailabilitySchema),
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
export type ChecklistItem = z.infer<typeof checklistItemSchema>;
export type Checklist = z.infer<typeof checklistSchema>;
export type Attendance = z.infer<typeof attendanceSchema>;
export type AttendanceLog = Attendance["logs"][number];
export type Leave = z.infer<typeof leaveSchema>;
export type LeaveType = (typeof LEAVE_TYPES)[number];
