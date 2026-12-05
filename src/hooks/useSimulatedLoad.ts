"use client";

import { useEffect, useState } from "react";

/** Screens already shown in this browser session. Filled on the client only, so server and first client render agree. */
const shown = new Set<string>();

/**
 * Shows a screen's loading state briefly the first time it opens in a session, so the skeleton
 * pattern stays visible in this mock-data prototype without slowing every later visit.
 * Replace with real loading (loading.tsx / Suspense) once data comes from the API.
 */
export function useSimulatedLoad(screen: string, ms = 550): boolean {
  const [loading, setLoading] = useState(() => !shown.has(screen));
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => {
      shown.add(screen);
      setLoading(false);
    }, ms);
    return () => clearTimeout(t);
  }, [screen, loading, ms]);
  return loading;
}
