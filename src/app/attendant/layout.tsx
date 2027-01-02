import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AttendantFrame } from "@/features/attendant/AttendantFrame";
import { serializeMePayload } from "@/server/auth/auth.service";
import { getServerAuthContext } from "@/server/auth/guards";
import { listOutlets } from "@/server/outlets/outlet.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Attendant app", template: "%s · Attendant app" },
  robots: { index: false, follow: false },
};

export default async function AttendantLayout({ children }: { children: ReactNode }) {
  const ctx = await getServerAuthContext();
  if (!ctx) {
    redirect("/?auth=signin&next=/attendant");
  }

  const initialOutlets = ctx.organization ? await listOutlets(ctx) : [];

  return (
    <AttendantFrame
      initialSession={serializeMePayload(ctx)}
      initialOutlets={initialOutlets}
    >
      {children}
    </AttendantFrame>
  );
}
