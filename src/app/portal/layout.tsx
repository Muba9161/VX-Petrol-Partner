import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Brand } from "@/components/ui/BrandMark";
import { ButtonLink } from "@/components/ui/Button";
import { Orbs } from "@/components/ui/Orbs";
import { PermissionState } from "@/components/ui/States";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { PortalShell } from "@/features/portal/PortalShell";
import { serializeMePayload } from "@/server/auth/auth.service";
import { getServerAuthContext } from "@/server/auth/guards";
import { hasOrgPermission } from "@/server/auth/permissions";
import { listEntities } from "@/server/entities/entity.service";
import { listOutlets } from "@/server/outlets/outlet.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Owner portal", template: "%s · Owner portal" },
  robots: { index: false, follow: false },
};

const PORTAL_ROLES = new Set([
  "Owner",
  "General manager",
  "Outlet manager",
  "Supervisor",
  "HR",
  "Accountant",
]);

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const ctx = await getServerAuthContext();
  if (!ctx) {
    redirect("/?auth=signin&next=/portal");
  }

  const isPlatformAdmin =
    ctx.user.systemRole === "VORLDX_ADMIN" ||
    ctx.user.systemRole === "COMPLIANCE_REVIEWER";
  const hasPortalRole =
    isPlatformAdmin || ctx.memberships.some((m) => PORTAL_ROLES.has(m.role));

  if (!hasPortalRole) {
    return (
      <div className="pp" style={{ display: "grid", placeItems: "center", padding: "32px 16px" }}>
        <Orbs />
        <main className="layer glass tile-lg" style={{ width: "min(520px, 100%)" }}>
          <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <Brand sub="Owner portal" href="/" />
            <ThemeToggle />
          </div>
          <PermissionState who="your outlet owner" />
          <div className="wrap g10" style={{ justifyContent: "center" }}>
            <ButtonLink href="/attendant" variant="primary">
              Open attendant app
            </ButtonLink>
            <ButtonLink href="/">Back to website</ButtonLink>
          </div>
        </main>
      </div>
    );
  }

  const [initialOutlets, initialEntities] = ctx.organization
    ? await Promise.all([
        listOutlets(ctx),
        hasOrgPermission(ctx, "entities:read") ? listEntities(ctx) : Promise.resolve([]),
      ])
    : [[], []];

  return (
    <PortalShell
      initialSession={serializeMePayload(ctx)}
      initialOutlets={initialOutlets}
      initialEntities={initialEntities}
    >
      {children}
    </PortalShell>
  );
}
