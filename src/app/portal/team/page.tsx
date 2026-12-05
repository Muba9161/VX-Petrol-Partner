import type { Metadata } from "next";
import { Suspense } from "react";
import TeamPage from "@/features/portal/team/TeamPage";
import { PageSkeleton } from "@/components/ui/States";

export const metadata: Metadata = { title: "Team" };
export default function Route() { return <Suspense fallback={<PageSkeleton />}><TeamPage /></Suspense>; }
