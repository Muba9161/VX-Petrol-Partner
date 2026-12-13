import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { MIN_TOUCH } from "@/theme/tokens";
import { Icon } from "./Icon";

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** What screen readers announce for the box. */
  label: string;
  /** The visible text next to the box; it may contain links. */
  children: ReactNode;
}

/** The web app's 22px check box with its text, inside a 44px touch target. */
export function Checkbox({ checked, onChange, label, children }: CheckboxProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        style={styles.hit}
      >
        <View
          style={[
            styles.box,
            { borderColor: checked ? colors.accent : colors.ghostBorder },
            checked && { backgroundColor: colors.accent },
          ]}
        >
          {checked ? <Icon name="check" size={15} color={colors.onAccent} /> : null}
        </View>
      </Pressable>
      <View style={styles.text}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  hit: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: "center", justifyContent: "center", marginLeft: -11 },
  box: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  text: { flex: 1 },
});
