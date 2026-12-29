"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/States";
import { FUEL_NAMES } from "@/data/fuels";
import {
  confirmAllAvailabilityApi,
  updateOutletAvailabilityApi,
  type FuelAvailabilityItemDto,
} from "@/lib/api/availability.api";
import { ApiClientError } from "@/lib/api/client";
import { useApp } from "@/state/AppStore";
import type { AvailabilityStatus, FuelId } from "@/types/domain";
import { FuelAvailabilityRows } from "../shared/FuelAvailabilityRows";
import { Unavailable } from "./Unavailable";
import type { OverviewData } from "./useOverview";

export function FuelCard({ outletId, data, onFuels }: { outletId: string; data: OverviewData | null; onFuels: (fuels: FuelAvailabilityItemDto[]) => void }) {
  const { toast } = useApp();
  const [busyFuel, setBusyFuel] = useState<FuelId | null>(null);
  const [confirmingAll, setConfirmingAll] = useState(false);
  const hasKnownFuel = data?.fuels?.some((f) => f.state !== "unknown") ?? false;

  const pickFuel = async (fuel: FuelId, status: AvailabilityStatus) => {
    setBusyFuel(fuel);
    try {
      const updated = await updateOutletAvailabilityApi(outletId, { fuelCode: fuel, state: status, source: "owner_portal" });
      onFuels(updated.fuels);
      toast(`${FUEL_NAMES[fuel] ?? fuel} set to ${status}`, "Updated just now · fresh");
    } catch (err) {
      toast("Update failed", err instanceof ApiClientError ? err.message : "Could not update fuel availability.", "bad");
    } finally {
      setBusyFuel(null);
    }
  };

  const confirmAll = async () => {
    setConfirmingAll(true);
    try {
      const updated = await confirmAllAvailabilityApi(outletId, "owner_portal");
      onFuels(updated.fuels);
      toast("All known fuels confirmed", "Updated just now · fresh");
    } catch (err) {
      toast("Could not confirm all", err instanceof ApiClientError ? err.message : "Set at least one fuel first.", "bad");
    } finally {
      setConfirmingAll(false);
    }
  };

  return (
    <article className="glass lift tile span-4 rise" style={{ animationDelay: ".15s" }}>
      <div className="wrap" style={{ alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
        <div className="stack g6">
          <span className="kicker">Fuel availability</span>
          <h2 className="h2">What drivers will see</h2>
        </div>
        <Button small icon="check" busy={confirmingAll} disabled={!hasKnownFuel} onClick={confirmAll}>
          Confirm all unchanged
        </Button>
      </div>
      {!data ? (
        <Skeleton rows={2} height={80} />
      ) : data.fuels ? (
        <FuelAvailabilityRows items={data.fuels} busyFuel={busyFuel} disabled={confirmingAll} onPickFuel={pickFuel} />
      ) : (
        <Unavailable />
      )}
      <p className="meta" style={{ margin: 0 }}>
        Fresh for 15 minutes · “may have changed” up to an hour · unconfirmed after that. Unknown is never shown as available.
      </p>
    </article>
  );
}
