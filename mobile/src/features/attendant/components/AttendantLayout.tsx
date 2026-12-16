import type { ReactNode } from "react";
import { Screen } from "@/components/ui";
import { AttendantHeader } from "./AttendantHeader";
import { ScreenHeader } from "./ScreenHeader";

interface AttendantLayoutProps {
  title: string;
  lead: string;
  /** Start the help line with the outlet name, as availability and checklist do on the web. */
  leadWithOutlet?: boolean;
  kicker?: string;
  children: ReactNode;
}

/**
 * Shared frame of the signed-in screens: header card, title and content. Signing out lives in the
 * account sheet that opens from the header, not on every screen.
 */
export function AttendantLayout({ title, lead, leadWithOutlet = true, kicker, children }: AttendantLayoutProps) {
  return (
    <Screen withTabBar>
      <AttendantHeader />
      <ScreenHeader title={title} lead={lead} leadWithOutlet={leadWithOutlet} kicker={kicker} />
      {children}
    </Screen>
  );
}
