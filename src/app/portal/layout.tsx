import type { ReactNode } from "react";
import type { Metadata } from "next";
import { PortalShell } from "@/features/portal/PortalShell";

export const metadata: Metadata = { title: { default: "Owner portal", template: "%s · Owner portal" } };

export default function PortalLayout({ children }: { children: ReactNode }) {
  return <PortalShell>{children}</PortalShell>;
}
