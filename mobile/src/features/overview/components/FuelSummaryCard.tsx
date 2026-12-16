import { StyleSheet, View } from "react-native";
import { AppText, Button, Chip } from "@/components/ui";
import type { ChipTone } from "@/components/ui/Chip";
import { Freshness } from "@/features/attendant/components/Freshness";
import type { AvailabilityState, OutletAvailability } from "@/features/attendant/schemas";
import { FUEL_NAMES } from "@/features/outlets/fuels";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import { OverviewCard } from "./OverviewCard";

/** Unknown is never shown as available. */
const STATE_CHIP: Record<AvailabilityState, { label: string; tone: ChipTone }> = {
  available: { label: "Available", tone: "success" },
  limited: { label: "Limited", tone: "attention" },
  unavailable: { label: "Unavailable", tone: "error" },
  unknown: { label: "Unknown", tone: "neutral" },
};

interface FuelSummaryCardProps {
  availability: OutletAvailability;
  /** Opens the availability screen. Null when the role cannot update fuel. */
  onUpdate: (() => void) | null;
}

/** What drivers will see: each fuel's status and how fresh it is. */
export function FuelSummaryCard({ availability, onUpdate }: FuelSummaryCardProps) {
  const { colors } = useTheme();
  return (
    <OverviewCard kicker="Fuel availability">
      <AppText variant="heading">What drivers will see</AppText>
      <View style={styles.list}>
        {availability.fuels.map((fuel) => {
          const chip = STATE_CHIP[fuel.state];
          return (
            <View
              key={fuel.fuelCode}
              style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
            >
              <View style={styles.text}>
                <AppText variant="body" style={styles.name}>
                  {FUEL_NAMES[fuel.fuelCode]}
                </AppText>
                <Freshness minutes={fuel.ageMinutes} />
              </View>
              <Chip label={chip.label} tone={chip.tone} />
            </View>
          );
        })}
      </View>
      {onUpdate ? <Button label="Update availability" icon="pump" variant="ghost" onPress={onUpdate} /> : null}
    </OverviewCard>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 58,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.row,
    borderWidth: 1,
  },
  text: { flex: 1, minWidth: 0, gap: 4 },
  name: { fontFamily: fonts.bodySemiBold },
});
