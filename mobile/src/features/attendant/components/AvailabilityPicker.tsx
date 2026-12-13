import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import type { AvailabilityState } from "../schemas";

export type PickableState = Exclude<AvailabilityState, "unknown">;

const OPTIONS: readonly { state: PickableState; label: string }[] = [
  { state: "available", label: "Available" },
  { state: "limited", label: "Limited" },
  { state: "unavailable", label: "Unavailable" },
];

interface AvailabilityPickerProps {
  fuelName: string;
  /** Null while nothing has been reported: nothing is selected, never "Available". */
  value: AvailabilityState;
  disabled?: boolean;
  onPick: (state: PickableState) => void;
}

/** Three 52px buttons: Available, Limited, Unavailable. */
export function AvailabilityPicker({ fuelName, value, disabled = false, onPick }: AvailabilityPickerProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.grid}>
      {OPTIONS.map(({ state, label }) => {
        const selected = value === state;
        const palette = colors[state];
        return (
          <Pressable
            key={state}
            accessibilityRole="radio"
            accessibilityLabel={`${fuelName}, ${label}`}
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => onPick(state)}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.surface, borderColor: colors.chipBorder },
              selected && { backgroundColor: palette.bg, borderColor: palette.border },
              pressed && styles.pressed,
              disabled && styles.disabled,
            ]}
          >
            <AppText
              variant="meta"
              style={[
                styles.label,
                { color: selected ? palette.text : colors.muted },
                selected && { fontFamily: fonts.bodySemiBold },
              ]}
            >
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", gap: 8 },
  button: {
    flex: 1,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  label: { fontFamily: fonts.bodyMedium, fontSize: 13.5, textAlign: "center" },
  pressed: { transform: [{ scale: 0.97 }] },
  disabled: { opacity: 0.72 },
});
