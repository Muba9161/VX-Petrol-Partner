import type { Metadata } from "next";
import Page from "@/features/portal/billing/BillingPage";

export const metadata: Metadata = { title: "Billing" };
export default function Route() { return <Page />; }
