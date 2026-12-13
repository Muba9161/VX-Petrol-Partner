import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { listOutlets, type Outlet } from "./api";

interface ActiveOutletValue {
  outlets: Outlet[];
  /** The outlet the person picked, or their first one. Null when none is assigned. */
  outlet: Outlet | null;
  select(outletId: string): void;
  loading: boolean;
  error: string | null;
  reload(): void;
}

const ActiveOutletContext = createContext<ActiveOutletValue | null>(null);

export const OUTLETS_QUERY_KEY = ["outlets"] as const;

export function ActiveOutletProvider({ children }: { children: ReactNode }) {
  const query = useQuery({ queryKey: OUTLETS_QUERY_KEY, queryFn: listOutlets });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const value = useMemo<ActiveOutletValue>(() => {
    const outlets = query.data ?? [];
    return {
      outlets,
      outlet: outlets.find((o) => o.id === selectedId) ?? outlets[0] ?? null,
      select: setSelectedId,
      loading: query.isPending,
      error: query.isError ? query.error.message : null,
      reload: () => {
        query.refetch();
      },
    };
  }, [query, selectedId]);

  return <ActiveOutletContext.Provider value={value}>{children}</ActiveOutletContext.Provider>;
}

export function useActiveOutlet(): ActiveOutletValue {
  const value = useContext(ActiveOutletContext);
  if (!value) throw new Error("useActiveOutlet must be used inside ActiveOutletProvider.");
  return value;
}
