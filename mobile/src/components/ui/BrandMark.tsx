import { StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { Icon } from "./Icon";

/** Amber app mark with the pump icon. */
export function BrandMark({ size = 46 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
          backgroundColor: colors.accent,
          boxShadow: `0 10px 26px -10px ${colors.accent}`,
        },
      ]}
    >
      <Icon name="pump" size={size * 0.5} color={colors.onAccent} />
    </View>
  );
}

const styles = StyleSheet.create({ mark: { alignItems: "center", justifyContent: "center" } });
