"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Chip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { EmptyState, ErrorState, PermissionState, Skeleton } from "@/components/ui/States";
import { Switch } from "@/components/ui/Switch";
import { FUEL_NAMES } from "@/data/outlets";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import {
  getSaarthiStatusApi,
  type OutletSaarthiStatusDto,
} from "@/lib/api/availability.api";
import { ApiClientError } from "@/lib/api/client";
import { updateOutletApi } from "@/lib/api/portal.api";
import { freshness, TONE_VAR } from "@/lib/format";
import type { Role } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { ConditionList } from "../shared/ConditionList";

const SHARED = ["Location", "Fuel types", "Opening hours", "Time-stamped availability"];
const NEVER = ["Documents", "Staff records", "PAN or KYC"];
const SAARTHI_VIEW_ROLES = new Set<Role>(["Owner", "General manager", "Outlet manager"]);

function formatSyncTime(iso: string): string {
  const dt = new Date(iso);
  const time = dt
    .toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })
    .toLowerCase();
  const date = dt.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  return `${date} · ${time}`;
}

export default function SaarthiPage() {
  const { state, dispatch, hasOutlet, outlet, toast } = useActiveOutlet();
  const [statusData, setStatusData] = useState<OutletSaarthiStatusDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [toggling, setToggling] = useState(false);

  const isPlatformAdmin =
    state.authUser?.systemRole === "VORLDX_ADMIN" ||
    state.authUser?.systemRole === "COMPLIANCE_REVIEWER";
  const canView =
    state.memberships.length === 0
      ? true
      : isPlatformAdmin || state.memberships.some((m) => SAARTHI_VIEW_ROLES.has(m.role));

  const loadStatus = useCallback(async (outletId: string) => {
    const res = await getSaarthiStatusApi(outletId);
    setStatusData(res);
  }, []);

  useEffect(() => {
    if (!hasOutlet || !outlet.id || !canView) return;
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      setForbidden(false);
      loadStatus(outlet.id)
        .catch((err) => {
          if (!active) return;
          if (err instanceof ApiClientError && err.status === 403) {
            setForbidden(true);
          } else {
            setError(err instanceof ApiClientError ? err.message : "Could not load Saarthi status.");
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
  }, [hasOutlet, outlet.id, canView, loadStatus]);

  const refresh = () => {
    if (!outlet.id) return;
    setLoading(true);
    setError(null);
    loadStatus(outlet.id)
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 403) {
          setForbidden(true);
        } else {
          setError(err instanceof ApiClientError ? err.message : "Could not load Saarthi status.");
        }
      })
      .finally(() => setLoading(false));
  };

  const toggleVisibility = async (nextVisible: boolean) => {
    if (!outlet.id || toggling) return;
    setToggling(true);
    dispatch({ type: "setVisible", outletId: outlet.id, value: nextVisible });
    try {
      await updateOutletApi(outlet.id, { saarthiVisibilityEnabled: nextVisible });
      await loadStatus(outlet.id);
      toast(nextVisible ? "Visibility switched on" : "Visibility switched off", outlet.label);
    } catch (err) {
      dispatch({ type: "setVisible", outletId: outlet.id, value: !nextVisible });
      toast(
        "Could not update visibility",
        err instanceof ApiClientError ? err.message : "Please try again.",
        "bad",
      );
    } finally {
      setToggling(false);
    }
  };

  const live = statusData?.eligible ?? false;
  const visible = statusData?.visible ?? false;
  const conditions = statusData?.conditions ?? [];
  const remaining = conditions.filter((c) => !c.ok).length;
  const preview = statusData?.publicPreview;

  return (
    <PortalPage
      kicker="Saarthi listing"
      title="Your Saarthi listing"
      summary="Petrol Partner manages verified station records and time-stamped fuel availability, sharing only your approved public data with Saarthi."
      onRetry={refresh}
    >
      {!canView || forbidden ? (
        <section className="glass tile">
          <PermissionState who="your outlet owner" />
        </section>
      ) : loading ? (
        <Skeleton rows={4} height={96} />
      ) : error || !statusData || !preview ? (
        <ErrorState text={error ?? "Saarthi status unavailable."} onRetry={refresh} />
      ) : (
        <div className="bento">
          <article className="glass tile span-3">
            <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span className="kicker">Status</span>
              <Chip tone={live ? "t" : "s"} dot={live}>
                {live ? "Eligible" : "Not eligible yet"}
              </Chip>
            </div>
            <div className="stack g6">
              <h2 className="h2">{live ? "Live on Saarthi" : "Not visible yet"}</h2>
              <p className="lead lead-sm">
                {live
                  ? "All six conditions are met. Approved public outlet records are served to Saarthi."
                  : `${remaining} ${remaining === 1 ? "condition" : "conditions"} left before ${outlet.label} is shared with Saarthi.`}
              </p>
            </div>
            <ConditionList conditions={conditions} />
            <div className="wrap g8">
              {!live ? (
                <Link href="/portal/documents" className="btn btn-ghost btn-sm">
                  Finish documents
                </Link>
              ) : null}
              {conditions.some((c) => c.key === "location_verified" && !c.ok) ? (
                <Link href="/portal/outlets" className="btn btn-ghost btn-sm">
                  Add coordinates
                </Link>
              ) : null}
            </div>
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
                <span className="meta">Switch off any time</span>
              </span>
              <Switch
                on={visible}
                label="Show this outlet on Saarthi"
                onChange={toggleVisibility}
              />
            </div>
          </article>

          <article className="glass tile span-3">
            <span className="kicker">What drivers will see</span>
            <div className="glass2 stack g12" style={{ borderRadius: 22, padding: 20 }}>
              <div className="stack g6">
                <b style={{ fontSize: 18, fontFamily: "var(--font-display)" }}>
                  {preview.public_name}
                </b>
                <span className="meta">{preview.address}</span>
                <span className="meta">
                  {preview.operating_hours} ·{" "}
                  {preview.operational_status === "open" ? "Open" : "Closed"}
                </span>
              </div>
              <ul className="list g8">
                {preview.fuel_types.map((f) => {
                  const entry = preview.availability_by_fuel[f];
                  const fr = freshness(entry?.age_minutes ?? null);
                  const stateText =
                    entry && entry.state !== "unknown"
                      ? entry.state.charAt(0).toUpperCase() + entry.state.slice(1)
                      : "Unknown";
                  return (
                    <li key={f} className="row" style={{ justifyContent: "space-between", gap: 8 }}>
                      <b>{FUEL_NAMES[f] ?? f}</b>
                      <span
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "center",
                          fontSize: 13,
                          color: "var(--muted)",
                        }}
                      >
                        <span
                          className="dot"
                          style={{ background: TONE_VAR[fr.tone] }}
                          aria-hidden="true"
                        />
                        {stateText} · {fr.text}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {!live || !visible ? (
                <div className="banner banner-s">
                  <Icon name="info" size={18} />
                  This is a preview. It is not shown on Saarthi until every condition is met.
                </div>
              ) : null}
            </div>
            <div className="stack g10">
              <span className="kicker">Shared with Saarthi</span>
              <ul className="wrap g8" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {SHARED.map((t) => (
                  <li key={t} className="tchip">
                    <Icon name="check" size={14} />
                    {t}
                  </li>
                ))}
              </ul>
              <span className="kicker">Never shared</span>
              <ul className="wrap g8" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {NEVER.map((t) => (
                  <li key={t} className="chip chip-s">
                    <Icon name="lock" size={14} />
                    {t}
                  </li>
                ))}
              </ul>
              <p className="meta" style={{ margin: 0 }}>
                Discovery numbers from Saarthi are never labelled as sales.
              </p>
            </div>
          </article>

          <article className="glass tile span-6">
            <div className="stack g6">
              <span className="kicker">Sync activity</span>
              <h2 className="h2">Recent Saarthi payload snapshots</h2>
            </div>
            {statusData.syncLogs.length === 0 ? (
              <EmptyState
                kicker="No sync events yet"
                text="Eligibility transitions and fuel updates automatically log sanitized Saarthi snapshots here."
              />
            ) : (
              <ul className="list">
                {statusData.syncLogs.map((log) => (
                  <li key={log.id} className="row" style={{ justifyContent: "space-between", gap: 12 }}>
                    <span className="stack" style={{ gap: 2 }}>
                      <b style={{ fontSize: 14.5 }}>
                        {log.syncType.replace(/_/g, " ")} ·{" "}
                        {log.eligible ? "Eligible public payload" : "Not eligible (withheld)"}
                      </b>
                      <span className="meta">{formatSyncTime(log.createdAt)}</span>
                    </span>
                    <Chip tone={log.status === "delivered" ? "t" : log.status === "failed" ? "r" : "s"}>
                      {log.status}
                    </Chip>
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
