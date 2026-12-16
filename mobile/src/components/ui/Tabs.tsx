import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, MIN_TOUCH, radii } from "@/theme/tokens";
import { AppText } from "./AppText";

interface TabsProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Tabs keep their natural width and the row scrolls sideways, for labels too long to share a row. */
  scrollable?: boolean;
}

/** Pill group for switching views, such as an outlet or a range. */
export function Tabs<T extends string>({ options, value, onChange, scrollable = false }: TabsProps<T>) {
  const { colors } = useTheme();
  const tabs = options.map((option) => {
    const selected = option.value === value;
    return (
      <Pressable
        key={option.value}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        onPress={() => onChange(option.value)}
        style={[
          styles.tab,
          scrollable ? styles.tabNatural : styles.tabFill,
          selected && { backgroundColor: colors.active, borderColor: colors.activeBorder },
        ]}
      >
        <AppText variant="meta" color={selected ? "strong" : "muted"} style={styles.label}>
          {option.label}
        </AppText>
      </Pressable>
    );
  });
  const groupStyle = [styles.group, { backgroundColor: colors.chip, borderColor: colors.chipBorder }];

  if (scrollable) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        style={groupStyle}
        contentContainerStyle={styles.row}
      >
        {tabs}
      </ScrollView>
    );
  }
  return (
    <View accessibilityRole="tablist" style={[groupStyle, styles.row]}>
      {tabs}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexGrow: 0,
    borderRadius: radii.pill,
    borderWidth: 1,
    padding: 4,
  },
  row: { flexDirection: "row", gap: 4 },
  tabFill: { flex: 1 },
  tabNatural: { paddingHorizontal: 16 },
  tab: {
    minHeight: MIN_TOUCH,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "transparent",
  },
  label: { fontFamily: fonts.bodySemiBold },
});
