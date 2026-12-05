import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/States";
import { TeamPage } from "@/features/portal/team/TeamPage";

export const metadata: Metadata = { title: "Team" };
// TeamPage reads ?invite=1 with useSearchParams, which needs a Suspense boundary.
export default function Page() { return <Suspense fallback={<PageSkeleton />}><TeamPage /></Suspense>; }
