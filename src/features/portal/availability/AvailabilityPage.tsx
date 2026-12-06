"use client";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { PortalPage } from "../PortalPage";
import { FuelAvailabilityRows } from "../shared/FuelAvailabilityRows";

const LEGEND = [
  ["var(--ok)", "Fresh", "Updated in the last 15 minutes"],
  ["var(--warn)", "May have changed", "Reported 15 to 60 minutes ago"],
  ["var(--bad)", "Unconfirmed", "Last report is over an hour old"],
  ["var(--unk)", "Unknown", "No recent update. Never shown as available."],
] as const;

export default function AvailabilityPage() {
  const { state, dispatch, outlet, toast } = useActiveOutlet();
  const log = state.availLog.filter((l) => l.outletId === outlet.id);
  return (
    <PortalPage kicker="Availability" title="Fuel availability" summary={`Set what drivers will see at ${outlet.label}. Your attendants can update it from the mobile app too.`}
      actions={<Button icon="check" onClick={() => { dispatch({ type: "confirmAll", outletId: outlet.id, by: state.authUser?.name ?? "Owner" }); toast("All known fuels confirmed", "Updated just now · fresh"); }}>Confirm all unchanged</Button>}>
      <div className="bento">
        <article className="glass tile span-4">
          <div className="stack g6"><span className="kicker">Right now</span><h2 className="h2">What drivers will see</h2></div>
          <FuelAvailabilityRows />
        </article>
        <article className="glass tile span-2">
          <span className="kicker">How freshness works</span>
          <ul className="list g12">
            {LEGEND.map(([c, t, d]) => (
              <li key={t} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <span className="dot" style={{ background: c, marginTop: 6 }} aria-hidden="true" />
                <span className="stack" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>{t}</b><span className="meta">{d}</span></span>
              </li>
            ))}
          </ul>
        </article>
        <article className="glass tile span-6">
          <div className="stack g6"><span className="kicker">History</span><h2 className="h2">Recent updates</h2></div>
          {log.length === 0 ? <EmptyState kicker="No updates yet" text="Updates from you and your team will appear here." /> : (
            <ul className="list">
              {log.map((l) => {
                const mins = state.clock - l.clock;
                return (
                  <li key={l.id} className="row" style={{ justifyContent: "space-between" }}>
                    <span className="stack" style={{ gap: 3 }}><b style={{ fontSize: 14.5 }}>{l.text}</b><span className="meta">by {l.by}</span></span>
                    <span className="meta">{mins <= 0 ? "Just now" : `${mins} min ago`}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </article>
      </div>
    </PortalPage>
  );
}
