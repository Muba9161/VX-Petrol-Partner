import Svg, { Path } from "react-native-svg";
import { useTheme } from "@/theme/ThemeProvider";
import { ICONS, type IconName } from "./icons";

interface IconProps {
  name: IconName;
  size?: number;
  /** Defaults to the strong text colour. */
  color?: string;
}

/** Decorative stroke icon (1.8 stroke, round caps). Put the meaning in a label next to it. */
export function Icon({ name, size = 20, color }: IconProps) {
  const { colors } = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color ?? colors.strong}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={ICONS[name]} />
    </Svg>
  );
}

export type { IconName };
