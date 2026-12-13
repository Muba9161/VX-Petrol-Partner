import { StyleSheet, View } from "react-native";
import { AppText } from "@/components/ui";
import { freshnessShort } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

/** Status dot plus freshness text. Colour is never the only signal. */
export function Freshness({ minutes }: { minutes: number | null }) {
  const { colors } = useTheme();
  const { text, tone } = freshnessShort(minutes);
  const dot = { ok: colors.ok, warn: colors.warn, bad: colors.bad, unk: colors.unknown }[tone];

  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <AppText variant="meta" color="muted">
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
