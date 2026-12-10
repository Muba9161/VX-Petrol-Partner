"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Chip, DocStatusChip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { Progress } from "@/components/ui/Progress";
import { EmptyState } from "@/components/ui/States";
import { Switch } from "@/components/ui/Switch";
import { Tabs } from "@/components/ui/Tabs";
import { VerificationRing } from "@/components/ui/VerificationRing";
import { FUEL_NAMES } from "@/data/outlets";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import {
  confirmAllAvailabilityApi,
  getOutletAvailabilityApi,
  getSaarthiStatusApi,
  updateOutletAvailabilityApi,
  type FuelAvailabilityItemDto,
  type OutletSaarthiStatusDto,
} from "@/lib/api/availability.api";
import { getBillingSummaryApi, type BillingSummaryDto } from "@/lib/api/billing.api";
import { ApiClientError } from "@/lib/api/client";
import { updateOutletApi } from "@/lib/api/portal.api";
import { greeting, inr } from "@/lib/format";
import type { AvailabilityStatus, FuelId, OutletDocument, TicketStatus } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { ConditionList } from "../shared/ConditionList";
import { FuelAvailabilityRows } from "../shared/FuelAvailabilityRows";
import { UploadDialog } from "../shared/UploadDialog";

const TICKET_CHIP: Record<TicketStatus, "a" | "s" | "t"> = {
  Open: "a",
  "In progress": "a",
  Scheduled: "s",
  Closed: "t",
};

export default function OverviewPage() {
  const { state, dispatch, hasOutlet, outlet, counts, conditions: fallbackConditions, live: fallbackLive, visible: fallbackVisible, team, toast } =
    useActiveOutlet();
  const [tab, setTab] = useState<"renewals" | "maintenance">("renewals");
  const [hello, setHello] = useState("Welcome");
  const [upload, setUpload] = useState<OutletDocument | null>(null);
  const [bars, setBars] = useState(false);

  const [availabilityFuels, setAvailabilityFuels] = useState<FuelAvailabilityItemDto[] | undefined>(
    undefined,
  );
  const [saarthiStatus, setSaarthiStatus] = useState<OutletSaarthiStatusDto | null>(null);
  const [billingSummary, setBillingSummary] = useState<BillingSummaryDto | null>(null);
  const [busyFuel, setBusyFuel] = useState<FuelId | null>(null);
  const [confirmingAll, setConfirmingAll] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setHello(greeting(new Date().getHours()));
      setBars(true);
    }, 50);
    return () => clearTimeout(t);
  }, []);

  const loadLiveCards = useCallback(async (outletId: string) => {
    const [availRes, saarthiRes, billingRes] = await Promise.all([
      getOutletAvailabilityApi(outletId).catch(() => null),
      getSaarthiStatusApi(outletId).catch(() => null),
      getBillingSummaryApi().catch(() => null),
    ]);
    if (availRes) setAvailabilityFuels(availRes.fuels);
    if (saarthiRes) setSaarthiStatus(saarthiRes);
    if (billingRes) setBillingSummary(billingRes);
  }, []);

  useEffect(() => {
    if (!hasOutlet || !outlet.id) return;
    let active = true;
    const t = setTimeout(() => {
      if (!active) return;
      loadLiveCards(outlet.id);
    }, 0);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [hasOutlet, outlet.id, loadLiveCards]);

  const needing = counts.docs.filter((d) => d.status !== "verified");
  const activeConditions = saarthiStatus?.conditions ?? fallbackConditions;
  const live = saarthiStatus?.eligible ?? fallbackLive;
  const visible = saarthiStatus?.visible ?? fallbackVisible;
  const remaining = activeConditions.filter((c) => !c.ok).length;
  const onShift = team.filter((m) => m.state === "on-shift");
  const renewals = counts.docs
    .filter((d) => d.expiresInDays !== null)
    .sort((a, b) => a.expiresInDays! - b.expiresInDays!)
    .slice(0, 3);
  const tickets = state.tickets.filter((t) => t.outletId === outlet.id).slice(0, 3);
  const nextRenewal = renewals[0];

  const firstName = state.authUser?.name.split(/\s+/)[0] ?? "Owner";
  const hasKnownFuel = (availabilityFuels ?? []).some((f) => f.state !== "unknown");
  const dueBillingInvoices = (billingSummary?.invoices ?? []).filter(
    (inv) => inv.status === "issued" || inv.status === "draft",
  );
  const dueBillingPaise = dueBillingInvoices.reduce((acc, inv) => acc + inv.totalPaise, 0);

  const handlePickFuel = async (fuel: FuelId, status: AvailabilityStatus) => {
    if (!outlet.id) return;
    setBusyFuel(fuel);
    try {
      const updated = await updateOutletAvailabilityApi(outlet.id, {
        fuelCode: fuel,
        state: status,
        source: "owner_portal",
      });
      setAvailabilityFuels(updated.fuels);
      await loadLiveCards(outlet.id);
      toast(`${FUEL_NAMES[fuel] ?? fuel} set to ${status}`, "Updated just now · fresh");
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
      setAvailabilityFuels(updated.fuels);
      await loadLiveCards(outlet.id);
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

  return (
    <PortalPage
      kicker="Overview"
      title={`${hello}, ${firstName}`}
      summary={
        live
          ? outlet.summaryLive
          : `${outlet.label} needs ${remaining} more ${remaining === 1 ? "condition" : "conditions"} before it can go live on Saarthi.`
      }
    >
      {billingSummary &&
      (dueBillingInvoices.length > 0 || billingSummary.subscription?.status !== "active") ? (
        <div className="banner banner-a" role="status" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <span>
            {dueBillingInvoices.length > 0
              ? `Billing notice: ${inr(dueBillingPaise)} due across ${dueBillingInvoices.length} ${dueBillingInvoices.length === 1 ? "invoice" : "invoices"}.`
              : "Subscription inactive — activate your plan to enable Saarthi listing."}
          </span>
          <Link href="/portal/billing" className="btn btn-ghost btn-sm">
            Open billing
          </Link>
        </div>
      ) : null}
      <div className="bento">
        <article className="glass lift tile span-3 rise" style={{ animationDelay: ".05s" }}>
          <div className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <span className="kicker">Verification</span>
            <Link href="/portal/documents" className="textbtn" style={{ display: "inline-flex", alignItems: "center" }}>
              Open checklist
            </Link>
          </div>
          <div className="wrap" style={{ alignItems: "center", gap: 22 }}>
            <VerificationRing verified={counts.verified} total={counts.total} />
            <div className="stack g6" style={{ flex: "1 1 200px", minWidth: 0 }}>
              <h2 className="h2">
                {needing.length === 0
                  ? "All documents verified"
                  : `${needing.length} ${needing.length === 1 ? "document needs" : "documents need"} attention`}
              </h2>
              <p className="lead lead-sm">
                {needing.length === 0
                  ? "Nothing needs you right now. Renewal reminders go out well before anything expires."
                  : "A reviewer is checking some records. Others may need a clearer copy from you."}
              </p>
            </div>
          </div>
          {needing.length > 0 ? (
            <ul className="list">
              {needing.slice(0, 3).map((d) => (
                <li key={d.id} className="row">
                  <span className="stack" style={{ flex: "1 1 200px", minWidth: 0, gap: 3 }}>
                    <span style={{ fontWeight: 600, fontSize: 14.5 }}>{d.name}</span>
                    <span className="meta">
                      {d.meta}
                      {d.note ? ` — ${d.note}` : ""}
                    </span>
                  </span>
                  <DocStatusChip status={d.status} />
                  {d.status === "resubmit" ||
                  d.status === "missing" ||
                  d.status === "rejected" ||
                  d.status === "expired" ? (
                    <Button small onClick={() => setUpload(d)}>
                      Upload
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : nextRenewal ? (
            <div className="banner banner-t">
              <Icon name="check" size={18} />
              Next renewal: {nextRenewal.name} in {nextRenewal.expiresInDays} days. Reminders are on.
            </div>
          ) : null}
        </article>

        <article className="glass lift tile span-3 rise" style={{ animationDelay: ".1s" }}>
          <div className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <span className="kicker">Saarthi listing</span>
            <Chip tone={live ? "t" : "s"} dot={live}>
              {live ? "Eligible" : "Not eligible yet"}
            </Chip>
          </div>
          <div className="stack g6">
            <h2 className="h2">{live ? "Live on Saarthi" : "Not visible yet"}</h2>
            <p className="lead lead-sm">
              {live
                ? "All six eligibility checks pass. Approved public data is active for Saarthi."
                : `${remaining} ${remaining === 1 ? "condition" : "conditions"} left before this outlet is shared with Saarthi.`}
            </p>
          </div>
          <ConditionList conditions={activeConditions} />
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
              <span className="meta">Public fields only — never documents or staff data</span>
            </span>
            <Switch
              on={visible}
              label="Show this outlet on Saarthi"
              onChange={async (v) => {
                dispatch({ type: "setVisible", outletId: outlet.id, value: v });
                try {
                  await updateOutletApi(outlet.id, { saarthiVisibilityEnabled: v });
                  await loadLiveCards(outlet.id);
                  toast(v ? "Visibility switched on" : "Visibility switched off", outlet.label);
                } catch {
                  dispatch({ type: "setVisible", outletId: outlet.id, value: !v });
                  toast("Could not update visibility", "Please try again.", "bad");
                }
              }}
            />
          </div>
        </article>

        <article className="glass lift tile span-4 rise" style={{ animationDelay: ".15s" }}>
          <div className="wrap" style={{ alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
            <div className="stack g6">
              <span className="kicker">Fuel availability</span>
              <h2 className="h2">What drivers will see</h2>
            </div>
            <Button
              small
              icon="check"
              busy={confirmingAll}
              disabled={!hasOutlet || !hasKnownFuel}
              onClick={handleConfirmAll}
            >
              Confirm all unchanged
            </Button>
          </div>
          <FuelAvailabilityRows
            items={availabilityFuels}
            busyFuel={busyFuel}
            disabled={confirmingAll}
            onPickFuel={handlePickFuel}
          />
          <p className="meta" style={{ margin: 0 }}>
            Fresh for 15 minutes · “may have changed” up to an hour · unconfirmed after that. Unknown is never shown as available.
          </p>
        </article>

        <article className="glass lift tile span-2 rise" style={{ animationDelay: ".2s" }}>
          <span className="kicker">On shift now</span>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ font: "600 44px/1 var(--font-display)", letterSpacing: "-.03em", color: "var(--strong)" }}>
              {onShift.length}
            </span>
            <span style={{ fontSize: 15, color: "var(--muted)" }}>of {team.length} staff</span>
          </div>
          {onShift.length === 0 ? (
            <EmptyState kicker="No one on shift" text="Nobody has clocked in at this outlet yet." />
          ) : (
            <ul className="list g12">
              {onShift.slice(0, 3).map((p, i) => (
                <li key={p.id} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <Avatar name={p.name} index={i} />
                  <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{p.name}</span>
                    <span className="meta">
                      {p.role} · {p.since}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <ButtonLink href="/portal/team?invite=1" icon="plus" className="">
            Invite staff
          </ButtonLink>
        </article>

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
          {tab === "renewals" ? (
            renewals.length ? (
              <ul className="tri list" style={{ display: "grid" }}>
                {renewals.map((r) => {
                  const soon = r.expiresInDays! <= 30;
                  return (
                    <li key={r.id} className="cell">
                      <span className="wrap" style={{ justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                        <span style={{ fontWeight: 600, fontSize: 14.5 }}>{r.name}</span>
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 600,
                            color: soon ? "var(--a-text)" : "var(--t-text)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {r.expiresInDays} days
                        </span>
                      </span>
                      <span className="meta">
                        {soon ? "Reminder sent to you and the outlet manager" : "Upload the renewed copy when ready"}
                      </span>
                      <Progress
                        pct={bars ? Math.max(6, Math.round((r.expiresInDays! / 365) * 100)) : 0}
                        tone={soon ? "var(--warn)" : "var(--ok)"}
                      />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState kicker="No renewals" text="No documents at this outlet have an expiry date yet." />
            )
          ) : tickets.length ? (
            <ul className="tri list" style={{ display: "grid" }}>
              {tickets.map((t) => (
                <li key={t.id} className="cell">
                  <span className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                    <span style={{ fontWeight: 600, fontSize: 14.5 }}>{t.title}</span>
                    <Chip tone={TICKET_CHIP[t.status]}>{t.status}</Chip>
                  </span>
                  <span className="meta">{t.note}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              kicker="No tickets"
              text="No maintenance tickets for this outlet."
              action={
                <ButtonLink href="/portal/operations" variant="primary">
                  Open operations
                </ButtonLink>
              }
            />
          )}
        </article>
      </div>
      {upload ? <UploadDialog doc={upload} onClose={() => setUpload(null)} /> : null}
    </PortalPage>
  );
}
