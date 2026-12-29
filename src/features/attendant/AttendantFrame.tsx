"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icons";
import { Orbs } from "@/components/ui/Orbs";
import { Splash } from "@/components/ui/Splash";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { logoutApi, type AuthSessionPayload } from "@/lib/api/auth.api";
import { mapApiOutletToDomain } from "@/lib/api/mappers";
import { listAttendanceApi } from "@/lib/api/operations.api";
import type { ApiOutletDto } from "@/lib/api/portal.api";
import { useApp } from "@/state/AppStore";
import type { Role } from "@/types/domain";

const PORTAL_ACCESS_ROLES = new Set<Role>([
  "Owner",
  "General manager",
  "Outlet manager",
  "Supervisor",
  "HR",
  "Accountant",
]);

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/attendant", label: "Availability", icon: "pump" },
  { href: "/attendant/checklist", label: "Checklist", icon: "checklist" },
  { href: "/attendant/attendance", label: "Attendance", icon: "clock" },
];

/** Attendant mobile shell (390 px phone layout, framed on larger screens). */
export function AttendantFrame({
  initialSession,
  initialOutlets,
  children,
}: {
  initialSession: AuthSessionPayload;
  initialOutlets: ApiOutletDto[];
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
      entities: [],
      outlets: initialOutlets.map(mapApiOutletToDomain),
    });
  }, [dispatch, initialSession, initialOutlets]);

  // The dot under the name, on every tab: is this person clocked in at the open outlet?
  const { activeOutlet } = state;
  useEffect(() => {
    if (!activeOutlet) return;
    let active = true;
    listAttendanceApi(activeOutlet)
      .then(({ activeLog }) => {
        if (active) dispatch({ type: "setClockedIn", at: activeLog?.clockInLabel ?? null });
      })
      .catch(() => {
        /* The Attendance tab reads it again and shows what went wrong. */
      });
    return () => {
      active = false;
    };
  }, [dispatch, activeOutlet]);

  const on = state.clockedInAt !== null;
  const userName = state.authUser?.name ?? initialSession.user.name;
  const outletLabel =
    state.outlets.find((o) => o.id === state.activeOutlet)?.label ??
    initialOutlets[0]?.label ??
    initialSession.organization?.name ??
    "No outlet assigned";

  const activeMemberships =
    state.memberships.length > 0 ? state.memberships : initialSession.memberships;
  const canAccessPortal =
    initialSession.user.systemRole === "VORLDX_ADMIN" ||
    initialSession.user.systemRole === "COMPLIANCE_REVIEWER" ||
    activeMemberships.some((m) => PORTAL_ACCESS_ROLES.has(m.role));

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
    <div className="pp phone-wrap">
      <div className="phone pp" style={{ background: "var(--bg)" }}>
        <Orbs />
        <div className="phone-scroll layer">
          <header
            className="glass rise"
            style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 10px 10px 12px", borderRadius: "var(--r-inner)" }}
          >
            <Avatar name={userName} index={1} size={42} />
            <span className="stack" style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <span style={{ fontWeight: 600, fontSize: 15 }}>{userName}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--subtle)" }}>
                <span
                  className={on ? "dot pulse" : "dot"}
                  style={{ width: 7, height: 7, background: on ? "var(--ok)" : "var(--unk)" }}
                />
                {on ? "On shift" : "Off shift"} · {outletLabel}
              </span>
            </span>
            <ThemeToggle variant="mini" />
          </header>
          {children}
          <div className="wrap g16 attendant-footer" style={{ justifyContent: "center" }}>
            {canAccessPortal ? (
              <Link
                href="/portal"
                className="textbtn"
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <Icon name="back" size={16} />
                Owner portal
              </Link>
            ) : null}
            <button
              type="button"
              className="textbtn"
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              onClick={handleLogout}
            >
              <Icon name="logout" size={16} />
              Sign out
            </button>
          </div>
        </div>
        <nav className="glass tabbar" aria-label="Attendant">
          {TABS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="tab"
              aria-current={path === t.href ? "page" : undefined}
            >
              <Icon name={t.icon} size={20} />
              {t.label}
            </Link>
          ))}
        </nav>
        <Splash />
      </div>
    </div>
  );
}
