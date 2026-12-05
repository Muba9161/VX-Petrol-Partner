import type { Metadata } from "next";
import Page from "@/features/portal/availability/AvailabilityPage";

export const metadata: Metadata = { title: "Availability" };
export default function Route() { return <Page />; }
