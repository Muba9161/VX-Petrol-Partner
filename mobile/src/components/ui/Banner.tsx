import { StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radii } from "@/theme/tokens";
import { AppText } from "./AppText";
import type { ChipTone } from "./Chip";
import { Icon, type IconName } from "./Icon";

interface BannerProps {
  tone?: ChipTone;
  message: string;
  icon?: IconName;
}

const DEFAULT_ICON: Record<NonNullable<BannerProps["tone"]>, IconName> = {
  success: "check",
  attention: "alert",
  error: "alert",
  neutral: "info",
};

/** Inline notice inside a screen, including a short form-level error. */
export function Banner({ tone = "neutral", message, icon }: BannerProps) {
  const { colors } = useTheme();
  const palette = colors[tone];
  return (
    <View style={[styles.banner, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Icon name={icon ?? DEFAULT_ICON[tone]} size={18} color={palette.text} />
      <AppText
        variant="lead"
        accessibilityRole={tone === "error" ? "alert" : undefined}
        style={[styles.text, { color: palette.text }]}
      >
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 12,
    paddingHorizontal: 14,
    borderRadius: radii.row,
    borderWidth: 1,
  },
  text: { flex: 1, fontSize: 13.5, lineHeight: 19 },
});
