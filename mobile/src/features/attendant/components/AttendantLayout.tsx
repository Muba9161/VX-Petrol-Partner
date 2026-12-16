import type { ReactNode } from "react";
import { Screen } from "@/components/ui";
import { AttendantHeader } from "./AttendantHeader";
import { ScreenHeader, type BackLink } from "./ScreenHeader";

interface AttendantLayoutProps {
  title: string;
  lead: string;
  /** Start the help line with the outlet name, as availability and checklist do on the web. */
  leadWithOutlet?: boolean;
  kicker?: string;
  back?: BackLink;
  outletSwitcher?: boolean;
  children: ReactNode;
}

/**
 * Shared frame of the signed-in screens: header card, title and content. Signing out lives in the
 * account sheet that opens from the header, not on every screen.
 */
export function AttendantLayout({ children, ...header }: AttendantLayoutProps) {
  return (
    <Screen withTabBar>
      <AttendantHeader />
      <ScreenHeader {...header} />
      {children}
    </Screen>
  );
}
