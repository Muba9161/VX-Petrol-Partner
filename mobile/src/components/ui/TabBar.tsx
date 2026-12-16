import { useState } from "react";
import { Animated, StyleSheet, View, type LayoutRectangle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { AppText } from "./AppText";
import { Glass } from "./Glass";
import { Icon, type IconName } from "./Icon";
import { PressableScale } from "./PressableScale";
import { useSlidingHighlight } from "./useSlidingHighlight";

export interface TabBarItem<T extends string> {
  key: T;
  label: string;
  icon: IconName;
}

interface TabBarProps<T extends string> {
  items: readonly TabBarItem<T>[];
  active: T;
  onChange: (key: T) => void;
}

/**
 * Floating glass bottom bar: 16px from the sides, 56px tabs with an icon and a label. The
 * highlight slides to the chosen tab; with reduced motion it jumps there.
 */
export function TabBar<T extends string>({ items, active, onChange }: TabBarProps<T>) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [layouts, setLayouts] = useState<Partial<Record<T, LayoutRectangle>>>({});
  const activeLayout = layouts[active];
  const highlight = useSlidingHighlight(activeLayout);

  return (
    <View style={[styles.wrap, { bottom: insets.bottom + 18 }]} pointerEvents="box-none">
      <Glass padded={false} radius={30}>
        <View accessibilityRole="tablist" style={styles.bar}>
          {activeLayout ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.indicator,
                { backgroundColor: colors.active, borderColor: colors.activeBorder },
                { top: activeLayout.y, height: activeLayout.height, left: highlight.left, width: highlight.width },
              ]}
            />
          ) : null}
          {items.map((item) => {
            const selected = item.key === active;
            const color = selected ? colors.strong : colors.subtle;
            return (
              <PressableScale
                key={item.key}
                pressedScale={0.94}
                accessibilityRole="tab"
                accessibilityLabel={item.label}
                accessibilityState={{ selected }}
                onPress={() => onChange(item.key)}
                onLayout={(event) => {
                  const layout = event.nativeEvent.layout;
                  setLayouts((current) => ({ ...current, [item.key]: layout }));
                }}
                style={[
                  styles.tab,
                  // Until the tabs are measured the chosen one carries its own highlight.
                  selected && !activeLayout && { backgroundColor: colors.active, borderColor: colors.activeBorder },
                ]}
              >
                <Icon name={item.icon} size={22} color={color} />
                <AppText variant="meta" style={[styles.label, { color }]}>
                  {item.label}
                </AppText>
              </PressableScale>
            );
          })}
        </View>
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16 },
  bar: { flexDirection: "row", gap: 4, padding: 6 },
  tab: {
    flex: 1,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "transparent",
  },
  indicator: { position: "absolute", borderRadius: 24, borderWidth: 1 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 13 },
});
