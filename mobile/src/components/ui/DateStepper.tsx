import { StyleSheet, View } from "react-native";
import { addDays, formatIsoDate } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import { AppText } from "./AppText";
import { IconButton } from "./IconButton";

interface DateStepperProps {
  label: string;
  /** A date as YYYY-MM-DD. */
  value: string;
  onChange: (value: string) => void;
  /** Earliest date that can be chosen, as YYYY-MM-DD. */
  min?: string;
}

/** Picks a date a day at a time, which works the same on every phone without a calendar. */
export function DateStepper({ label, value, onChange, min }: DateStepperProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="meta" color="muted" style={styles.label}>
        {label}
      </AppText>
      <View
        style={[styles.box, { backgroundColor: colors.field, borderColor: colors.fieldBorder }]}
      >
        <IconButton
          icon="minus"
          label={`${label}: previous day`}
          disabled={min !== undefined && value <= min}
          onPress={() => onChange(addDays(value, -1))}
        />
        <AppText variant="body" accessibilityLiveRegion="polite" style={styles.value}>
          {formatIsoDate(value)}
        </AppText>
        <IconButton
          icon="plus"
          label={`${label}: next day`}
          onPress={() => onChange(addDays(value, 1))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 7 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
  box: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 3,
    borderRadius: radii.field,
    borderWidth: 1,
  },
  value: { flex: 1, textAlign: "center", fontFamily: fonts.bodyMedium },
});
