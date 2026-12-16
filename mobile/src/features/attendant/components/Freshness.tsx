import { StyleSheet, View } from "react-native";
import { AppText } from "@/components/ui";
import { freshnessShort, type FreshnessTone } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

/** The coloured dot for a freshness tone. Always shown beside words, never alone. */
export function FreshnessDot({ tone }: { tone: FreshnessTone }) {
  const { colors } = useTheme();
  const color = { ok: colors.ok, warn: colors.warn, bad: colors.bad, unk: colors.unknown }[tone];
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

/** Status dot plus freshness text. Colour is never the only signal. */
export function Freshness({ minutes }: { minutes: number | null }) {
  const { text, tone } = freshnessShort(minutes);

  return (
    <View style={styles.row}>
      <FreshnessDot tone={tone} />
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
