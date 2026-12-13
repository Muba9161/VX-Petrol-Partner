import { Switch as NativeSwitch } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

interface SwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function Switch({ value, onValueChange, label, disabled = false }: SwitchProps) {
  const { colors } = useTheme();
  return (
    <NativeSwitch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={label}
      trackColor={{ false: colors.off, true: colors.accent }}
      thumbColor="#FFFFFF"
    />
  );
}
