import { StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import { AppText } from "./AppText";

export type ChipTone = "success" | "attention" | "error" | "neutral";

interface ChipProps {
  label: string;
  tone?: ChipTone;
}

/** Status pill. The label always carries the meaning; colour only reinforces it. */
export function Chip({ label, tone = "neutral" }: ChipProps) {
  const { colors } = useTheme();
  const palette = colors[tone];
  return (
    <View style={[styles.chip, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <AppText variant="meta" style={[styles.label, { color: palette.text }]}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: "flex-start",
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 12, lineHeight: 14 },
});
