import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, ErrorState, Screen, Skeleton, useToast } from "@/components/ui";
import type { Outlet } from "@/features/outlets/api";
import { FUEL_NAMES, type FuelCode } from "@/features/outlets/fuels";
import { errorMessage } from "@/lib/api/errors";
import type { PickableState } from "../components/AvailabilityPicker";
import { FuelCard } from "../components/FuelCard";
import { OutletGate } from "../components/OutletGate";
import { ScreenHeader } from "../components/ScreenHeader";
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

export function AvailabilityScreen() {
  return (
    <Screen withTabBar>
      <ScreenHeader
        title="Fuel availability"
        lead="tap what you see at the pump. Shared with Saarthi when this outlet is live."
      />
      <OutletGate permission="availability:update">
        {(outlet) => <AvailabilityBody outlet={outlet} />}
      </OutletGate>
    </Screen>
  );
}

function AvailabilityBody({ outlet }: { outlet: Outlet }) {
  const toast = useToast();
  const availability = useAvailability(outlet.id);
  const setAvailability = useSetAvailability(outlet.id);
  const confirmAll = useConfirmAllAvailability(outlet.id);
  const [busyFuel, setBusyFuel] = useState<FuelCode | null>(null);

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
      await setAvailability.mutateAsync({ fuel, state });
      toast.show(`${FUEL_NAMES[fuel]} set to ${STATE_WORDS[state]}`, "Saved just now · visible to your manager");
    } catch (error) {
      toast.show("Update failed", errorMessage(error, "Could not save availability."), "error");
    } finally {
      setBusyFuel(null);
    }
  }

  async function confirm() {
    try {
      await confirmAll.mutateAsync();
      toast.show("All known fuels confirmed", "Saved just now · visible to your manager");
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
      <Button
        label="Nothing changed — confirm all"
        onPress={confirm}
        loading={confirmAll.isPending}
        disabled={!hasKnownFuel || busyFuel !== null}
      />
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: 16 } });
