"use client";

import { EmptyState } from "@/components/ui/States";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { PortalPage } from "../PortalPage";
import { ConfirmAllButton } from "../shared/ConfirmAllButton";
import { FuelAvailabilityRows } from "../shared/FuelAvailabilityRows";

const LEGEND = [
  ["bg-ok", "Fresh", "Updated in the last 15 minutes"],
  ["bg-warn", "May have changed", "Reported 15 to 60 minutes ago"],
  ["bg-bad", "Unconfirmed", "Last report is over an hour old"],
  ["bg-unk", "Unknown", "No recent update. Never shown as available."],
] as const;

export function AvailabilityPage() {
  const { state, outlet } = useActiveOutlet();
  const log = state.availLog.filter((l) => l.outletId === outlet.id);
  return (
    <PortalPage
      kicker="Availability"
      title="Fuel availability"
      summary={`Set what drivers will see at ${outlet.label}. Your attendants can update it from the mobile app too.`}
      actions={<ConfirmAllButton outletId={outlet.id} />}
    >
      <div className="bento">
        <article className="glass tile span-4">
          <div className="flex flex-col gap-1.5"><span className="kicker">Right now</span><h2 className="h2">What drivers will see</h2></div>
          <FuelAvailabilityRows />
        </article>
        <article className="glass tile span-2">
          <span className="kicker">How freshness works</span>
          <ul className="list">
            {LEGEND.map(([dot, title, detail]) => (
              <li key={title} className="flex items-start gap-3">
                <span className={`dot mt-1.5 ${dot}`} aria-hidden="true" />
                <span className="flex flex-col gap-0.5"><b className="text-ui">{title}</b><span className="meta">{detail}</span></span>
              </li>
            ))}
          </ul>
        </article>
        <article className="glass tile span-6">
          <div className="flex flex-col gap-1.5"><span className="kicker">History</span><h2 className="h2">Recent updates</h2></div>
          {log.length === 0 ? <EmptyState kicker="No updates yet" text="Updates from you and your team will appear here." /> : (
            <ul className="list">
              {log.map((l) => {
                const mins = state.clock - l.clock;
                return (
                  <li key={l.id} className="row justify-between">
                    <span className="flex flex-col gap-[3px]"><b className="text-row">{l.text}</b><span className="meta">by {l.by}</span></span>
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
