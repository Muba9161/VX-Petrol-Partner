import { useState } from "react";
import { Animated, ScrollView, StyleSheet, View, type LayoutRectangle } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, MIN_TOUCH, radii } from "@/theme/tokens";
import { AppText } from "./AppText";
import { PressableScale } from "./PressableScale";
import { useSlidingHighlight } from "./useSlidingHighlight";

interface TabsProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Tabs keep their natural width and the row scrolls sideways, for labels too long to share a row. */
  scrollable?: boolean;
}

/**
 * Pill group for switching views, such as an outlet or a range. The highlight slides to the
 * chosen tab; with reduced motion it jumps there.
 */
export function Tabs<T extends string>({ options, value, onChange, scrollable = false }: TabsProps<T>) {
  const { colors } = useTheme();
  const [layouts, setLayouts] = useState<Partial<Record<T, LayoutRectangle>>>({});
  const selectedLayout = layouts[value];
  const highlight = useSlidingHighlight(selectedLayout);

  const tabs = options.map((option) => {
    const selected = option.value === value;
    return (
      <PressableScale
        key={option.value}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        onPress={() => onChange(option.value)}
        onLayout={(event) => {
          const layout = event.nativeEvent.layout;
          setLayouts((current) => ({ ...current, [option.value]: layout }));
        }}
        style={[
          styles.tab,
          scrollable ? styles.tabNatural : styles.tabFill,
          // Until the tabs are measured the chosen one carries its own highlight.
          selected && !selectedLayout && { backgroundColor: colors.active, borderColor: colors.activeBorder },
        ]}
      >
        <AppText variant="meta" color={selected ? "strong" : "muted"} style={styles.label}>
          {option.label}
        </AppText>
      </PressableScale>
    );
  });
  const indicator = selectedLayout ? (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.indicator,
        { backgroundColor: colors.active, borderColor: colors.activeBorder },
        { top: selectedLayout.y, height: selectedLayout.height, left: highlight.left, width: highlight.width },
      ]}
    />
  ) : null;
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
        {indicator}
        {tabs}
      </ScrollView>
    );
  }
  return (
    <View accessibilityRole="tablist" style={[groupStyle, styles.row]}>
      {indicator}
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
  indicator: { position: "absolute", borderRadius: radii.pill, borderWidth: 1 },
  label: { fontFamily: fonts.bodySemiBold },
});
