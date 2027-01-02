import type { Metadata } from "next";
import Page from "@/features/portal/billing/BillingPage";
import { getServerAuthContext } from "@/server/auth/guards";
import { hasOrgPermission } from "@/server/auth/permissions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Billing" };

export default async function Route() {
  const ctx = await getServerAuthContext();
  const canView = ctx
    ? ctx.user.systemRole === "VORLDX_ADMIN" || hasOrgPermission(ctx, "billing:read")
    : false;

  return <Page canView={canView} />;
}
