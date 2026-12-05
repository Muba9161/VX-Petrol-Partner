"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icons";
import { Orbs } from "@/components/ui/Orbs";
import { Splash } from "@/components/ui/Splash";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { ATTENDANT } from "@/data/session";
import { useAppState } from "@/state/AppStore";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/attendant", label: "Availability", icon: "pump" },
  { href: "/attendant/checklist", label: "Checklist", icon: "checklist" },
  { href: "/attendant/attendance", label: "Attendance", icon: "clock" },
];

/** Attendant app: 390 px phone layout, framed on larger screens. */
export function AttendantFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { clockedInAt, outlets } = useAppState();
  const on = clockedInAt !== null;
  const outletLabel = outlets.find((o) => o.id === ATTENDANT.outletId)?.label ?? "";
  return (
    <div className="pp phone-wrap">
      <div className="phone pp">
        <Orbs variant="phone" />
        <div className="phone-scroll layer">
          <header className="glass rise flex items-center gap-2.5 rounded-inner py-2.5 pr-2.5 pl-3">
            <Avatar name={ATTENDANT.name} index={1} large />
            <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
              <span className="text-body font-semibold">{ATTENDANT.name}</span>
              <span className="flex items-center gap-1.5 text-meta text-subtle">
                <span className={`dot size-[7px] ${on ? "pulse bg-ok" : "bg-unk"}`} />{on ? "On shift" : "Off shift"} · {outletLabel}
              </span>
            </span>
            <ThemeToggle variant="mini" />
          </header>
          {children}
          <Link href="/portal" className="textbtn self-center"><Icon name="back" size={16} />Owner portal</Link>
        </div>
        <nav className="glass tabbar" aria-label="Attendant">
          {TABS.map((t) => (
            <Link key={t.href} href={t.href} className="tab" aria-current={path === t.href ? "page" : undefined}>
              <Icon name={t.icon} size={20} />{t.label}
            </Link>
          ))}
        </nav>
        <Splash storageKey="pp-splash-seen-attendant" tagline="For fuel station teams across India" />
      </div>
    </div>
  );
}
