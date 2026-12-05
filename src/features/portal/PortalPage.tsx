"use client";

import type { ReactNode } from "react";
import { PageSkeleton } from "@/components/ui/States";
import { useSimulatedLoad } from "@/hooks/useSimulatedLoad";
import { PageHeader } from "./PageHeader";

/** Standard portal screen: header, brief loading skeleton, then the content. */
export function PortalPage({ kicker, title, summary, outlets, actions, children }: {
  kicker: string; title: string; summary?: ReactNode; outlets?: boolean; actions?: ReactNode; children: ReactNode;
}) {
  const loading = useSimulatedLoad();
  return (
    <>
      <PageHeader kicker={kicker} title={title} summary={summary} outlets={outlets} actions={actions} />
      {loading ? <PageSkeleton /> : children}
    </>
  );
}
