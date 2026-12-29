import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/States";
import { Unavailable } from "./Unavailable";
import type { OverviewData } from "./useOverview";

export function OnShiftCard({ data }: { data: OverviewData | null }) {
  return (
    <article className="glass lift tile span-2 rise" style={{ animationDelay: ".2s" }}>
      <span className="kicker">On shift now</span>
      {!data ? <Skeleton rows={2} height={68} /> : data.onShift ? <People data={data} onShift={data.onShift} /> : <Unavailable />}
      <ButtonLink href="/portal/team?invite=1" icon="plus" className="">
        Invite staff
      </ButtonLink>
    </article>
  );
}

function People({ data, onShift }: { data: OverviewData; onShift: NonNullable<OverviewData["onShift"]> }) {
  return (
    <>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <span style={{ font: "600 44px/1 var(--font-display)", letterSpacing: "-.03em", color: "var(--strong)" }}>
          {onShift.length}
        </span>
        {data.staff ? <span style={{ fontSize: 15, color: "var(--muted)" }}>of {data.staff.length} staff</span> : null}
      </div>
      {onShift.length === 0 ? (
        <EmptyState kicker="No one on shift" text="Nobody has clocked in at this outlet yet." />
      ) : (
        <ul className="list g12">
          {onShift.slice(0, 3).map((log, i) => {
            const role = data.team.find((m) => m.userId === log.userId)?.role;
            return (
              <li key={log.id} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Avatar name={log.userName} index={i} />
                <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{log.userName}</span>
                  <span className="meta">
                    {role ? `${role} · ` : ""}in {log.clockInLabel}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
