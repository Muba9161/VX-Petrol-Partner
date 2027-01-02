import type { ReactNode } from "react";
import type { DocStatus } from "@/types/domain";

export type Tone = "t" | "a" | "r" | "s";

export function Chip({ tone = "s", dot, spinner, children }: { tone?: Tone; dot?: boolean; spinner?: boolean; children: ReactNode }) {
  return (
    <span className={`chip chip-${tone}`}>
      {dot ? <span className="dot pulse" style={{ background: "var(--ok)" }} aria-hidden="true" /> : null}
      {spinner ? <span className="spinner" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

const DOC_CHIP: Record<DocStatus, { tone: Tone; label: string; spinner?: boolean }> = {
  verified: { tone: "t", label: "Verified" },
  registry_matched: { tone: "t", label: "Registry matched" },
  partially_verified: { tone: "a", label: "Partially verified" },
  manual: { tone: "a", label: "Manual review" },
  manual_review: { tone: "a", label: "Manual review" },
  uploaded: { tone: "s", label: "Processing", spinner: true },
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

export function Tag({ children }: { children: ReactNode }) {
  return <li className="tag">{children}</li>;
}
