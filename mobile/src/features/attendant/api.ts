import { z } from "zod";
import { api } from "@/lib/api/instance";
import type { FuelCode } from "@/features/outlets/fuels";
import {
  attendanceSchema,
  checklistSchema,
  clockInSchema,
  clockOutSchema,
  leaveSchema,
  outletAvailabilitySchema,
  type ChecklistItem,
  type ClientAvailabilitySource,
  type LeaveType,
} from "./schemas";

/** One fuel's new state, with the optional note the web portal also sends. */
export interface AvailabilityChange {
  fuelCode: FuelCode;
  state: "available" | "limited" | "unavailable";
  note: string | null;
  source: ClientAvailabilitySource;
}

const outletPath = (outletId: string) => `/api/v1/outlets/${encodeURIComponent(outletId)}`;

export const attendantApi = {
  availability: (outletId: string) =>
    api.request(`${outletPath(outletId)}/availability`, { schema: outletAvailabilitySchema }),

  setAvailability: (outletId: string, input: AvailabilityChange) =>
    api.request(`${outletPath(outletId)}/availability`, {
      body: input,
      schema: outletAvailabilitySchema,
    }),

  confirmAllAvailability: (outletId: string, source: ClientAvailabilitySource) =>
    api.request(`${outletPath(outletId)}/availability`, {
      body: { mode: "confirm_all", source },
      schema: outletAvailabilitySchema,
    }),

  checklist: (outletId: string) =>
    api.request(`${outletPath(outletId)}/checklists/today`, { schema: checklistSchema }),

  saveChecklist: (outletId: string, items: ChecklistItem[], submit: boolean) =>
    api.request(`${outletPath(outletId)}/checklists/today`, {
      body: { items, submit },
      schema: checklistSchema,
    }),

  attendance: (outletId: string) =>
    api.request(`${outletPath(outletId)}/attendance`, { schema: attendanceSchema }),

  clockIn: (outletId: string) =>
    api.request(`${outletPath(outletId)}/attendance/clock-in`, {
      body: {},
      schema: clockInSchema,
    }),

  clockOut: (outletId: string) =>
    api.request(`${outletPath(outletId)}/attendance/clock-out`, {
      body: {},
      schema: clockOutSchema,
    }),

  leaves: (outletId: string) =>
    api.request(`${outletPath(outletId)}/leave`, { schema: z.array(leaveSchema) }),

  requestLeave: (
    outletId: string,
    input: { leaveType: LeaveType; startDate: string; endDate: string; reason: string },
  ) => api.request(`${outletPath(outletId)}/leave`, { body: input, schema: leaveSchema }),
};
