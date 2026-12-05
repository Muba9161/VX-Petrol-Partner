import type { Metadata } from "next";
import { SaarthiPage } from "@/features/portal/saarthi/SaarthiPage";

export const metadata: Metadata = { title: "Saarthi listing" };
export default function Page() { return <SaarthiPage />; }
