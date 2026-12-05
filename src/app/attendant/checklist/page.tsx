import type { Metadata } from "next";
import { ChecklistScreen } from "@/features/attendant/ChecklistScreen";

export const metadata: Metadata = { title: "Checklist" };
export default function Page() { return <ChecklistScreen />; }
