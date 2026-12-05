import type { Metadata } from "next";
import { OperationsPage } from "@/features/portal/operations/OperationsPage";

export const metadata: Metadata = { title: "Operations" };
export default function Page() { return <OperationsPage />; }
