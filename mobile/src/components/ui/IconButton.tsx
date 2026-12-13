import { Pressable, StyleSheet } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { MIN_TOUCH } from "@/theme/tokens";
import { Icon, type IconName } from "./Icon";

interface IconButtonProps {
  icon: IconName;
  /** Required: icon-only buttons have no visible text. */
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

/** 44px round ghost button. */
export function IconButton({ icon, label, onPress, disabled = false }: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.ghost, borderColor: colors.ghostBorder },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { transform: [{ scale: 0.95 }] },
  disabled: { opacity: 0.72 },
});
