"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Brand } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import { Orbs } from "@/components/ui/Orbs";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { logoutApi } from "@/lib/api/auth.api";
import { useApp } from "@/state/AppStore";
import type { AuthUser } from "@/types/domain";

export function AdminShell({
  user,
  children,
}: {
  user: AuthUser;
  children: ReactNode;
}) {
  const router = useRouter();
  const { dispatch, toast } = useApp();

  const handleLogout = async () => {
    try {
      await logoutApi();
    } catch {
      // Clear local state regardless
    }
    dispatch({ type: "clearAuth" });
    toast("Signed out");
    router.push("/");
    router.refresh();
  };

  return (
    <div className="pp portal">
      <Orbs />
      <div className="layer portal-shell">
        <aside className="glass side">
          <Brand sub="VorldX admin" href="/admin" />
          <nav aria-label="VorldX admin" className="stack" style={{ gap: 2 }}>
            <Link href="/admin" className="navitem" aria-current="page">
              <Icon name="shield" size={19} />
              Directory
            </Link>
          </nav>
          <div
            className="stack"
            style={{ marginTop: "auto", gap: 2, paddingTop: 14, borderTop: "1px solid var(--line)" }}
          >
            <Link className="sidelink" href="/portal">
              <Icon name="outlets" size={18} />
              Owner portal
            </Link>
            <Link className="sidelink" href="/">
              <Icon name="back" size={18} />
              Back to website
            </Link>
            <button
              type="button"
              className="sidelink"
              style={{ width: "100%", border: 0, background: "transparent", cursor: "pointer", textAlign: "left" }}
              onClick={handleLogout}
            >
              <Icon name="logout" size={18} />
              Sign out
            </button>
          </div>
          <div className="row" style={{ flexWrap: "nowrap", padding: 10, gap: 12 }}>
            <Avatar name={user.name} index={2} />
            <span className="stack" style={{ gap: 3, minWidth: 0 }}>
              <span style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {user.name}
              </span>
              <span className="meta">
                {user.systemRole === "VORLDX_ADMIN" ? "VorldX Admin" : "Compliance Reviewer"}
              </span>
            </span>
          </div>
        </aside>
        <main className="portal-main">
          <header className="page-head">
            <div className="rise stack g8">
              <span className="kicker">VorldX operations</span>
              <h1 className="page-title">Admin & compliance directory</h1>
              <p className="lead" style={{ fontSize: 15 }}>
                Search registered fuel station organizations, owners, and outlet compliance status.
              </p>
            </div>
            <div className="wrap" style={{ alignItems: "center", gap: 10 }}>
              <ThemeToggle />
            </div>
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}
