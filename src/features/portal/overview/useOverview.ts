"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getOutletAvailabilityApi,
  getSaarthiStatusApi,
  type FuelAvailabilityItemDto,
} from "@/lib/api/availability.api";
import { getBillingSummaryApi } from "@/lib/api/billing.api";
import { listAttendanceApi, listTicketsApi } from "@/lib/api/operations.api";
import { listOutletDocumentsApi } from "@/lib/api/portal.api";
import { listTeamApi } from "@/lib/api/team.api";

/** null: this person may not see it, or it could not be read. The other cards still work. */
const orNull = <T,>(request: Promise<T>): Promise<T | null> => request.catch(() => null);

async function readOverview(outletId: string) {
  const [availability, saarthi, billing, documents, team, attendance, tickets] = await Promise.all([
    orNull(getOutletAvailabilityApi(outletId)),
    orNull(getSaarthiStatusApi(outletId)),
    orNull(getBillingSummaryApi()),
    orNull(listOutletDocumentsApi(outletId)),
    orNull(listTeamApi()),
    orNull(listAttendanceApi(outletId)),
    orNull(listTicketsApi(outletId)),
  ]);
  return {
    fuels: availability?.fuels ?? null,
    saarthi,
    billing,
    documents,
    staff: team?.members.filter((m) => m.status === "active" && m.outletId === outletId) ?? null,
    team: team?.members ?? [],
    onShift: attendance?.logs.filter((log) => log.clockOutAt === null) ?? null,
    tickets,
  };
}

export type OverviewData = Awaited<ReturnType<typeof readOverview>>;

/** Everything the Overview shows about one outlet, read from the server. `data` is null while it loads. */
export function useOverview(outletId: string) {
  const [loaded, setLoaded] = useState<{ outletId: string; data: OverviewData } | null>(null);
  const wanted = useRef(outletId);

  const reload = useCallback(async () => {
    if (!outletId) return;
    const data = await readOverview(outletId);
    // Another outlet may have been picked while this one was loading.
    if (wanted.current === outletId) setLoaded({ outletId, data });
  }, [outletId]);

  useEffect(() => {
    wanted.current = outletId;
    const start = setTimeout(reload, 0);
    return () => clearTimeout(start);
  }, [outletId, reload]);

  const setFuels = (fuels: FuelAvailabilityItemDto[]) =>
    setLoaded((current) => current && { ...current, data: { ...current.data, fuels } });

  return { data: loaded?.outletId === outletId ? loaded.data : null, reload, setFuels };
}
