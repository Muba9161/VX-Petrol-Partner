"use client";

import { useEffect, useState } from "react";

/** Shows the loading state briefly on first mount of a screen. The data is local mock data. */
export function useSimulatedLoad(ms = 550): boolean {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return loading;
}
