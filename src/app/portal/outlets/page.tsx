import type { Metadata } from "next";
import { OutletsPage } from "@/features/portal/outlets/OutletsPage";

export const metadata: Metadata = { title: "Outlets" };
export default function Page() { return <OutletsPage />; }
