import { StyleSheet, View } from "react-native";
import { AppText, Icon } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, MIN_TOUCH } from "@/theme/tokens";
import type { SaarthiCondition } from "../schemas";

/** The six eligibility conditions, each with a met or not-met mark and its detail. */
export function ConditionList({ conditions }: { conditions: SaarthiCondition[] }) {
  return (
    <View style={styles.list} accessibilityLabel="Eligibility conditions">
      {conditions.map((condition) => (
        <ConditionRow key={condition.key} condition={condition} />
      ))}
    </View>
  );
}

function ConditionRow({ condition }: { condition: SaarthiCondition }) {
  const { colors } = useTheme();
  const palette = condition.ok ? colors.success : colors.neutral;
  return (
    <View
      accessible
      accessibilityLabel={`${condition.label}, ${condition.ok ? "met" : "not met"}. ${condition.detail}`}
      style={styles.condition}
    >
      <View style={[styles.mark, { backgroundColor: palette.bg, borderColor: palette.border }]}>
        <Icon name={condition.ok ? "check" : "close"} size={15} color={palette.text} />
      </View>
      <View style={styles.text}>
        <AppText variant="body" style={styles.title}>
          {condition.label}
        </AppText>
        <AppText variant="meta">{condition.detail}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  condition: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: MIN_TOUCH },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
});
