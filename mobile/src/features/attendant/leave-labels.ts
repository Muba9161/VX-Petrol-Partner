import type { ChipTone } from "@/components/ui/Chip";
import type { Leave } from "./schemas";

/** Leave wording shared by a person's own Attendance screen and the managers' Operations screen. */
export const LEAVE_TYPE_LABEL: Record<Leave["leaveType"], string> = {
  casual: "Casual",
  sick: "Sick",
  emergency: "Emergency",
  unpaid: "Unpaid",
};

export const LEAVE_STATUS: Record<Leave["status"], { label: string; tone: ChipTone }> = {
  approved: { label: "Approved", tone: "success" },
  declined: { label: "Declined", tone: "error" },
  pending: { label: "Pending", tone: "attention" },
};
