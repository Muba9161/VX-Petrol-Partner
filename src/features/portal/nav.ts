import type { IconName } from "@/components/ui/icons";

export const PORTAL_NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/portal", label: "Overview", icon: "grid" },
  { href: "/portal/outlets", label: "Outlets", icon: "outlets" },
  { href: "/portal/documents", label: "Documents", icon: "doc" },
  { href: "/portal/team", label: "Team", icon: "users" },
  { href: "/portal/operations", label: "Operations", icon: "wrench" },
  { href: "/portal/availability", label: "Availability", icon: "pump" },
  { href: "/portal/saarthi", label: "Saarthi listing", icon: "signal" },
  { href: "/portal/billing", label: "Billing", icon: "card" },
];
