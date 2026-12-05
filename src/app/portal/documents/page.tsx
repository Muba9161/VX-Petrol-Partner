import type { Metadata } from "next";
import Page from "@/features/portal/documents/DocumentsPage";

export const metadata: Metadata = { title: "Documents" };
export default function Route() { return <Page />; }
