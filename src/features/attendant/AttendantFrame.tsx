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
import { useApp } from "@/state/AppStore";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/attendant", label: "Availability", icon: "pump" },
  { href: "/attendant/checklist", label: "Checklist", icon: "checklist" },
  { href: "/attendant/attendance", label: "Attendance", icon: "clock" },
];

/** Attendant: Vikram J., City Outlet. 390 px phone layout, framed on larger screens. */
export function AttendantFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { state } = useApp();
  const on = state.clockedInAt !== null;
  return (
    <div className="pp phone-wrap">
      <div className="phone pp" style={{ background: "var(--bg)" }}>
        <Orbs variant="phone" />
        <div className="phone-scroll layer">
          <header className="glass rise" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 10px 10px 12px", borderRadius: 22 }}>
            <Avatar name="Vikram J." index={1} size={42} />
            <span className="stack" style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <span style={{ fontWeight: 600, fontSize: 15 }}>Vikram J.</span>
              <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--subtle)" }}>
                <span className={on ? "dot pulse" : "dot"} style={{ width: 7, height: 7, background: on ? "var(--ok)" : "var(--unk)" }} />{on ? "On shift" : "Off shift"} · City Outlet
              </span>
            </span>
            <ThemeToggle variant="mini" />
          </header>
          {children}
          <Link href="/portal" className="textbtn" style={{ alignSelf: "center", display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name="back" size={16} />Owner portal</Link>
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
