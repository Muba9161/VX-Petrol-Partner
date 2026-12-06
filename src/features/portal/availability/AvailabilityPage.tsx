"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Fields";
import { EmptyState, ErrorState, PermissionState, Skeleton } from "@/components/ui/States";
import { FUEL_NAMES } from "@/data/outlets";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import {
  confirmAllAvailabilityApi,
  getOutletAvailabilityApi,
  updateOutletAvailabilityApi,
  type OutletAvailabilityDto,
} from "@/lib/api/availability.api";
import { ApiClientError } from "@/lib/api/client";
import type { AvailabilityStatus, FuelId, Role } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { FuelAvailabilityRows } from "../shared/FuelAvailabilityRows";

const AVAILABILITY_ROLES = new Set<Role>([
  "Owner",
  "General manager",
  "Outlet manager",
  "Supervisor",
  "Fuel attendant",
]);

const LEGEND = [
  ["var(--ok)", "Fresh", "Updated in the last 15 minutes"],
  ["var(--warn)", "May have changed", "Reported 15 to 60 minutes ago"],
  ["var(--bad)", "Unconfirmed", "Last report is over an hour old"],
  ["var(--unk)", "Unknown", "No recent update. Never shown as available."],
] as const;

function formatLogAge(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diffMin === 0) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const timeStr = new Date(iso)
    .toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })
    .toLowerCase();
  return timeStr;
}

function sourceLabel(src: "owner_portal" | "attendant_app" | "system_expiry"): string {
  if (src === "attendant_app") return "Attendant app";
  if (src === "system_expiry") return "System";
  return "Owner portal";
}

export default function AvailabilityPage() {
  const { state, hasOutlet, outlet, toast } = useActiveOutlet();
  const [data, setData] = useState<OutletAvailabilityDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [busyFuel, setBusyFuel] = useState<FuelId | null>(null);
  const [confirmingAll, setConfirmingAll] = useState(false);
  const [note, setNote] = useState("");

  const isPlatformAdmin =
    state.authUser?.systemRole === "VORLDX_ADMIN" ||
    state.authUser?.systemRole === "COMPLIANCE_REVIEWER";
  const canUpdate =
    state.memberships.length === 0
      ? true
      : isPlatformAdmin || state.memberships.some((m) => AVAILABILITY_ROLES.has(m.role));

  const loadAvailability = useCallback(async (outletId: string) => {
    const res = await getOutletAvailabilityApi(outletId);
    setData(res);
  }, []);

  useEffect(() => {
    if (!hasOutlet || !outlet.id || !canUpdate) return;
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      setForbidden(false);
      loadAvailability(outlet.id)
        .catch((err) => {
          if (!active) return;
          if (err instanceof ApiClientError && err.status === 403) {
            setForbidden(true);
          } else {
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
  }, [hasOutlet, outlet.id, canUpdate, loadAvailability]);

  const refresh = () => {
    if (!outlet.id) return;
    setLoading(true);
    setError(null);
    loadAvailability(outlet.id)
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 403) {
          setForbidden(true);
        } else {
          setError(err instanceof ApiClientError ? err.message : "Could not load availability.");
        }
      })
      .finally(() => setLoading(false));
  };

  const handlePickFuel = async (fuel: FuelId, status: AvailabilityStatus) => {
    if (!outlet.id) return;
    setBusyFuel(fuel);
    try {
      const updated = await updateOutletAvailabilityApi(outlet.id, {
        fuelCode: fuel,
        state: status,
        note: note.trim() ? note.trim() : null,
        source: "owner_portal",
      });
      setData(updated);
      setNote("");
      toast(`${FUEL_NAMES[fuel] ?? fuel} set to ${status}`, "Saved · Saarthi cache refreshed");
    } catch (err) {
      toast(
        "Update failed",
        err instanceof ApiClientError ? err.message : "Could not update fuel availability.",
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
      const updated = await confirmAllAvailabilityApi(outlet.id, "owner_portal");
      setData(updated);
      toast("All known fuels confirmed", "Updated just now · fresh");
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
    <PortalPage
      kicker="Availability"
      title="Fuel availability"
      summary={`Set what drivers will see at ${outlet.label}. Your attendants can update it from the mobile app too.`}
      onRetry={refresh}
      actions={
        canUpdate && !forbidden ? (
          <Button
            icon="check"
            busy={confirmingAll}
            disabled={!hasOutlet || loading || !hasKnownFuel}
            onClick={handleConfirmAll}
          >
            Confirm all unchanged
          </Button>
        ) : undefined
      }
    >
      {!canUpdate || forbidden ? (
        <section className="glass tile">
          <PermissionState who="your outlet owner" />
        </section>
      ) : loading ? (
        <Skeleton rows={4} height={84} />
      ) : error || !data ? (
        <ErrorState text={error ?? "Availability unavailable."} onRetry={refresh} />
      ) : (
        <div className="bento">
          <article className="glass tile span-4">
            <div className="stack g6">
              <span className="kicker">Right now</span>
              <h2 className="h2">What drivers will see</h2>
            </div>
            <FuelAvailabilityRows
              items={data.fuels}
              busyFuel={busyFuel}
              disabled={confirmingAll}
              onPickFuel={handlePickFuel}
            />
            <TextField
              label="Optional status note"
              name="availabilityNote"
              maxLength={140}
              placeholder="e.g. Tanker arriving at 6:00 pm (attached to next change)"
              value={note}
              onChange={(ev) => setNote(ev.target.value)}
            />
          </article>
          <article className="glass tile span-2">
            <span className="kicker">How freshness works</span>
            <ul className="list g12">
              {LEGEND.map(([c, t, d]) => (
                <li key={t} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <span className="dot" style={{ background: c, marginTop: 6 }} aria-hidden="true" />
                  <span className="stack" style={{ gap: 2 }}>
                    <b style={{ fontSize: 14 }}>{t}</b>
                    <span className="meta">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </article>
          <article className="glass tile span-6">
            <div className="stack g6">
              <span className="kicker">History</span>
              <h2 className="h2">Recent updates</h2>
            </div>
            {data.logs.length === 0 ? (
              <EmptyState
                kicker="No updates yet"
                text="Updates from you and your team will appear here."
              />
            ) : (
              <ul className="list">
                {data.logs.map((l) => (
                  <li key={l.id} className="row" style={{ justifyContent: "space-between", gap: 12 }}>
                    <span className="stack" style={{ gap: 3 }}>
                      <b style={{ fontSize: 14.5 }}>
                        {FUEL_NAMES[l.fuelCode] ?? l.fuelCode} set to{" "}
                        {l.newState.charAt(0).toUpperCase() + l.newState.slice(1)}
                      </b>
                      <span className="meta">
                        by {l.updatedByName ?? "Staff"} · {sourceLabel(l.updateSource)}
                        {l.note ? ` · ${l.note}` : ""}
                      </span>
                    </span>
                    <span className="meta">{formatLogAge(l.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>
      )}
    </PortalPage>
  );
}
