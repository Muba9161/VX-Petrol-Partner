"use client";

import { useEffect, useState } from "react";
import { getSaarthiStatusApi } from "@/lib/api/availability.api";
import { listOutletDocumentsApi } from "@/lib/api/portal.api";
import { listTeamApi } from "@/lib/api/team.api";
import { mandatoryProgress } from "../documents/document-status";

/** Each figure is null when this person may not see it, or it could not be read. */
export interface OutletFigures {
  documents: { verified: number; total: number } | null;
  live: boolean | null;
  staff: number | null;
}

/** Documents, listing and staff of every outlet, by outlet id. An outlet is missing while it loads. */
export function useOutletFigures(outletIds: string[]): Record<string, OutletFigures> {
  const [figures, setFigures] = useState<Record<string, OutletFigures>>({});
  const ids = outletIds.join(",");

  useEffect(() => {
    if (!ids) return;
    let active = true;
    const team = listTeamApi().catch(() => null);

    for (const id of ids.split(",")) {
      Promise.all([
        listOutletDocumentsApi(id).then(mandatoryProgress, () => null),
        getSaarthiStatusApi(id).then((status) => status.eligible, () => null),
        team.then((t) => t?.members.filter((m) => m.status === "active" && m.outletId === id).length ?? null),
      ]).then(([documents, live, staff]) => {
        if (active) setFigures((current) => ({ ...current, [id]: { documents, live, staff } }));
      });
    }
    return () => {
      active = false;
    };
  }, [ids]);

  return figures;
}
