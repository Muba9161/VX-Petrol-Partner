"use client";

import { useState } from "react";
import { Chip } from "@/components/ui/Chip";
import { Skeleton } from "@/components/ui/States";
import { Switch } from "@/components/ui/Switch";
import { updateOutletApi } from "@/lib/api/portal.api";
import { useApp } from "@/state/AppStore";
import type { Outlet } from "@/types/domain";
import { ConditionList } from "../shared/ConditionList";
import { Unavailable } from "./Unavailable";
import type { OverviewData } from "./useOverview";

export function ListingCard({ outlet, data, onChanged }: { outlet: Outlet; data: OverviewData | null; onChanged: () => Promise<void> }) {
  const { toast } = useApp();
  /** What was just picked, until the server has answered. */
  const [picked, setPicked] = useState<boolean | null>(null);
  const listing = data?.saarthi;
  const live = listing?.eligible ?? false;
  const remaining = listing?.conditions.filter((c) => !c.ok).length ?? 0;

  const setVisible = async (visible: boolean) => {
    if (picked !== null) return;
    setPicked(visible);
    try {
      await updateOutletApi(outlet.id, { saarthiVisibilityEnabled: visible });
      await onChanged();
      toast(visible ? "Visibility switched on" : "Visibility switched off", outlet.label);
    } catch {
      toast("Could not update visibility", "Please try again.", "bad");
    } finally {
      setPicked(null);
    }
  };

  return (
    <article className="glass lift tile span-3 rise" style={{ animationDelay: ".1s" }}>
      <div className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <span className="kicker">Saarthi listing</span>
        {listing ? (
          <Chip tone={live ? "t" : "s"} dot={live}>
            {live ? "Eligible" : "Not eligible yet"}
          </Chip>
        ) : null}
      </div>
      {!data ? (
        <Skeleton rows={4} height={68} />
      ) : !listing ? (
        <Unavailable />
      ) : (
        <>
          <div className="stack g6">
            <h2 className="h2">{live ? "Live on Saarthi" : "Not visible yet"}</h2>
            <p className="lead lead-sm">
              {live
                ? "All six eligibility checks pass. Approved public data is active for Saarthi."
                : `${remaining} ${remaining === 1 ? "condition" : "conditions"} left before this outlet is shared with Saarthi.`}
            </p>
          </div>
          <ConditionList conditions={listing.conditions} />
          <div
            className="wrap"
            style={{
              marginTop: "auto",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              paddingTop: 16,
              borderTop: "1px solid var(--line)",
            }}
          >
            <span className="stack" style={{ gap: 3 }}>
              <span style={{ fontSize: 14.5, fontWeight: 500 }}>Show this outlet on Saarthi</span>
              <span className="meta">Public fields only, never documents or staff data</span>
            </span>
            <Switch on={picked ?? listing.visible} label="Show this outlet on Saarthi" onChange={setVisible} />
          </div>
        </>
      )}
    </article>
  );
}
