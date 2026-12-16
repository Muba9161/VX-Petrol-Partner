import type { ReactNode } from "react";
import { EmptyState, ErrorState, FadeIn, PermissionState, Skeleton } from "@/components/ui";
import { useCan, type MobilePermission } from "@/features/auth/permissions";
import { useActiveOutlet } from "@/features/outlets/ActiveOutletProvider";
import type { Outlet } from "@/features/outlets/api";

interface OutletGateProps {
  permission: MobilePermission;
  /** An extra role rule on top of the permission, such as "this role works shifts". */
  allowed?: boolean;
  children: (outlet: Outlet) => ReactNode;
}

/**
 * Shared first steps of every outlet screen: role check, outlets loading, outlets failed and
 * "no outlet assigned". Renders the screen body only when there is an outlet to show.
 */
export function OutletGate({ permission, allowed = true, children }: OutletGateProps) {
  const permitted = useCan(permission) && allowed;
  const { outlet, loading, error, reload } = useActiveOutlet();

  if (!permitted) return <PermissionState askWho="your outlet manager" />;
  if (loading) return <Skeleton height={116} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!outlet) {
    return (
      <EmptyState
        title="No outlet assigned"
        message="Ask your outlet owner to assign you to an outlet."
      />
    );
  }
  // A new outlet's content eases in instead of popping.
  return <FadeIn key={outlet.id}>{children(outlet)}</FadeIn>;
}
