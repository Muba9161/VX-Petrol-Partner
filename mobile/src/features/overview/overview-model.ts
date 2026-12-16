import type { ChipTone } from "@/components/ui/Chip";
import type { AttendanceLog } from "@/features/attendant/schemas";
import { inr } from "@/lib/format";
import type {
  BillingSummary,
  DocumentStatus,
  OutletDocument,
  TeamMember,
  TicketStatus,
} from "./schemas";

const DAY_MS = 86_400_000;

/** Chip text and tone for each document status, as the web app's status chips show them. */
export const DOCUMENT_CHIP: Record<DocumentStatus, { label: string; tone: ChipTone }> = {
  verified: { label: "Verified", tone: "success" },
  registry_matched: { label: "Registry matched", tone: "success" },
  partially_verified: { label: "Partially verified", tone: "attention" },
  manual_review: { label: "Manual review", tone: "attention" },
  uploaded: { label: "Processing", tone: "neutral" },
  processing: { label: "Processing", tone: "neutral" },
  rejected: { label: "Rejected", tone: "error" },
  expired: { label: "Expired", tone: "error" },
  missing: { label: "Not uploaded", tone: "neutral" },
};

export const TICKET_CHIP: Record<TicketStatus, { label: string; tone: ChipTone }> = {
  open: { label: "Open", tone: "attention" },
  in_progress: { label: "In progress", tone: "attention" },
  resolved: { label: "Resolved", tone: "success" },
};

export interface Renewal {
  id: string;
  title: string;
  days: number;
  /** Within 30 days: reminders have gone out. */
  soon: boolean;
}

export interface DocumentSummary {
  verified: number;
  total: number;
  /** Every document that is not yet verified, in the server's order. */
  needing: OutletDocument[];
  /** The next three expiries, soonest first. Already-expired documents are left out. */
  renewals: Renewal[];
}

/** Whole days from now until an expiry, rounded up so "later today" reads as 0 days. */
export function daysUntil(iso: string, now: Date): number {
  return Math.ceil((new Date(iso).getTime() - now.getTime()) / DAY_MS);
}

export function summarizeDocuments(docs: readonly OutletDocument[], now: Date): DocumentSummary {
  const verified = docs.filter((d) => d.status === "verified").length;
  const renewals = docs
    .flatMap((d) => (d.expiresAt ? [{ id: d.id, title: d.title, days: daysUntil(d.expiresAt, now) }] : []))
    .filter((r) => r.days >= 0)
    .sort((a, b) => a.days - b.days)
    .slice(0, 3)
    .map((r) => ({ ...r, soon: r.days <= 30 }));
  return {
    verified,
    total: docs.length,
    needing: docs.filter((d) => d.status !== "verified"),
    renewals,
  };
}

export function daysLabel(days: number): string {
  if (days === 0) return "Today";
  return days === 1 ? "1 day" : `${days} days`;
}

export interface OnShiftPerson {
  userId: string;
  name: string;
  since: string;
}

/** People clocked in now: a log with no clock-out. One entry per person, newest first. */
export function onShiftFrom(logs: readonly AttendanceLog[]): OnShiftPerson[] {
  const seen = new Set<string>();
  const people: OnShiftPerson[] = [];
  for (const log of logs) {
    if (log.clockOutAt !== null || seen.has(log.userId)) continue;
    seen.add(log.userId);
    people.push({ userId: log.userId, name: log.userName, since: log.clockInLabel });
  }
  return people;
}

/** Active staff assigned to this outlet. Business-wide roles (no outlet) are not counted. */
export function staffAtOutlet(members: readonly TeamMember[], outletId: string): number {
  return members.filter((m) => m.status === "active" && m.outletId === outletId).length;
}

/** The web app's billing notice: money due, or an inactive plan. Null when there is nothing to say. */
export function billingNotice(summary: BillingSummary): string | null {
  const due = summary.invoices.filter((i) => i.status === "issued" || i.status === "draft");
  if (due.length > 0) {
    const total = due.reduce((sum, i) => sum + i.totalPaise, 0);
    return `Billing notice: ${inr(total)} due across ${due.length} ${due.length === 1 ? "invoice" : "invoices"}.`;
  }
  if (summary.subscription?.status !== "active") {
    return "Subscription inactive. Activate your plan to enable the Saarthi listing.";
  }
  return null;
}

export function conditionsLeft(count: number): string {
  return `${count} ${count === 1 ? "condition" : "conditions"} left before this outlet is shared with Saarthi.`;
}
