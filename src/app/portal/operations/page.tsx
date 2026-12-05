import type { Metadata } from "next";
import Page from "@/features/portal/operations/OperationsPage";

export const metadata: Metadata = { title: "Operations" };
export default function Route() { return <Page />; }
