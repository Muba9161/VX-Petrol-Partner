import type { TicketStatus } from "@/lib/api/operations.api";

export const TICKET_STATUSES: { value: TicketStatus; label: string; tone: "a" | "s" | "t" }[] = [
  { value: "open", label: "Open", tone: "a" },
  { value: "in_progress", label: "In progress", tone: "a" },
  { value: "resolved", label: "Resolved", tone: "t" },
];
