import type { AppState } from "./types";
import type { DocStatus, FuelEntry, OutletId } from "@/types/domain";
import { OWNER } from "@/data/session";

export const minutesSince = (e: FuelEntry | undefined, clock: number): number | null =>
  !e || e.age === null ? null : e.age + (clock - e.atClock);

/** Documents the owner has to upload (again) before verification can continue. */
export const needsUpload = (status: DocStatus): boolean =>
  status === "missing" || status === "resubmit" || status === "rejected" || status === "expired";

export function docCounts(s: AppState, outletId: OutletId) {
  const docs = s.docs.filter((d) => d.outletId === outletId);
  return { verified: docs.filter((d) => d.status === "verified").length, total: docs.length, docs };
}

export interface Condition { label: string; detail: string; ok: boolean }

/** The six Saarthi eligibility conditions (design system section 12 and 14). */
export function eligibility(s: AppState, outletId: OutletId): Condition[] {
  const outlet = s.outlets.find((o) => o.id === outletId);
  const { verified, total, docs } = docCounts(s, outletId);
  const peso = docs.find((d) => d.name === "PESO licence");
  const visible = !!s.visible[outletId];
  return [
    { label: "Owner account active", detail: OWNER.name, ok: true },
    { label: "Subscription active", detail: "Paid through next month", ok: true },
    { label: "Outlet verified", detail: `${verified} of ${total} documents`, ok: verified === total && total > 0 },
    {
      label: "Regulatory clearance",
      detail: peso?.status === "verified" ? "PESO licence approved" : peso?.status === "manual" || peso?.status === "processing" ? "PESO licence in review" : "PESO licence needed",
      ok: peso?.status === "verified",
    },
    { label: "Visibility switched on", detail: visible ? "On" : "Off", ok: visible },
    { label: "Outlet open", detail: outlet?.hours ?? "", ok: !!outlet?.open },
  ];
}

export const isLive = (s: AppState, outletId: OutletId) => eligibility(s, outletId).every((c) => c.ok);
