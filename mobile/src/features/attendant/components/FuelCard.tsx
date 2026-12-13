import { StyleSheet, View } from "react-native";
import { AppText, Glass } from "@/components/ui";
import { FUEL_NAMES } from "@/features/outlets/fuels";
import type { FuelAvailability } from "../schemas";
import { AvailabilityPicker, type PickableState } from "./AvailabilityPicker";
import { Freshness } from "./Freshness";

interface FuelCardProps {
  fuel: FuelAvailability;
  busy: boolean;
  onPick: (state: PickableState) => void;
}

export function FuelCard({ fuel, busy, onPick }: FuelCardProps) {
  const name = FUEL_NAMES[fuel.fuelCode];
  return (
    <Glass radius={22} padded={false}>
      <View style={styles.card}>
        <View style={styles.top}>
          <AppText variant="heading">{name}</AppText>
          <Freshness minutes={fuel.ageMinutes} />
        </View>
        <AvailabilityPicker fuelName={name} value={fuel.state} disabled={busy} onPick={onPick} />
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, paddingVertical: 14, paddingLeft: 16, paddingRight: 14 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
});
