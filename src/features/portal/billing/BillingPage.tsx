"use client";

import { useCallback, useEffect, useState } from "react";
import { PlanCalculator } from "@/components/domain/PlanCalculator";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, PermissionState, Skeleton } from "@/components/ui/States";
import {
  checkoutBillingApi,
  getBillingSummaryApi,
  invoiceReceiptUrl,
  payInvoiceApi,
  type BillingSummaryDto,
  type SafeInvoiceDto,
} from "@/lib/api/billing.api";
import { ApiClientError } from "@/lib/api/client";
import { FOUNDING_DISCOUNT_PAISE, GST_RATE, PRICE_PER_OUTLET_PAISE, inr } from "@/lib/format";
import { useApp } from "@/state/AppStore";
import type { Role } from "@/types/domain";
import { PortalPage } from "../PortalPage";

const BILLING_VIEW_ROLES = new Set<Role>(["Owner", "General manager", "Accountant"]);

function formatDateIn(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function subChipTone(status: string | undefined): "t" | "a" | "r" | "s" {
  if (status === "active" || status === "trialing") return "t";
  if (status === "past_due") return "r";
  if (status === "incomplete") return "a";
  return "s";
}

function subStatusLabel(status: string | undefined): string {
  if (!status) return "Not activated";
  if (status === "active") return "Active";
  if (status === "trialing") return "Trialing";
  if (status === "past_due") return "Past due";
  if (status === "incomplete") return "Pending payment";
  if (status === "canceled") return "Canceled";
  return "Expired";
}

export default function BillingPage({ canView = true }: { canView?: boolean }) {
  const { state, toast } = useApp();
  const [summary, setSummary] = useState<BillingSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [paying, setPaying] = useState<SafeInvoiceDto | null>(null);
  const [busyPay, setBusyPay] = useState(false);
  const [busyCheckout, setBusyCheckout] = useState(false);

  const isPlatformBillingAdmin = state.authUser?.systemRole === "VORLDX_ADMIN";
  const hasBillingRole =
    state.memberships.length === 0
      ? canView
      : isPlatformBillingAdmin || state.memberships.some((m) => BILLING_VIEW_ROLES.has(m.role));

  const loadSummary = useCallback(async () => {
    const res = await getBillingSummaryApi();
    setSummary(res);
  }, []);

  useEffect(() => {
    if (!canView || !hasBillingRole) return;
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      setForbidden(false);
      loadSummary()
        .catch((err) => {
          if (!active) return;
          if (err instanceof ApiClientError && err.status === 403) {
            setForbidden(true);
          } else {
            setError(err instanceof ApiClientError ? err.message : "Could not load billing summary.");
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
  }, [canView, hasBillingRole, loadSummary]);

  const refresh = () => {
    setLoading(true);
    setError(null);
    loadSummary()
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 403) {
          setForbidden(true);
        } else {
          setError(err instanceof ApiClientError ? err.message : "Could not load billing summary.");
        }
      })
      .finally(() => setLoading(false));
  };

  if (!canView || !hasBillingRole || forbidden) {
    return (
      <PortalPage
        kicker="Billing"
        title="Plan and invoices"
        outlets={false}
        summary="One simple price per outlet. GST is shown before you pay."
      >
        <section className="glass tile">
          <PermissionState who="your outlet owner" />
        </section>
      </PortalPage>
    );
  }

  const startCheckout = async (selection: { outlets: number; founding: boolean }) => {
    if (!summary?.canManageBilling || busyCheckout) return;
    setBusyCheckout(true);
    try {
      const res = await checkoutBillingApi({
        outletCount: selection.outlets,
        claimFoundingOffer: selection.founding,
      });
      await loadSummary();
      if (res.mode === "settled") {
        toast("Plan activated", `Invoice ${res.invoice.invoiceNumber} settled.`);
      } else {
        toast("Invoice issued", `Complete payment for ${res.invoice.invoiceNumber}.`);
      }
    } catch (err) {
      toast(
        "Checkout failed",
        err instanceof ApiClientError ? err.message : "Could not start subscription checkout.",
        "bad",
      );
    } finally {
      setBusyCheckout(false);
    }
  };

  const confirmPay = async () => {
    if (!paying || busyPay) return;
    setBusyPay(true);
    try {
      const res = await payInvoiceApi(paying.id);
      await loadSummary();
      toast("Payment received", `${res.invoice.invoiceNumber} is paid.`);
      setPaying(null);
    } catch (err) {
      toast(
        "Payment failed",
        err instanceof ApiClientError ? err.message : "Could not process invoice payment.",
        "bad",
      );
    } finally {
      setBusyPay(false);
    }
  };

  const dueInvoices = (summary?.invoices ?? []).filter(
    (i) => i.status === "issued" || i.status === "draft",
  );
  const dueTotalPaise = dueInvoices.reduce((acc, inv) => acc + inv.totalPaise, 0);
  const sub = summary?.subscription ?? null;

  return (
    <PortalPage
      kicker="Billing"
      title="Plan and invoices"
      outlets={false}
      summary="One simple price per outlet. GST is shown before you pay."
      onRetry={refresh}
    >
      {loading ? (
        <Skeleton rows={4} height={96} />
      ) : error || !summary ? (
        <ErrorState text={error ?? "Billing data unavailable."} onRetry={refresh} />
      ) : (
        <div className="bento">
          <article className="glass tile span-3">
            <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <span className="kicker">Current plan</span>
              <Chip tone={subChipTone(sub?.status)} dot={sub?.status === "active"}>
                {subStatusLabel(sub?.status)}
              </Chip>
            </div>
            <div className="stack g6">
              <h2 className="h2">
                {sub ? sub.outletQuantity : Math.max(1, summary.outletCount)}{" "}
                {(sub ? sub.outletQuantity : Math.max(1, summary.outletCount)) === 1
                  ? "outlet"
                  : "outlets"}{" "}
                · {inr(149900)} per outlet / month
              </h2>
              <p className="lead lead-sm">
                Plus {GST_RATE * 100}% GST (
                {summary.currentEstimate.isIntraState
                  ? "CGST 9% + SGST 9% intra-state"
                  : "IGST 18% inter-state"}
                ).{" "}
                {summary.foundingOfferEligible
                  ? `Founding 100 (${summary.foundingPlacesRemaining} of ${summary.foundingMaxPlaces} places remaining): ${summary.foundingCyclesRemaining} of 12 discounted months remaining.`
                  : "Standard monthly rate."}
              </p>
              {summary.foundingOfferEligible && summary.autoCouponCode ? (
                <div>
                  <Chip tone="t" dot>
                    Coupon {summary.autoCouponCode} applied · −
                    {inr(PRICE_PER_OUTLET_PAISE - FOUNDING_DISCOUNT_PAISE)}
                  </Chip>
                </div>
              ) : null}
              {sub ? (
                <span className="meta">
                  Current period: {formatDateIn(sub.currentPeriodStart)} –{" "}
                  {formatDateIn(sub.currentPeriodEnd)}
                </span>
              ) : null}
            </div>
            <div className={dueInvoices.length > 0 ? "banner banner-a" : sub?.status === "active" ? "banner banner-t" : "banner banner-s"}>
              {dueInvoices.length > 0 ? (
                <>
                  Amount due: <b>{inr(dueTotalPaise)}</b> including GST across {dueInvoices.length}{" "}
                  {dueInvoices.length === 1 ? "invoice" : "invoices"}.
                </>
              ) : sub?.status === "active" ? (
                "You are all paid up. Saarthi Gate 2 entitlement is active."
              ) : (
                "Activate your plan on the right to satisfy Saarthi billing eligibility."
              )}
            </div>
          </article>

          <article className="span-3">
            <PlanCalculator
              key={`${summary.outletCount}-${summary.foundingOfferEligible ? "founding" : "standard"}`}
              initialOutlets={Math.max(1, summary.outletCount)}
              minOutlets={summary.outletCount}
              initialFounding={summary.foundingOfferEligible}
              lockedFounding
              autoCouponCode={summary.autoCouponCode}
              cta={(selection) =>
                summary.canManageBilling ? (
                  <Button
                    variant="primary"
                    busy={busyCheckout}
                    onClick={() => startCheckout(selection)}
                  >
                    {sub?.status === "active" ? "Generate renewal / update plan" : "Activate subscription"}
                  </Button>
                ) : (
                  <p className="meta" style={{ margin: 0 }}>
                    Only your organization Owner can modify or pay subscriptions.
                  </p>
                )
              }
            />
          </article>

          <article className="glass tile span-6">
            <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div className="stack g6">
                <span className="kicker">Invoices</span>
                <h2 className="h2">Billing history</h2>
              </div>
              <span className="meta">
                Provider: {summary.gatewayProvider === "cashfree" ? "Cashfree PG" : "Local sandbox"}
              </span>
            </div>

            {summary.invoices.length === 0 ? (
              <EmptyState
                icon="card"
                kicker="No invoices yet"
                text="Activate a subscription plan to generate your first sequential GST tax invoice."
              />
            ) : (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Period</th>
                      <th>Issued</th>
                      <th>Amount incl. GST</th>
                      <th>Status</th>
                      <th>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.invoices.map((i) => {
                      const gstMeta =
                        i.igstPaise > 0
                          ? `${inr(i.taxablePaise)} + IGST ${inr(i.igstPaise)}`
                          : `${inr(i.taxablePaise)} + CGST ${inr(i.cgstPaise)} + SGST ${inr(i.sgstPaise)}`;
                      return (
                        <tr key={i.id}>
                          <td>
                            <b>{i.invoiceNumber}</b>
                            <div className="meta">
                              {i.outletCount} {i.outletCount === 1 ? "outlet" : "outlets"}
                            </div>
                            {i.couponCode && i.discountPaise > 0 ? (
                              <div style={{ marginTop: 4 }}>
                                <Chip tone="t">
                                  Coupon {i.couponCode} · −{inr(i.discountPaise)}
                                </Chip>
                              </div>
                            ) : null}
                          </td>
                          <td>
                            {formatDateIn(i.billingPeriodStart)} – {formatDateIn(i.billingPeriodEnd)}
                          </td>
                          <td>{formatDateIn(i.createdAt)}</td>
                          <td>
                            {inr(i.totalPaise)}
                            <div className="meta">{gstMeta}</div>
                          </td>
                          <td>
                            <Chip tone={i.status === "paid" ? "t" : i.status === "void" ? "s" : "a"}>
                              {i.status.charAt(0).toUpperCase() + i.status.slice(1)}
                            </Chip>
                          </td>
                          <td>
                            <div className="wrap g8" style={{ justifyContent: "flex-end" }}>
                              {summary.canManageBilling &&
                              (i.status === "issued" || i.status === "draft") ? (
                                <Button small variant="primary" onClick={() => setPaying(i)}>
                                  Pay now
                                </Button>
                              ) : null}
                              <a
                                href={invoiceReceiptUrl(i.id)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-ghost btn-sm"
                                aria-label={`View GST invoice ${i.invoiceNumber}`}
                              >
                                GST invoice
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </div>
      )}

      {paying ? (
        <Modal title={`Pay ${paying.invoiceNumber}`} onClose={() => !busyPay && setPaying(null)}>
          <div className="stack g10" style={{ fontSize: 14.5 }}>
            <div className="wrap" style={{ justifyContent: "space-between" }}>
              <span>Subtotal ({paying.outletCount} {paying.outletCount === 1 ? "outlet" : "outlets"})</span>
              <span>{inr(paying.subtotalPaise)}</span>
            </div>
            {paying.discountPaise > 0 ? (
              <>
                {paying.couponCode ? (
                  <div>
                    <Chip tone="t" dot>
                      Coupon {paying.couponCode} applied · −{inr(paying.discountPaise)}
                    </Chip>
                  </div>
                ) : null}
                <div className="wrap" style={{ justifyContent: "space-between", color: "var(--t-text)" }}>
                  <span>
                    {paying.couponCode
                      ? `Coupon ${paying.couponCode} discount`
                      : "Founding 100 discount"}
                  </span>
                  <span>−{inr(paying.discountPaise)}</span>
                </div>
              </>
            ) : null}
            <div className="wrap" style={{ justifyContent: "space-between" }}>
              <span>Taxable value</span>
              <span>{inr(paying.taxablePaise)}</span>
            </div>
            {paying.igstPaise > 0 ? (
              <div className="wrap" style={{ justifyContent: "space-between" }}>
                <span>IGST (18%)</span>
                <span>{inr(paying.igstPaise)}</span>
              </div>
            ) : (
              <>
                <div className="wrap" style={{ justifyContent: "space-between" }}>
                  <span>CGST (9%)</span>
                  <span>{inr(paying.cgstPaise)}</span>
                </div>
                <div className="wrap" style={{ justifyContent: "space-between" }}>
                  <span>SGST (9%)</span>
                  <span>{inr(paying.sgstPaise)}</span>
                </div>
              </>
            )}
            <div
              className="wrap"
              style={{
                justifyContent: "space-between",
                paddingTop: 12,
                borderTop: "1px solid var(--line)",
                fontWeight: 600,
              }}
            >
              <span>Total to pay</span>
              <span style={{ font: "600 22px/1 var(--font-display)" }}>{inr(paying.totalPaise)}</span>
            </div>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {summary?.gatewayProvider === "cashfree"
              ? "Processed securely via Cashfree Payments."
              : "Local mock gateway mode active (CASHFREE_CLIENT_ID unset)."}
          </p>
          <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
            <Button onClick={() => setPaying(null)} disabled={busyPay}>
              Cancel
            </Button>
            <Button variant="primary" busy={busyPay} onClick={confirmPay}>
              {busyPay ? "Processing…" : "Confirm payment"}
            </Button>
          </div>
        </Modal>
      ) : null}
    </PortalPage>
  );
}
