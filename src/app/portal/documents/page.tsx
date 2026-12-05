import type { Metadata } from "next";
import { DocumentsPage } from "@/features/portal/documents/DocumentsPage";

export const metadata: Metadata = { title: "Documents" };
export default function Page() { return <DocumentsPage />; }
