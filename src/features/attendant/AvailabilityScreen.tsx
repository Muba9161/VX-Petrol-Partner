"use client";

import { useCallback, useEffect, useState } from "react";
import { Freshness, SegmentedAvailability } from "@/components/ui/FuelControl";
import { Icon } from "@/components/ui/Icon";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { FUEL_NAMES } from "@/data/fuels";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import {
  confirmAllAvailabilityApi,
  getOutletAvailabilityApi,
  updateOutletAvailabilityApi,
  type OutletAvailabilityDto,
} from "@/lib/api/availability.api";
import { ApiClientError } from "@/lib/api/client";
import type { AvailabilityStatus, FuelId } from "@/types/domain";

export default function AvailabilityScreen() {
  const { hasOutlet, outlet, toast } = useActiveOutlet();
  const [data, setData] = useState<OutletAvailabilityDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyFuel, setBusyFuel] = useState<FuelId | null>(null);
  const [confirmingAll, setConfirmingAll] = useState(false);

  const loadAvailability = useCallback(async (outletId: string) => {
    const res = await getOutletAvailabilityApi(outletId);
    setData(res);
  }, []);

  useEffect(() => {
    if (!hasOutlet || !outlet.id) return;
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      loadAvailability(outlet.id)
        .catch((err) => {
          if (active) {
            setError(err instanceof ApiClientError ? err.message : "Could not load availability.");
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [hasOutlet, outlet.id, loadAvailability]);

  const refresh = () => {
    if (!outlet.id) return;
    setLoading(true);
    setError(null);
    loadAvailability(outlet.id)
      .catch((err) => {
        setError(err instanceof ApiClientError ? err.message : "Could not load availability.");
      })
      .finally(() => setLoading(false));
  };

  const handlePick = async (fuel: FuelId, status: AvailabilityStatus) => {
    if (!outlet.id) return;
    setBusyFuel(fuel);
    try {
      const updated = await updateOutletAvailabilityApi(outlet.id, {
        fuelCode: fuel,
        state: status,
        source: "attendant_app",
      });
      setData(updated);
      toast(`${FUEL_NAMES[fuel] ?? fuel} set to ${status}`, "Saved just now · visible to your manager");
    } catch (err) {
      toast(
        "Update failed",
        err instanceof ApiClientError ? err.message : "Could not save availability.",
        "bad",
      );
    } finally {
      setBusyFuel(null);
    }
  };

  const handleConfirmAll = async () => {
    if (!outlet.id) return;
    setConfirmingAll(true);
    try {
      const updated = await confirmAllAvailabilityApi(outlet.id, "attendant_app");
      setData(updated);
      toast("All known fuels confirmed", "Saved just now · visible to your manager");
    } catch (err) {
      toast(
        "Could not confirm all",
        err instanceof ApiClientError ? err.message : "Set at least one fuel first.",
        "bad",
      );
    } finally {
      setConfirmingAll(false);
    }
  };

  const hasKnownFuel = (data?.fuels ?? []).some((f) => f.state !== "unknown");

  return (
    <>
      <div className="rise stack g6" style={{ animationDelay: ".06s" }}>
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.1, letterSpacing: "-.025em", fontWeight: 600 }}>
          Fuel availability
        </h1>
        <p className="lead" style={{ fontSize: 14 }}>
          {hasOutlet
            ? `${outlet.label} · tap what you see at the pump. Shared with Saarthi when this outlet is live.`
            : "Ask your outlet owner to assign you to an outlet."}
        </p>
      </div>
      {!hasOutlet ? (
        <EmptyState icon="pump" kicker="No outlet" text="No outlet is assigned to your account yet." />
      ) : loading ? (
        <Skeleton rows={3} height={116} />
      ) : error || !data ? (
        <ErrorState text={error ?? "Could not load availability."} onRetry={refresh} />
      ) : (
        <>
          {data.fuels.map((item, i) => (
            <section
              key={item.fuelCode}
              className="glass rise"
              aria-label={FUEL_NAMES[item.fuelCode] ?? item.fuelCode}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 12,
                padding: "14px 14px 14px 16px",
                borderRadius: "var(--r-inner)",
                animationDelay: `${0.12 + i * 0.06}s`,
              }}
            >
              <div className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <span style={{ font: "600 20px/1 var(--font-display)", letterSpacing: "-.01em", color: "var(--strong)" }}>
                  {FUEL_NAMES[item.fuelCode] ?? item.fuelCode}
                </span>
                <Freshness short minutes={item.ageMinutes} />
              </div>
              <SegmentedAvailability
                big
                name={FUEL_NAMES[item.fuelCode] ?? item.fuelCode}
                value={item.state === "unknown" ? null : item.state}
                disabled={confirmingAll || busyFuel === item.fuelCode}
                onPick={(status) => handlePick(item.fuelCode, status)}
              />
            </section>
          ))}
          <button
            type="button"
            className="cta rise"
            style={{ animationDelay: ".3s" }}
            disabled={confirmingAll || busyFuel !== null || !hasKnownFuel}
            onClick={handleConfirmAll}
          >
            <Icon name="check" size={18} />
            {confirmingAll ? "Confirming…" : "Nothing changed, confirm all"}
          </button>
        </>
      )}
    </>
  );
}
