import { z } from "zod";
import { api } from "@/lib/api/instance";
import {
  createdShiftSchema,
  createdTicketSchema,
  equipmentSchema,
  leaveDecisionSchema,
  shiftSchema,
  staffLeaveSchema,
  ticketChangeSchema,
  ticketSchema,
  type EquipmentInput,
  type EquipmentStatus,
  type LeaveDecision,
  type ShiftInput,
  type TicketInput,
  type TicketStatus,
} from "./schemas";

const outletPath = (outletId: string, rest: string) => `/api/v1/outlets/${encodeURIComponent(outletId)}/${rest}`;

/** The calls behind the Operations screen. The server checks every role and outlet. */
export const operationsApi = {
  tickets: (outletId: string) => api.request(outletPath(outletId, "tickets"), { schema: z.array(ticketSchema) }),

  createTicket: (outletId: string, input: TicketInput) =>
    api.request(outletPath(outletId, "tickets"), { body: input, schema: createdTicketSchema }),

  setTicketStatus: (outletId: string, ticketId: string, status: TicketStatus) =>
    api.request(outletPath(outletId, `tickets/${encodeURIComponent(ticketId)}`), {
      method: "PATCH",
      body: { status },
      schema: ticketChangeSchema,
    }),

  equipment: (outletId: string) =>
    api.request(outletPath(outletId, "equipment"), { schema: z.array(equipmentSchema) }),

  addEquipment: (outletId: string, input: EquipmentInput) =>
    api.request(outletPath(outletId, "equipment"), { body: input, schema: equipmentSchema }),

  setEquipmentStatus: (outletId: string, equipmentId: string, status: EquipmentStatus) =>
    api.request(outletPath(outletId, `equipment/${encodeURIComponent(equipmentId)}`), {
      method: "PATCH",
      body: { status },
      schema: equipmentSchema,
    }),

  shifts: (outletId: string) => api.request(outletPath(outletId, "shifts"), { schema: z.array(shiftSchema) }),

  scheduleShift: (outletId: string, input: ShiftInput) =>
    api.request(outletPath(outletId, "shifts"), { body: input, schema: createdShiftSchema }),

  staffLeaves: (outletId: string) =>
    api.request(outletPath(outletId, "leave"), { schema: z.array(staffLeaveSchema) }),

  decideLeave: (outletId: string, leaveId: string, status: LeaveDecision) =>
    api.request(outletPath(outletId, `leave/${encodeURIComponent(leaveId)}`), {
      method: "PATCH",
      body: { status },
      schema: leaveDecisionSchema,
    }),
};
