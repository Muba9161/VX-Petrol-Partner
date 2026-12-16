import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, ErrorState, Input, Skeleton, useToast } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { canSeeOverview } from "@/features/auth/screen-access";
import type { Outlet } from "@/features/outlets/api";
import { FUEL_NAMES, type FuelCode } from "@/features/outlets/fuels";
import { errorMessage } from "@/lib/api/errors";
import { availabilitySource, NOTE_MAX } from "../availability-model";
import type { PickableState } from "../components/AvailabilityPicker";
import { AttendantLayout } from "../components/AttendantLayout";
import { AvailabilityHistory } from "../components/AvailabilityHistory";
import { FreshnessLegend } from "../components/FreshnessLegend";
import { FuelCard } from "../components/FuelCard";
import { OutletGate } from "../components/OutletGate";
import {
  useAvailability,
  useConfirmAllAvailability,
  useSetAvailability,
} from "../hooks/useAvailability";

const STATE_WORDS: Record<PickableState, string> = {
  available: "available",
  limited: "limited",
  unavailable: "unavailable",
};

/**
 * Wording per audience. Portal roles get the web portal's page (status note, freshness key and
 * history); floor staff get the web attendant app's simpler screen.
 */
const COPY = {
  portal: {
    lead: "set what drivers will see. Your attendants can update it from the app too.",
    saved: "Saved · Saarthi cache refreshed",
    confirmed: "Updated just now · fresh",
    confirmLabel: "Confirm all unchanged",
  },
  floor: {
    lead: "tap what you see at the pump. Shared with Saarthi when this outlet is live.",
    saved: "Saved just now · visible to your manager",
    confirmed: "Saved just now · visible to your manager",
    confirmLabel: "Nothing changed — confirm all",
  },
} as const;

export function AvailabilityScreen() {
  const { session } = useAuth();
  const copy = canSeeOverview(session) ? COPY.portal : COPY.floor;
  return (
    <AttendantLayout title="Fuel availability" lead={copy.lead}>
      <OutletGate permission="availability:update">
        {(outlet) => <AvailabilityBody outlet={outlet} />}
      </OutletGate>
    </AttendantLayout>
  );
}

function AvailabilityBody({ outlet }: { outlet: Outlet }) {
  const { session } = useAuth();
  const portal = canSeeOverview(session);
  const copy = portal ? COPY.portal : COPY.floor;
  const source = availabilitySource(session);
  const toast = useToast();
  const availability = useAvailability(outlet.id);
  const setAvailability = useSetAvailability(outlet.id);
  const confirmAll = useConfirmAllAvailability(outlet.id);
  const [busyFuel, setBusyFuel] = useState<FuelCode | null>(null);
  const [note, setNote] = useState("");

  if (availability.isPending) {
    return (
      <View style={styles.list}>
        <Skeleton height={116} />
        <Skeleton height={116} />
        <Skeleton height={116} />
      </View>
    );
  }
  if (availability.isError) {
    return <ErrorState message={errorMessage(availability.error, "Could not load availability.")} onRetry={() => availability.refetch()} />;
  }

  async function pick(fuel: FuelCode, state: PickableState) {
    setBusyFuel(fuel);
    try {
      // As on the web, the note goes with the next change only.
      await setAvailability.mutateAsync({ fuelCode: fuel, state, note: note.trim() || null, source });
      setNote("");
      toast.show(`${FUEL_NAMES[fuel]} set to ${STATE_WORDS[state]}`, copy.saved);
    } catch (error) {
      toast.show("Update failed", errorMessage(error, "Could not save availability."), "error");
    } finally {
      setBusyFuel(null);
    }
  }

  async function confirm() {
    try {
      await confirmAll.mutateAsync(source);
      toast.show("All known fuels confirmed", copy.confirmed);
    } catch (error) {
      toast.show("Could not confirm all", errorMessage(error, "Set at least one fuel first."), "error");
    }
  }

  const hasKnownFuel = availability.data.fuels.some((fuel) => fuel.state !== "unknown");

  return (
    <View style={styles.list}>
      {availability.data.fuels.map((fuel) => (
        <FuelCard
          key={fuel.fuelCode}
          fuel={fuel}
          busy={busyFuel === fuel.fuelCode || confirmAll.isPending}
          onPick={(state) => pick(fuel.fuelCode, state)}
        />
      ))}
      {portal ? (
        <Input
          label="Optional status note"
          value={note}
          onChangeText={setNote}
          maxLength={NOTE_MAX}
          placeholder="Sent with your next fuel change"
        />
      ) : null}
      <Button
        label={copy.confirmLabel}
        icon="check"
        onPress={confirm}
        loading={confirmAll.isPending}
        disabled={!hasKnownFuel || busyFuel !== null}
      />
      {portal ? (
        <>
          <FreshnessLegend />
          <AvailabilityHistory logs={availability.data.logs} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: 16 } });
