import type { Metadata } from "next";
import { AvailabilityScreen } from "@/features/attendant/AvailabilityScreen";

export const metadata: Metadata = { title: "Availability" };
export default function Page() { return <AvailabilityScreen />; }
