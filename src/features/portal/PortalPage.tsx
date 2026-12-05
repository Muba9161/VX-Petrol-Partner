"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PageSkeleton } from "@/components/ui/States";
import { useSimulatedLoad } from "@/hooks/useSimulatedLoad";
import { PageHeader } from "./PageHeader";

/** Standard portal screen: header, brief loading skeleton on the first visit, then the content. */
export function PortalPage({ kicker, title, summary, outlets, actions, children }: {
  kicker: string; title: string; summary?: ReactNode; outlets?: boolean; actions?: ReactNode; children: ReactNode;
}) {
  const loading = useSimulatedLoad(usePathname());
  return (
    <>
      <PageHeader kicker={kicker} title={title} summary={summary} outlets={outlets} actions={actions} />
      {loading ? <PageSkeleton /> : children}
    </>
  );
}
