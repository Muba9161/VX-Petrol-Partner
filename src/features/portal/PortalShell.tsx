"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Brand } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import { Orbs } from "@/components/ui/Orbs";
import { OWNER } from "@/data/session";
import { useAppState } from "@/state/AppStore";
import { PORTAL_NAV } from "./nav";

export function PortalShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { outlets } = useAppState();
  return (
    <div className="pp portal">
      <Orbs />
      <div className="layer portal-shell">
        <aside className="glass side">
          <Brand sub="Owner portal" href="/" />
          <nav aria-label="Owner portal" className="side-nav">
            {PORTAL_NAV.map((n) => (
              <Link key={n.href} href={n.href} className="navitem" aria-current={path === n.href ? "page" : undefined}>
                <Icon name={n.icon} size={19} />
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="side-links">
            <Link className="sidelink" href="/attendant"><Icon name="phone" size={18} />Attendant app</Link>
            <Link className="sidelink" href="/"><Icon name="back" size={18} />Back to website</Link>
          </div>
          <div className="row flex-nowrap gap-3 p-2.5">
            <Avatar name={OWNER.name} index={0} />
            <span className="flex min-w-0 flex-col gap-[3px]">
              <span className="text-ui font-semibold">{OWNER.name}</span>
              <span className="meta">Owner · {outlets.length} {outlets.length === 1 ? "outlet" : "outlets"}</span>
            </span>
          </div>
        </aside>
        <main className="portal-main">{children}</main>
      </div>
    </div>
  );
}
