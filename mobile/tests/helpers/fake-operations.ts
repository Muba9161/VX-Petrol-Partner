import type { AttendanceLog } from "@/features/attendant/schemas";
import type { Equipment, Shift, StaffLeave, Ticket } from "@/features/operations/schemas";

export function makeShift(fields: Partial<Shift> & Pick<Shift, "id">): Shift {
  return {
    userName: "Vikram J.",
    shiftDate: "2026-12-16",
    startTime: "6:00 am",
    endTime: "2:00 pm",
    roleLabel: "Fuel attendant",
    status: "scheduled",
    ...fields,
  };
}

export function makeStaffLeave(fields: Partial<StaffLeave> & Pick<StaffLeave, "id">): StaffLeave {
  return {
    userName: "Vikram J.",
    leaveType: "sick",
    startDate: "2026-12-17",
    endDate: "2026-12-18",
    reason: "Fever",
    status: "pending",
    ...fields,
  };
}

export function makeClockIn(fields: Partial<AttendanceLog> & Pick<AttendanceLog, "id">): AttendanceLog {
  return {
    userId: "user-v",
    userName: "Vikram J.",
    dayLabel: "15 December 2026",
    clockInLabel: "6:02 am",
    clockOutLabel: "2:05 pm",
    clockOutAt: "2026-12-15T08:35:00.000Z",
    durationLabel: "8h 3m",
    ...fields,
  };
}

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
