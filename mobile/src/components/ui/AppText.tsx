import { Text, type TextProps, type TextStyle } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";

export type TextVariant = "title" | "heading" | "body" | "meta" | "kicker" | "button";
type TextColor = "strong" | "text" | "muted" | "subtle" | "accent" | "link";

const VARIANTS: Record<TextVariant, TextStyle> = {
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 31, letterSpacing: -0.8 },
  heading: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26, letterSpacing: -0.3 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 24 },
  meta: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  kicker: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.7,
    textTransform: "uppercase",
  },
  button: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20 },
};

const DEFAULT_COLOR: Record<TextVariant, TextColor> = {
  title: "strong",
  heading: "strong",
  body: "text",
  meta: "subtle",
  kicker: "subtle",
  button: "strong",
};

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: TextColor;
}

export function AppText({ variant = "body", color, style, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  const key = color ?? DEFAULT_COLOR[variant];
  const resolved = key === "accent" ? colors.accentText : colors[key];
  return <Text {...rest} style={[VARIANTS[variant], { color: resolved }, style]} />;
}
