"use client";

import { useState } from "react";
import { PlanCalculator } from "@/components/domain/PlanCalculator";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Modal } from "@/components/ui/Modal";
import { PermissionState } from "@/components/ui/States";
import { GST_RATE, inr } from "@/lib/format";
import { useApp } from "@/state/AppStore";
import type { Invoice, Role } from "@/types/domain";
import { PortalPage } from "../PortalPage";

const BILLING_VIEW_ROLES = new Set<Role>(["Owner", "General manager", "Accountant"]);

const withGst = (base: number) => Math.round(base * (1 + GST_RATE));

function downloadInvoice(i: Invoice) {
  const gst = withGst(i.basePaise) - i.basePaise;
  const text = [`Petrol Partner by VorldX`, `Invoice ${i.number}`, `Period: ${i.period}`, `Issued: ${i.issued}`, ``, `Subtotal: ${inr(i.basePaise)}`, `GST (${GST_RATE * 100}%): ${inr(gst)}`, `Total: ${inr(i.basePaise + gst)}`, `Status: ${i.status}`].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url; a.download = `${i.number}.txt`; a.click();
  URL.revokeObjectURL(url);
}

export default function BillingPage({ canView = true }: { canView?: boolean }) {
  const { state, dispatch, toast } = useApp();
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [busy, setBusy] = useState(false);

  const isPlatformBillingAdmin = state.authUser?.systemRole === "VORLDX_ADMIN";
  const hasBillingRole =
    state.memberships.length === 0
      ? canView
      : isPlatformBillingAdmin || state.memberships.some((m) => BILLING_VIEW_ROLES.has(m.role));

  if (!canView || !hasBillingRole) {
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

  const due = state.invoices.filter((i) => i.status === "Due");
  const dueTotal = due.reduce((s, i) => s + withGst(i.basePaise), 0);

  const pay = () => {
    if (!paying) return;
    setBusy(true);
    setTimeout(() => { dispatch({ type: "payInvoice", id: paying.id }); toast("Payment received", `${paying.number} is paid.`); setBusy(false); setPaying(null); }, 900);
  };

  return (
    <PortalPage kicker="Billing" title="Plan and invoices" outlets={false} summary="One simple price per outlet. GST is shown before you pay.">
      <div className="bento">
        <article className="glass tile span-3">
          <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center" }}><span className="kicker">Current plan</span><Chip tone="t" dot>Active</Chip></div>
          <div className="stack g6"><h2 className="h2">{state.outlets.length} {state.outlets.length === 1 ? "outlet" : "outlets"} · {inr(149900)} per outlet / month</h2><p className="lead lead-sm">Plus GST. Founding 100: 50% off your first outlet for 12 consecutive months.</p></div>
          <div className="banner banner-a">{due.length ? <>Amount due: <b>{inr(dueTotal)}</b> including GST.</> : "You are all paid up."}</div>
        </article>
        <article className="span-3"><PlanCalculator initialOutlets={state.outlets.length} /></article>
        <article className="glass tile span-6">
          <div className="stack g6"><span className="kicker">Invoices</span><h2 className="h2">Billing history</h2></div>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Invoice</th><th>Period</th><th>Issued</th><th>Amount incl. GST</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{state.invoices.map((i) => (
              <tr key={i.id}>
                <td><b>{i.number}</b></td><td>{i.period}</td><td>{i.issued}</td>
                <td>{inr(withGst(i.basePaise))}<div className="meta">{inr(i.basePaise)} + GST</div></td>
                <td><Chip tone={i.status === "Paid" ? "t" : "a"}>{i.status}</Chip></td>
                <td><div className="wrap g8" style={{ justifyContent: "flex-end" }}>
                  {i.status === "Due" ? <Button small variant="primary" onClick={() => setPaying(i)}>Pay now</Button> : null}
                  <Button small icon="download" aria-label={`Download invoice ${i.number}`} onClick={() => { downloadInvoice(i); toast("Invoice downloaded", i.number); }}>Download</Button>
                </div></td>
              </tr>))}</tbody>
          </table></div>
        </article>
      </div>
      {paying ? (
        <Modal title={`Pay ${paying.number}`} onClose={() => !busy && setPaying(null)}>
          <div className="stack g10" style={{ fontSize: 14.5 }}>
            <div className="wrap" style={{ justifyContent: "space-between" }}><span>Subtotal</span><span>{inr(paying.basePaise)}</span></div>
            <div className="wrap" style={{ justifyContent: "space-between" }}><span>GST ({GST_RATE * 100}%)</span><span>{inr(withGst(paying.basePaise) - paying.basePaise)}</span></div>
            <div className="wrap" style={{ justifyContent: "space-between", paddingTop: 12, borderTop: "1px solid var(--line)", fontWeight: 600 }}><span>Total to pay</span><span style={{ font: "600 22px/1 var(--font-display)" }}>{inr(withGst(paying.basePaise))}</span></div>
          </div>
          <p className="meta" style={{ margin: 0 }}>Prototype only: no real payment is taken.</p>
          <div className="wrap g10" style={{ justifyContent: "flex-end" }}><Button onClick={() => setPaying(null)} disabled={busy}>Cancel</Button><Button variant="primary" busy={busy} onClick={pay}>{busy ? "Processing…" : "Confirm payment"}</Button></div>
        </Modal>
      ) : null}
    </PortalPage>
  );
}
