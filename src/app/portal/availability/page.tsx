import type { Metadata } from "next";
import { AvailabilityPage } from "@/features/portal/availability/AvailabilityPage";

export const metadata: Metadata = { title: "Availability" };
export default function Page() { return <AvailabilityPage />; }
