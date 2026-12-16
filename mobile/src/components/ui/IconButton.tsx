import { StyleSheet } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { MIN_TOUCH } from "@/theme/tokens";
import { Icon, type IconName } from "./Icon";
import { PressableScale } from "./PressableScale";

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
    <PressableScale
      pressedScale={0.95}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor: colors.ghost, borderColor: colors.ghostBorder },
        disabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={20} color={colors.text} />
    </PressableScale>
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
  disabled: { opacity: 0.72 },
});
