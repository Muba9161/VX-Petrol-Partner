import type { ReactNode } from "react";
import type { DocStatus, LeaveStatus, TicketStatus } from "@/types/domain";

type Tone = "t" | "a" | "r" | "s";

export function Chip({ tone = "s", dot, spinner, children }: { tone?: Tone; dot?: boolean; spinner?: boolean; children: ReactNode }) {
  return (
    <span className={`chip chip-${tone}`}>
      {dot ? <span className="dot pulse bg-ok" aria-hidden="true" /> : null}
      {spinner ? <span className="spinner" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

const DOC_CHIP: Record<DocStatus, { tone: Tone; label: string; spinner?: boolean }> = {
  verified: { tone: "t", label: "Verified" },
  manual: { tone: "a", label: "Manual review" },
  processing: { tone: "s", label: "Processing", spinner: true },
  resubmit: { tone: "r", label: "Resubmit" },
  rejected: { tone: "r", label: "Rejected" },
  expired: { tone: "r", label: "Expired" },
  missing: { tone: "s", label: "Not uploaded" },
};

export function DocStatusChip({ status }: { status: DocStatus }) {
  const c = DOC_CHIP[status];
  return <Chip tone={c.tone} spinner={c.spinner}>{c.label}</Chip>;
}

const TICKET_TONE: Record<TicketStatus, Tone> = { Open: "a", "In progress": "a", Scheduled: "s", Closed: "t" };

export function TicketStatusChip({ status }: { status: TicketStatus }) {
  return <Chip tone={TICKET_TONE[status]}>{status}</Chip>;
}

const LEAVE_TONE: Record<LeaveStatus, Tone> = { Pending: "a", Approved: "t", Declined: "r" };

export function LeaveStatusChip({ status }: { status: LeaveStatus }) {
  return <Chip tone={LEAVE_TONE[status]}>{status}</Chip>;
}

export function Tag({ children }: { children: ReactNode }) {
  return <li className="tag">{children}</li>;
}
