"use client";

import { Button } from "@/components/ui/Button";
import { OWNER } from "@/data/session";
import { useAppActions } from "@/state/AppStore";
import type { OutletId } from "@/types/domain";

/** Re-confirms every known fuel at the outlet as unchanged, which refreshes its freshness. */
export function ConfirmAllButton({ outletId, small }: { outletId: OutletId; small?: boolean }) {
  const { dispatch, toast } = useAppActions();
  return (
    <Button
      small={small}
      icon="check"
      onClick={() => {
        dispatch({ type: "confirmAll", outletId, by: OWNER.name });
        toast("All known fuels confirmed", "Updated just now · fresh");
      }}
    >
      Confirm all unchanged
    </Button>
  );
}
