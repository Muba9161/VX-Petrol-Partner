import { ScrollView, StyleSheet } from "react-native";
import { AppText, PressableScale } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, MIN_TOUCH, radii } from "@/theme/tokens";
import { useActiveOutlet } from "./ActiveOutletProvider";

/** Pills for choosing between outlets. Hidden when there is only one. */
export function OutletSwitcher() {
  const { colors } = useTheme();
  const { outlets, outlet, select } = useActiveOutlet();
  if (outlets.length < 2) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      contentContainerStyle={styles.pills}
    >
      {outlets.map((item) => {
        const selected = item.id === outlet?.id;
        return (
          <PressableScale
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => select(item.id)}
            style={[
              styles.pill,
              { backgroundColor: colors.chip, borderColor: colors.chipBorder },
              selected && { backgroundColor: colors.active, borderColor: colors.activeBorder },
            ]}
          >
            <AppText
              variant="meta"
              color={selected ? "strong" : "muted"}
              style={styles.label}
            >
              {item.label}
            </AppText>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pills: { gap: 8, paddingVertical: 2 },
  pill: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontFamily: fonts.bodyMedium, fontSize: 13.5 },
});
