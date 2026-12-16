import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, MIN_TOUCH, radii } from "@/theme/tokens";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

interface ChoiceChipsProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  /** The chosen values. One for a single choice, any number when `multiple` is set. */
  selected: readonly T[];
  onToggle: (value: T) => void;
  multiple?: boolean;
  error?: string;
}

/** A labelled group of pills to pick one option, or several when `multiple` is set. */
export function ChoiceChips<T extends string>({
  label,
  options,
  selected,
  onToggle,
  multiple = false,
  error,
}: ChoiceChipsProps<T>) {
  const { colors } = useTheme();
  return (
    <View style={styles.field} accessibilityRole={multiple ? undefined : "radiogroup"} accessibilityLabel={label}>
      <AppText variant="meta" color="muted" style={styles.label}>
        {label}
      </AppText>
      <View style={styles.wrap}>
        {options.map((option) => {
          const on = selected.includes(option.value);
          return (
            <Pressable
              key={option.value}
              accessibilityRole={multiple ? "checkbox" : "radio"}
              accessibilityState={{ checked: on }}
              accessibilityLabel={option.label}
              onPress={() => onToggle(option.value)}
              style={[
                styles.pill,
                { backgroundColor: colors.chip, borderColor: colors.chipBorder },
                on && { backgroundColor: colors.active, borderColor: colors.activeBorder },
              ]}
            >
              <AppText variant="meta" color={on ? "strong" : "muted"} style={styles.text}>
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <View style={styles.error}>
          <Icon name="alert" size={14} color={colors.error.text} />
          <AppText variant="meta" accessibilityRole="alert" style={{ color: colors.error.text }}>
            {error}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { fontFamily: fonts.bodyMedium, fontSize: 13.5 },
  error: { flexDirection: "row", alignItems: "center", gap: 6 },
});
