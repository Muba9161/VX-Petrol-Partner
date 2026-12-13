import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { MIN_TOUCH, radii } from "@/theme/tokens";
import { AppText } from "./AppText";

type ButtonVariant = "primary" | "ghost";
type ButtonSize = "md" | "sm";

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  accessibilityHint,
}: ButtonProps) {
  const { colors } = useTheme();
  const inactive = disabled || loading;
  const primary = variant === "primary";
  const small = size === "sm";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        small ? styles.small : styles.medium,
        primary
          ? { backgroundColor: colors.accent, boxShadow: `0 14px 34px -14px ${colors.accent}` }
          : { backgroundColor: colors.ghost, borderColor: colors.ghostBorder },
        pressed && styles.pressed,
        inactive && styles.inactive,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={primary ? colors.onAccent : colors.strong} size="small" />
        ) : null}
        <AppText
          variant="button"
          style={[small && styles.smallText, { color: primary ? colors.onAccent : colors.strong }]}
        >
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  medium: { minHeight: 50, paddingHorizontal: 22 },
  small: { minHeight: MIN_TOUCH, paddingHorizontal: 16 },
  smallText: { fontSize: 14 },
  content: { flexDirection: "row", alignItems: "center", gap: 10 },
  pressed: { transform: [{ scale: 0.98 }] },
  inactive: { opacity: 0.72 },
});
