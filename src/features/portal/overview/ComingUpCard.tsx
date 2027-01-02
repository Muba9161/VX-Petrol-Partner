"use client";

import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Progress } from "@/components/ui/Progress";
import { EmptyState, Skeleton } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import type { TicketDto } from "@/lib/api/operations.api";
import type { ApiDocumentDto } from "@/lib/api/portal.api";
import { TICKET_STATUSES } from "../operations/ticket-status";
import { nextRenewals } from "./renewals";
import { Unavailable } from "./Unavailable";
import type { OverviewData } from "./useOverview";

const RENEW_SOON_DAYS = 30;

export function ComingUpCard({ data }: { data: OverviewData | null }) {
  const [tab, setTab] = useState<"renewals" | "maintenance">("renewals");
  return (
    <article className="glass lift tile span-6 rise" style={{ animationDelay: ".25s" }}>
      <div className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div className="stack g6">
          <span className="kicker">Coming up</span>
          <h2 className="h2">{tab === "renewals" ? "Document renewals" : "Maintenance tickets"}</h2>
        </div>
        <Tabs
          label="Choose list"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "renewals", label: "Renewals" },
            { id: "maintenance", label: "Maintenance" },
          ]}
        />
      </div>
      {!data ? (
        <Skeleton rows={1} height={96} />
      ) : tab === "renewals" ? (
        data.documents ? <Renewals documents={data.documents} /> : <Unavailable />
      ) : data.tickets ? (
        <Tickets tickets={data.tickets} />
      ) : (
        <Unavailable />
      )}
    </article>
  );
}

function Renewals({ documents }: { documents: ApiDocumentDto[] }) {
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setGrown(true), 50);
    return () => clearTimeout(timer);
  }, []);

  const renewals = nextRenewals(documents);
  if (renewals.length === 0) {
    return <EmptyState kicker="No renewals" text="No documents at this outlet have an expiry date yet." />;
  }
  return (
    <ul className="tri list" style={{ display: "grid" }}>
      {renewals.map(({ id, name, days }) => {
        const soon = days <= RENEW_SOON_DAYS;
        return (
          <li key={id} className="cell">
            <span className="wrap" style={{ justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
              <span style={{ fontWeight: 600, fontSize: 14.5 }}>{name}</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: soon ? "var(--a-text)" : "var(--t-text)", whiteSpace: "nowrap" }}>
                {days <= 0 ? "Expired" : `${days} days`}
              </span>
            </span>
            <span className="meta">{soon ? "Upload the renewed copy now" : "Upload the renewed copy when ready"}</span>
            <Progress
              pct={grown ? Math.min(100, Math.max(6, Math.round((days / 365) * 100))) : 0}
              tone={soon ? "var(--warn)" : "var(--ok)"}
            />
          </li>
        );
      })}
    </ul>
  );
}

function Tickets({ tickets }: { tickets: TicketDto[] }) {
  const open = tickets.filter((t) => t.status !== "resolved").slice(0, 3);
  if (open.length === 0) {
    return (
      <EmptyState
        kicker="No open tickets"
        text="No maintenance tickets are open at this outlet."
        action={
          <ButtonLink href="/portal/operations" variant="primary">
            Open operations
          </ButtonLink>
        }
      />
    );
  }
  return (
    <ul className="tri list" style={{ display: "grid" }}>
      {open.map((t) => {
        const status = TICKET_STATUSES.find((s) => s.value === t.status);
        return (
          <li key={t.id} className="cell">
            <span className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <span style={{ fontWeight: 600, fontSize: 14.5 }}>{t.title}</span>
              {status ? <Chip tone={status.tone}>{status.label}</Chip> : null}
            </span>
            <span className="meta">{t.description}</span>
          </li>
        );
      })}
    </ul>
  );
}
