"use client";

import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/States";
import { useApp } from "@/state/AppStore";
import { PageHeader } from "./PageHeader";

/** Standard portal screen: header, loading/error/empty guards, then the content. */
export function PortalPage({
  kicker,
  title,
  summary,
  outlets = true,
  actions,
  onRetry,
  children,
}: {
  kicker: string;
  title: string;
  summary?: ReactNode;
  outlets?: boolean;
  actions?: ReactNode;
  onRetry?: () => void;
  children: ReactNode;
}) {
  const { state } = useApp();

  return (
    <>
      <PageHeader
        kicker={kicker}
        title={title}
        summary={summary}
        outlets={outlets && state.outlets.length > 0}
        actions={actions}
      />
      {state.portalStatus === "idle" || state.portalStatus === "loading" ? (
        <PageSkeleton />
      ) : state.portalStatus === "error" ? (
        <ErrorState text={state.portalError ?? undefined} onRetry={onRetry} />
      ) : outlets && state.portalStatus === "ready" && state.outlets.length === 0 ? (
        <EmptyState
          icon="outlets"
          kicker="No outlets yet"
          text="Add your first petrol station to start its compliance checklist, team setup, and Saarthi listing."
          action={
            <ButtonLink href="/portal/outlets" variant="primary" icon="plus">
              Add your first outlet
            </ButtonLink>
          }
        />
      ) : (
        children
      )}
    </>
  );
}
