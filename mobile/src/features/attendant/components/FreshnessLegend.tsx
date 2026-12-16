import { StyleSheet, View } from "react-native";
import { AppText, Glass } from "@/components/ui";
import { fonts } from "@/theme/tokens";
import { FRESHNESS_LEGEND } from "../availability-model";
import { FreshnessDot } from "./Freshness";

/** The web page's "How freshness works" card. */
export function FreshnessLegend() {
  return (
    <Glass>
      <View style={styles.stack}>
        <AppText variant="kicker">How freshness works</AppText>
        {FRESHNESS_LEGEND.map((item) => (
          <View key={item.tone} style={styles.item}>
            <View style={styles.dot}>
              <FreshnessDot tone={item.tone} />
            </View>
            <View style={styles.text}>
              <AppText variant="body" style={styles.title}>
                {item.title}
              </AppText>
              <AppText variant="meta">{item.detail}</AppText>
            </View>
          </View>
        ))}
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  item: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  dot: { paddingTop: 7 },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bodySemiBold },
});
