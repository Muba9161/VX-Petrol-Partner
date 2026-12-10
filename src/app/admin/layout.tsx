import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { PermissionState } from "@/components/ui/States";
import { AdminShell } from "@/features/admin/AdminShell";
import { getServerAuthContext } from "@/server/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "VorldX Admin", template: "%s · VorldX Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const ctx = await getServerAuthContext();
  if (!ctx) {
    redirect("/?auth=signin&next=/admin");
  }

  const allowed =
    ctx.user.systemRole === "VORLDX_ADMIN" ||
    ctx.user.systemRole === "COMPLIANCE_REVIEWER";

  return (
    <AdminShell user={ctx.user}>
      {allowed ? (
        children
      ) : (
        <section className="glass tile" aria-label="Access denied">
          <PermissionState who="a VorldX administrator" />
        </section>
      )}
    </AdminShell>
  );
}
