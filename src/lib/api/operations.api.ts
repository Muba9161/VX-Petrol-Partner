import { apiFetch } from "./client";

export interface ShiftDto {
  id: string;
  outletId: string;
  userId: string;
  userName: string;
  shiftDate: string;
  startTime: string;
  endTime: string;
  roleLabel: string;
  status: "scheduled" | "active" | "completed" | "missed";
}

export interface AttendanceLogDto {
  id: string;
  userId: string;
  userName: string;
  outletId: string;
  shiftId: string | null;
  clockInAt: string;
  clockOutAt: string | null;
  clockInLabel: string;
  clockOutLabel: string | null;
  durationMinutes: number | null;
  durationLabel: string;
  dayLabel: string;
  notes: string | null;
}

export interface AttendanceResponseDto {
  activeLog: { id: string; clockInAt: string; clockInLabel: string } | null;
  logs: AttendanceLogDto[];
}

export interface LeaveDto {
  id: string;
  outletId: string;
  userId: string;
  userName: string;
  leaveType: "casual" | "sick" | "emergency" | "unpaid";
  startDate: string;
  endDate: string;
  reason: string;
  status: "pending" | "approved" | "declined";
  reviewedAt: string | null;
  createdAt: string;
}

export interface ChecklistItemDto {
  id: string;
  label: string;
  category: string;
  checked: boolean;
  checkedAt: string | null;
}

export interface TodayChecklistDto {
  id: string | null;
  outletId: string;
  shiftDate: string;
  items: ChecklistItemDto[];
  submittedAt: string | null;
}

export type EquipmentCategory =
  | "dispenser"
  | "nozzle"
  | "tank"
  | "compressor"
  | "generator"
  | "pos_terminal"
  | "safety";

export type EquipmentStatus = "operational" | "needs_attention" | "out_of_service";
export type TicketPriority = "low" | "medium" | "high" | "critical";
export type TicketStatus = "open" | "in_progress" | "resolved";

export interface EquipmentDto {
  id: string;
  outletId: string;
  name: string;
  category: EquipmentCategory;
  serialOrCode: string;
  installedAt: string | null;
  warrantyUntil: string | null;
  status: EquipmentStatus;
  lastServicedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TicketDto {
  id: string;
  outletId: string;
  equipmentId: string | null;
  equipmentName: string | null;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  reportedByUserId: string;
  reporterName: string;
  assignedToUserId: string | null;
  resolutionNotes: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function listShiftsApi(outletId: string) {
  return apiFetch<ShiftDto[]>(`/api/v1/outlets/${encodeURIComponent(outletId)}/shifts`);
}

export function createShiftApi(
  outletId: string,
  input: {
    userId: string;
    shiftDate: string;
    startTime: string;
    endTime: string;
    roleLabel: string;
  },
) {
  return apiFetch<ShiftDto>(`/api/v1/outlets/${encodeURIComponent(outletId)}/shifts`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listAttendanceApi(outletId: string) {
  return apiFetch<AttendanceResponseDto>(
    `/api/v1/outlets/${encodeURIComponent(outletId)}/attendance`,
  );
}

export function clockInApi(outletId: string, notes?: string) {
  return apiFetch<{ id: string; clockInAt: string; clockInLabel: string }>(
    `/api/v1/outlets/${encodeURIComponent(outletId)}/attendance/clock-in`,
    {
      method: "POST",
      body: JSON.stringify(notes ? { notes } : {}),
    },
  );
}

export function clockOutApi(outletId: string, notes?: string) {
  return apiFetch<{
    id: string;
    clockInAt: string;
    clockOutAt: string;
    durationMinutes: number;
    durationLabel: string;
  }>(`/api/v1/outlets/${encodeURIComponent(outletId)}/attendance/clock-out`, {
    method: "POST",
    body: JSON.stringify(notes ? { notes } : {}),
  });
}

export function listLeavesApi(outletId: string) {
  return apiFetch<LeaveDto[]>(`/api/v1/outlets/${encodeURIComponent(outletId)}/leave`);
}

export function createLeaveApi(
  outletId: string,
  input: {
    leaveType: "casual" | "sick" | "emergency" | "unpaid";
    startDate: string;
    endDate: string;
    reason: string;
  },
) {
  return apiFetch<LeaveDto>(`/api/v1/outlets/${encodeURIComponent(outletId)}/leave`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function decideLeaveApi(
  outletId: string,
  leaveId: string,
  status: "approved" | "declined",
) {
  return apiFetch<LeaveDto>(
    `/api/v1/outlets/${encodeURIComponent(outletId)}/leave/${encodeURIComponent(leaveId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );
}

export function getTodayChecklistApi(outletId: string) {
  return apiFetch<TodayChecklistDto>(
    `/api/v1/outlets/${encodeURIComponent(outletId)}/checklists/today`,
  );
}

export function saveTodayChecklistApi(
  outletId: string,
  input: { items: ChecklistItemDto[]; submit: boolean },
) {
  return apiFetch<TodayChecklistDto>(
    `/api/v1/outlets/${encodeURIComponent(outletId)}/checklists/today`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function listEquipmentApi(outletId: string) {
  return apiFetch<EquipmentDto[]>(`/api/v1/outlets/${encodeURIComponent(outletId)}/equipment`);
}

export function createEquipmentApi(
  outletId: string,
  input: {
    name: string;
    category: EquipmentCategory;
    serialOrCode: string;
    status?: EquipmentStatus;
    warrantyUntil?: string | null;
  },
) {
  return apiFetch<EquipmentDto>(`/api/v1/outlets/${encodeURIComponent(outletId)}/equipment`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateEquipmentApi(
  outletId: string,
  equipmentId: string,
  input: { status?: EquipmentStatus; name?: string },
) {
  return apiFetch<EquipmentDto>(
    `/api/v1/outlets/${encodeURIComponent(outletId)}/equipment/${encodeURIComponent(equipmentId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function listTicketsApi(outletId: string) {
  return apiFetch<TicketDto[]>(`/api/v1/outlets/${encodeURIComponent(outletId)}/tickets`);
}

export function createTicketApi(
  outletId: string,
  input: {
    equipmentId?: string | null;
    title: string;
    description?: string;
    priority?: TicketPriority;
  },
) {
  return apiFetch<TicketDto>(`/api/v1/outlets/${encodeURIComponent(outletId)}/tickets`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateTicketApi(
  outletId: string,
  ticketId: string,
  input: {
    status?: TicketStatus;
    priority?: TicketPriority;
    resolutionNotes?: string | null;
  },
) {
  return apiFetch<TicketDto>(
    `/api/v1/outlets/${encodeURIComponent(outletId)}/tickets/${encodeURIComponent(ticketId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}
