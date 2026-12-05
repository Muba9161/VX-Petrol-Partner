import type { Metadata } from "next";
import Page from "@/features/portal/outlets/OutletsPage";

export const metadata: Metadata = { title: "Outlets" };
export default function Route() { return <Page />; }
