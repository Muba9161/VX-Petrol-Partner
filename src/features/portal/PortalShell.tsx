"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Brand } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import { Orbs } from "@/components/ui/Orbs";
import { logoutApi, type AuthSessionPayload } from "@/lib/api/auth.api";
import { mapApiOutletToDomain } from "@/lib/api/mappers";
import type { ApiOutletDto } from "@/lib/api/portal.api";
import { useApp } from "@/state/AppStore";
import type { BusinessEntity } from "@/types/domain";
import { PORTAL_NAV } from "./nav";

export function PortalShell({
  initialSession,
  initialOutlets,
  initialEntities,
  children,
}: {
  initialSession: AuthSessionPayload;
  initialOutlets: ApiOutletDto[];
  initialEntities: BusinessEntity[];
  children: ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const { state, dispatch, toast } = useApp();

  useEffect(() => {
    dispatch({
      type: "hydrateTenant",
      authUser: initialSession.user,
      organization: initialSession.organization,
      memberships: initialSession.memberships,
      entities: initialEntities,
      outlets: initialOutlets.map(mapApiOutletToDomain),
    });
  }, [dispatch, initialSession, initialOutlets, initialEntities]);

  const userName = state.authUser?.name ?? initialSession.user.name;
  const primaryRole =
    state.memberships[0]?.role ??
    initialSession.memberships[0]?.role ??
    (initialSession.user.systemRole === "USER" ? "Owner" : initialSession.user.systemRole);
  const outletCount =
    state.portalStatus === "ready" ? state.outlets.length : initialOutlets.length;
  const isPlatformAdmin =
    initialSession.user.systemRole === "VORLDX_ADMIN" ||
    initialSession.user.systemRole === "COMPLIANCE_REVIEWER";

  const activeRoles = new Set(
    (state.memberships.length > 0 ? state.memberships : initialSession.memberships).map((m) => m.role),
  );
  const visibleNav = isPlatformAdmin
    ? PORTAL_NAV
    : PORTAL_NAV.filter((item) => item.allowedRoles.some((r) => activeRoles.has(r)));

  const handleLogout = async () => {
    try {
      await logoutApi();
    } catch {
      // Clear local session state and redirect regardless of transient network error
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
          <Brand sub="Owner portal" href="/" />
          <nav aria-label="Owner portal" className="stack" style={{ gap: 2 }}>
            {visibleNav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="navitem"
                aria-current={path === n.href ? "page" : undefined}
              >
                <Icon name={n.icon} size={19} />
                {n.label}
              </Link>
            ))}
          </nav>
          <div
            className="stack"
            style={{ marginTop: "auto", gap: 2, paddingTop: 14, borderTop: "1px solid var(--line)" }}
          >
            {isPlatformAdmin ? (
              <Link className="sidelink" href="/admin">
                <Icon name="shield" size={18} />
                VorldX admin
              </Link>
            ) : null}
            <Link className="sidelink" href="/attendant">
              <Icon name="phone" size={18} />
              Attendant app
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
            <Avatar name={userName} index={0} />
            <span className="stack" style={{ gap: 3, minWidth: 0 }}>
              <span style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {userName}
              </span>
              <span className="meta">
                {primaryRole} · {outletCount} {outletCount === 1 ? "outlet" : "outlets"}
              </span>
            </span>
          </div>
        </aside>
        <main className="portal-main">{children}</main>
      </div>
    </div>
  );
}
