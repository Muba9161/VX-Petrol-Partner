import type { IconName } from "@/components/ui/icons";
import type { Role } from "@/types/domain";

export interface PortalNavItem {
  href: string;
  label: string;
  icon: IconName;
  allowedRoles: readonly Role[];
}

export const PORTAL_NAV: PortalNavItem[] = [
  {
    href: "/portal",
    label: "Overview",
    icon: "grid",
    allowedRoles: ["Owner", "General manager", "Outlet manager", "Supervisor", "HR", "Accountant"],
  },
  {
    href: "/portal/outlets",
    label: "Outlets",
    icon: "outlets",
    allowedRoles: ["Owner", "General manager", "Outlet manager", "Supervisor", "HR", "Accountant"],
  },
  {
    href: "/portal/documents",
    label: "Documents",
    icon: "doc",
    allowedRoles: ["Owner", "General manager", "Outlet manager"],
  },
  {
    href: "/portal/team",
    label: "Team",
    icon: "users",
    allowedRoles: ["Owner", "General manager", "Outlet manager", "HR"],
  },
  {
    href: "/portal/operations",
    label: "Operations",
    icon: "wrench",
    allowedRoles: ["Owner", "General manager", "Outlet manager", "Supervisor", "HR"],
  },
  {
    href: "/portal/availability",
    label: "Availability",
    icon: "pump",
    allowedRoles: ["Owner", "General manager", "Outlet manager", "Supervisor", "Fuel attendant"],
  },
  {
    href: "/portal/saarthi",
    label: "Saarthi listing",
    icon: "signal",
    allowedRoles: ["Owner", "General manager", "Outlet manager"],
  },
  {
    href: "/portal/billing",
    label: "Billing",
    icon: "card",
    allowedRoles: ["Owner", "General manager", "Accountant"],
  },
];
