import { Pressable, StyleSheet, View } from "react-native";
import { AppText, Glass, Icon } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import type { ChecklistItem } from "../schemas";

interface ChecklistItemRowProps {
  item: ChecklistItem;
  locked: boolean;
  onToggle: () => void;
}

export function ChecklistItemRow({ item, locked, onToggle }: ChecklistItemRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={item.label}
      accessibilityHint={item.category}
      accessibilityState={{ checked: item.checked, disabled: locked }}
      disabled={locked}
      onPress={onToggle}
    >
      <Glass radius={20} padded={false} style={item.checked ? { opacity: 0.92 } : undefined}>
        <View style={styles.row}>
          <View
            style={[
              styles.box,
              { borderColor: colors.ghostBorder },
              item.checked && { backgroundColor: colors.ok, borderColor: colors.ok },
            ]}
          >
            {item.checked ? <Icon name="check" size={16} color={colors.onAccent} /> : null}
          </View>
          <View style={styles.text}>
            <AppText
              variant="body"
              style={[styles.label, item.checked && styles.done]}
            >
              {item.label}
            </AppText>
            <AppText variant="meta">{item.category}</AppText>
          </View>
        </View>
      </Glass>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingVertical: 12, paddingHorizontal: 14 },
  box: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, gap: 3 },
  label: { fontFamily: fonts.bodySemiBold },
  done: { textDecorationLine: "line-through", opacity: 0.75 },
});
