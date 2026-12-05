"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Brand } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import { Orbs } from "@/components/ui/Orbs";
import { useApp } from "@/state/AppStore";
import { PORTAL_NAV } from "./nav";
import { Avatar } from "@/components/ui/Avatar";

export function PortalShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { state } = useApp();
  return (
    <div className="pp portal">
      <Orbs />
      <div className="layer portal-shell">
        <aside className="glass side">
          <Brand sub="Owner portal" href="/" />
          <nav aria-label="Owner portal" className="stack" style={{ gap: 2 }}>
            {PORTAL_NAV.map((n) => (
              <Link key={n.href} href={n.href} className="navitem" aria-current={path === n.href ? "page" : undefined}>
                <Icon name={n.icon} size={19} />
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="stack" style={{ marginTop: "auto", gap: 2, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
            <Link className="sidelink" href="/attendant"><Icon name="phone" size={18} />Attendant app</Link>
            <Link className="sidelink" href="/"><Icon name="back" size={18} />Back to website</Link>
          </div>
          <div className="row" style={{ flexWrap: "nowrap", padding: 10, gap: 12 }}>
            <Avatar name="Arjun R." index={0} />
            <span className="stack" style={{ gap: 3, minWidth: 0 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}>Arjun R.</span>
              <span className="meta">Owner · {state.outlets.length} {state.outlets.length === 1 ? "outlet" : "outlets"}</span>
            </span>
          </div>
        </aside>
        <main className="portal-main">{children}</main>
      </div>
    </div>
  );
}
