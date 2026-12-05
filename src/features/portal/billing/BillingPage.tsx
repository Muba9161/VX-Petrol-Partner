"use client";

import { useState } from "react";
import { PlanCalculator } from "@/components/domain/PlanCalculator";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Modal } from "@/components/ui/Modal";
import { useSafeTimeout } from "@/hooks/useSafeTimeout";
import { inr } from "@/lib/format";
import { GST_RATE, PRICE_PER_OUTLET_PAISE, gstPaise, withGstPaise } from "@/lib/pricing";
import { useApp } from "@/state/AppStore";
import type { Invoice } from "@/types/domain";
import { PortalPage } from "../PortalPage";

const GST_LABEL = `GST (${GST_RATE * 100}%)`;
const PAY_MS = 900;

function downloadInvoice(i: Invoice) {
  const text = [
    "Petrol Partner by VorldX", `Invoice ${i.number}`, `Period: ${i.period}`, `Issued: ${i.issued}`, "",
    `Subtotal: ${inr(i.basePaise)}`, `${GST_LABEL}: ${inr(gstPaise(i.basePaise))}`, `Total: ${inr(withGstPaise(i.basePaise))}`, `Status: ${i.status}`,
  ].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${i.number}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

function PayDialog({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const { dispatch, toast } = useApp();
  const [busy, setBusy] = useState(false);
  const schedule = useSafeTimeout();
  const pay = (close: () => void) => {
    setBusy(true);
    schedule(() => {
      dispatch({ type: "payInvoice", id: invoice.id });
      toast("Payment received", `${invoice.number} is paid.`);
      close();
    }, PAY_MS);
  };
  return (
    <Modal title={`Pay ${invoice.number}`} onClose={onClose} dismissible={!busy}>
      {({ close }) => (
        <>
          <div className="flex flex-col gap-2.5 text-row">
            <div className="flex flex-wrap justify-between"><span>Subtotal</span><span>{inr(invoice.basePaise)}</span></div>
            <div className="flex flex-wrap justify-between"><span>{GST_LABEL}</span><span>{inr(gstPaise(invoice.basePaise))}</span></div>
            <div className="flex flex-wrap justify-between border-t border-line pt-3 font-semibold"><span>Total to pay</span><span className="font-display text-fig leading-none">{inr(withGstPaise(invoice.basePaise))}</span></div>
          </div>
          <p className="meta">Prototype only: no real payment is taken.</p>
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button onClick={close} disabled={busy}>Cancel</Button>
            <Button variant="primary" busy={busy} onClick={() => pay(close)}>{busy ? "Processing…" : "Confirm payment"}</Button>
          </div>
        </>
      )}
    </Modal>
  );
}

export function BillingPage() {
  const { state, toast } = useApp();
  const [paying, setPaying] = useState<Invoice | null>(null);
  const due = state.invoices.filter((i) => i.status === "Due");
  const dueTotal = due.reduce((s, i) => s + withGstPaise(i.basePaise), 0);
  const outlets = state.outlets.length;

  return (
    <PortalPage kicker="Billing" title="Plan and invoices" outlets={false} summary="One simple price per outlet. GST is shown before you pay.">
      <div className="bento">
        <article className="glass tile span-3">
          <div className="flex flex-wrap items-center justify-between"><span className="kicker">Current plan</span><Chip tone="t" dot>Active</Chip></div>
          <div className="flex flex-col gap-1.5">
            <h2 className="h2">{outlets} {outlets === 1 ? "outlet" : "outlets"} · {inr(PRICE_PER_OUTLET_PAISE)} per outlet / month</h2>
            <p className="lead lead-sm">Plus GST. Founding 100: 50% off your first outlet for 12 consecutive months.</p>
          </div>
          {due.length ? (
            <div className="banner banner-a"><span>Amount due: <b>{inr(dueTotal)}</b> including GST.</span></div>
          ) : (
            <div className="banner banner-t">You are all paid up.</div>
          )}
        </article>
        <article className="span-3"><PlanCalculator initialOutlets={outlets} /></article>
        <article className="glass tile span-6">
          <div className="flex flex-col gap-1.5"><span className="kicker">Invoices</span><h2 className="h2">Billing history</h2></div>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Invoice</th><th>Period</th><th>Issued</th><th>Amount incl. GST</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {state.invoices.map((i) => (
                  <tr key={i.id}>
                    <td><b>{i.number}</b></td><td>{i.period}</td><td>{i.issued}</td>
                    <td>{inr(withGstPaise(i.basePaise))}<div className="meta">{inr(i.basePaise)} + GST</div></td>
                    <td><Chip tone={i.status === "Paid" ? "t" : "a"}>{i.status}</Chip></td>
                    <td>
                      <div className="flex flex-wrap justify-end gap-2">
                        {i.status === "Due" ? <Button small variant="primary" onClick={() => setPaying(i)}>Pay now</Button> : null}
                        <Button small icon="download" aria-label={`Download invoice ${i.number}`} onClick={() => { downloadInvoice(i); toast("Invoice downloaded", i.number); }}>Download</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </div>
      {paying ? <PayDialog invoice={paying} onClose={() => setPaying(null)} /> : null}
    </PortalPage>
  );
}
