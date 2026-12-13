import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { AppText } from "./AppText";
import { Glass } from "./Glass";
import { Icon, type IconName } from "./Icon";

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

/** Floating glass bottom bar: 16px from the sides, 56px tabs with an icon and a label. */
export function TabBar<T extends string>({ items, active, onChange }: TabBarProps<T>) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrap, { bottom: insets.bottom + 18 }]} pointerEvents="box-none">
      <Glass padded={false} radius={30}>
        <View accessibilityRole="tablist" style={styles.bar}>
          {items.map((item) => {
            const selected = item.key === active;
            const color = selected ? colors.strong : colors.subtle;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityLabel={item.label}
                accessibilityState={{ selected }}
                onPress={() => onChange(item.key)}
                style={[
                  styles.tab,
                  selected && {
                    backgroundColor: colors.active,
                    borderColor: colors.activeBorder,
                  },
                ]}
              >
                <Icon name={item.icon} size={22} color={selected ? colors.accentText : color} />
                <AppText variant="meta" style={[styles.label, { color }]}>
                  {item.label}
                </AppText>
              </Pressable>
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
  label: { fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 13 },
});
