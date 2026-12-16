import { StyleSheet, View } from "react-native";
import { AppText, Banner, Glass, Icon, type IconName } from "@/components/ui";
import { FreshnessDot } from "@/features/attendant/components/Freshness";
import { freshnessShort } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import { NEVER_SHARED, previewFuels, previewMeta, SHARED_WITH_SAARTHI } from "../saarthi-model";
import type { SaarthiPreview } from "../schemas";

interface DriverPreviewCardProps {
  preview: SaarthiPreview;
  /** True when Saarthi is actually showing this record (eligible and switched on). */
  live: boolean;
}

/** The web page's "What drivers will see" tile, plus what is and is never shared. */
export function DriverPreviewCard({ preview, live }: DriverPreviewCardProps) {
  const { colors } = useTheme();
  return (
    <Glass>
      <View style={styles.stack}>
        <AppText variant="kicker">What drivers will see</AppText>
        <View
          style={[styles.preview, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
          accessibilityLabel="Driver preview"
        >
          <View style={styles.text}>
            <AppText variant="heading">{preview.public_name}</AppText>
            <AppText variant="meta">{preview.address}</AppText>
            <AppText variant="meta">{previewMeta(preview)}</AppText>
          </View>
          {previewFuels(preview).map((fuel) => {
            const fresh = freshnessShort(fuel.minutes);
            return (
              <View key={fuel.fuelCode} style={styles.fuel}>
                <AppText variant="body" style={styles.title}>
                  {fuel.name}
                </AppText>
                <View style={styles.fuelState}>
                  <FreshnessDot tone={fresh.tone} />
                  <AppText variant="meta" color="muted" style={styles.shrink}>
                    {`${fuel.stateLabel} · ${fresh.text}`}
                  </AppText>
                </View>
              </View>
            );
          })}
          {live ? null : (
            <Banner message="This is a preview. It is not shown on Saarthi until every condition is met." />
          )}
        </View>

        <TagList title="Shared with Saarthi" icon="check" items={SHARED_WITH_SAARTHI} />
        <TagList title="Never shared" icon="lock" items={NEVER_SHARED} />
        <AppText variant="meta">Discovery numbers from Saarthi are never labelled as sales.</AppText>
      </View>
    </Glass>
  );
}

function TagList({ title, icon, items }: { title: string; icon: IconName; items: readonly string[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.tagSection} accessibilityLabel={`${title}: ${items.join(", ")}`} accessible>
      <AppText variant="kicker">{title}</AppText>
      <View style={styles.tags}>
        {items.map((item) => (
          <View key={item} style={[styles.tag, { backgroundColor: colors.chip, borderColor: colors.chipBorder }]}>
            <Icon name={icon} size={14} color={colors.text} />
            <AppText variant="meta" style={[styles.tagText, { color: colors.text }]}>
              {item}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  preview: { gap: 12, padding: 16, borderRadius: radii.row, borderWidth: 1 },
  text: { gap: 4 },
  title: { fontFamily: fonts.bodySemiBold },
  fuel: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  fuelState: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  tagSection: { gap: 8 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  tagText: { fontFamily: fonts.bodySemiBold, fontSize: 12 },
});
