import type { ChipTone } from "@/components/ui/Chip";
import { LEAVE_TYPE_LABEL } from "@/features/attendant/leave-labels";
import type { TeamMember } from "@/features/team/schemas";
import { formatIsoDate } from "@/lib/format";
import type { Shift, ShiftInput, ShiftStatus, StaffLeave } from "./schemas";

/** The web page's shift tones. */
export const SHIFT_STATUS: Record<ShiftStatus, { label: string; tone: ChipTone }> = {
  scheduled: { label: "Scheduled", tone: "neutral" },
  active: { label: "Active", tone: "attention" },
  completed: { label: "Completed", tone: "success" },
  missed: { label: "Missed", tone: "neutral" },
};

/** "16 December 2026 · 6:00 am – 2:00 pm · Fuel attendant" */
export function shiftMeta(shift: Shift): string {
  return `${formatIsoDate(shift.shiftDate)} · ${shift.startTime} – ${shift.endTime} · ${shift.roleLabel}`;
}

/** "Vikram J. · Sick" */
export function leaveTitle(leave: StaffLeave): string {
  return `${leave.userName} · ${LEAVE_TYPE_LABEL[leave.leaveType]}`;
}

/** "17 December 2026 to 18 December 2026" */
export function leaveDates(leave: StaffLeave): string {
  return `${formatIsoDate(leave.startDate)} to ${formatIsoDate(leave.endDate)}`;
}

export function pendingCount(leaves: readonly StaffLeave[]): number {
  return leaves.filter((l) => l.status === "pending").length;
}

/** Active people who work at this outlet, or across every outlet, as the server requires. */
export function schedulableMembers(members: readonly TeamMember[], outletId: string): TeamMember[] {
  return members.filter((m) => m.status === "active" && (m.outletId === null || m.outletId === outletId));
}

export interface ShiftValues {
  userId: string | null;
  shiftDate: string;
  startTime: string;
  endTime: string;
  roleLabel: string;
}

export type ShiftErrors = Partial<Record<"userId" | "startTime" | "endTime" | "roleLabel" | "form", string>>;

/** The web dialog's checks, plus the server's length rules. */
export function checkShift(values: ShiftValues): { input: ShiftInput } | { errors: ShiftErrors } {
  const errors: ShiftErrors = {};
  const startTime = values.startTime.trim();
  const endTime = values.endTime.trim();
  const roleLabel = values.roleLabel.trim();

  if (!values.userId) errors.userId = "Select a staff member.";
  if (startTime.length < 2) errors.startTime = "Enter start time.";
  if (endTime.length < 2) errors.endTime = "Enter end time.";
  if (roleLabel.length < 2) errors.roleLabel = "Enter role label.";
  if (!values.userId || Object.keys(errors).length > 0) return { errors };
  return { input: { userId: values.userId, shiftDate: values.shiftDate, startTime, endTime, roleLabel } };
}
