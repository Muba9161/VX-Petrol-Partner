"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { greeting, inr } from "@/lib/format";
import { PortalPage } from "../PortalPage";
import { ComingUpCard } from "./ComingUpCard";
import { FuelCard } from "./FuelCard";
import { ListingCard } from "./ListingCard";
import { OnShiftCard } from "./OnShiftCard";
import { useOverview, type OverviewData } from "./useOverview";
import { VerificationCard } from "./VerificationCard";

export default function OverviewPage() {
  const { state, outlet } = useActiveOutlet();
  const { data, reload, setFuels } = useOverview(outlet.id);
  const [hello, setHello] = useState("Welcome");

  useEffect(() => {
    const t = setTimeout(() => setHello(greeting(new Date().getHours())), 50);
    return () => clearTimeout(t);
  }, []);

  const firstName = state.authUser?.name.split(/\s+/)[0];
  const listing = data?.saarthi;
  const remaining = listing?.conditions.filter((c) => !c.ok).length ?? 0;
  const summary = !listing
    ? outlet.name
    : listing.eligible
      ? outlet.summaryLive
      : `${outlet.label} needs ${remaining} more ${remaining === 1 ? "condition" : "conditions"} before it can go live on Saarthi.`;

  return (
    <PortalPage kicker="Overview" title={firstName ? `${hello}, ${firstName}` : hello} summary={summary}>
      {data?.billing ? <BillingNotice billing={data.billing} /> : null}
      <div className="bento">
        <VerificationCard data={data} onUploaded={reload} />
        <ListingCard outlet={outlet} data={data} onChanged={reload} />
        <FuelCard outletId={outlet.id} data={data} onFuels={setFuels} />
        <OnShiftCard data={data} />
        <ComingUpCard data={data} />
      </div>
    </PortalPage>
  );
}

function BillingNotice({ billing }: { billing: NonNullable<OverviewData["billing"]> }) {
  const due = billing.invoices.filter((invoice) => invoice.status === "issued" || invoice.status === "draft");
  if (due.length === 0 && billing.subscription?.status === "active") return null;

  const duePaise = due.reduce((sum, invoice) => sum + invoice.totalPaise, 0);
  return (
    <div className="banner banner-a" role="status" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
      <span>
        {due.length > 0
          ? `Billing notice: ${inr(duePaise)} due across ${due.length} ${due.length === 1 ? "invoice" : "invoices"}.`
          : "Subscription inactive. Activate your plan to enable the Saarthi listing."}
      </span>
      <Link href="/portal/billing" className="btn btn-ghost btn-sm">
        Open billing
      </Link>
    </div>
  );
}
