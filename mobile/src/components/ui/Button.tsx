import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { MIN_TOUCH, radii } from "@/theme/tokens";
import { AppText } from "./AppText";

type ButtonVariant = "primary" | "ghost";

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  accessibilityHint,
}: ButtonProps) {
  const { colors } = useTheme();
  const inactive = disabled || loading;
  const primary = variant === "primary";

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
        primary
          ? { backgroundColor: colors.accent }
          : { backgroundColor: colors.ghost, borderColor: colors.ghostBorder, borderWidth: 1 },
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
          style={{ color: primary ? colors.onAccent : colors.strong }}
        >
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH + 4,
    borderRadius: radii.pill,
    paddingHorizontal: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { flexDirection: "row", alignItems: "center", gap: 10 },
  pressed: { transform: [{ translateY: -1 }], opacity: 0.92 },
  inactive: { opacity: 0.72 },
});
