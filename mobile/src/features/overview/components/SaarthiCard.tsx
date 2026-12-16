import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText, Chip, Switch } from "@/components/ui";
import { ConditionList } from "@/features/saarthi/components/ConditionList";
import type { SaarthiStatus } from "@/features/saarthi/schemas";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import { conditionsLeft } from "../overview-model";
import { OverviewCard } from "./OverviewCard";

interface SaarthiCardProps {
  status: SaarthiStatus;
  /** Null when the role cannot change visibility; the switch is then not shown. */
  onToggleVisible: ((visible: boolean) => void) | null;
  saving: boolean;
}

/** Saarthi listing tile: eligibility, the six conditions (folded away) and the visibility switch. */
export function SaarthiCard({ status, onToggleVisible, saving }: SaarthiCardProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const met = status.conditions.filter((c) => c.ok).length;
  const left = status.conditions.length - met;

  return (
    <OverviewCard
      kicker="Saarthi listing"
      trailing={
        <Chip label={status.eligible ? "Eligible" : "Not eligible yet"} tone={status.eligible ? "success" : "neutral"} />
      }
    >
      <View style={styles.text}>
        <AppText variant="heading">{status.eligible ? "Live on Saarthi" : "Not visible yet"}</AppText>
        <AppText variant="lead">
          {status.eligible
            ? "All eligibility checks pass. Approved public data is active for Saarthi."
            : conditionsLeft(left)}
        </AppText>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${met} of ${status.conditions.length} conditions met`}
        accessibilityHint={open ? "Hides the conditions" : "Shows the conditions"}
        onPress={() => setOpen((value) => !value)}
        style={[styles.toggle, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
      >
        <AppText variant="body" style={styles.toggleTitle}>
          {`${met} of ${status.conditions.length} conditions met`}
        </AppText>
        <AppText variant="meta" color="link">
          {open ? "Hide" : "Show"}
        </AppText>
      </Pressable>
      {open ? <ConditionList conditions={status.conditions} /> : null}

      <View style={[styles.visibility, { borderTopColor: colors.line }]}>
        <View style={styles.text}>
          <AppText variant="body" style={styles.toggleTitle}>
            Show this outlet on Saarthi
          </AppText>
          <AppText variant="meta">
            {onToggleVisible
              ? "Public fields only. Never documents or staff data."
              : `Currently ${status.visible ? "on" : "off"}. The owner or a manager can change this.`}
          </AppText>
        </View>
        {onToggleVisible ? (
          <Switch
            value={status.visible}
            onValueChange={onToggleVisible}
            label="Show this outlet on Saarthi"
            disabled={saving}
          />
        ) : null}
      </View>
    </OverviewCard>
  );
}

const styles = StyleSheet.create({
  text: { flex: 1, minWidth: 0, gap: 4 },
  toggle: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: radii.row,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  toggleTitle: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  visibility: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 14,
    borderTopWidth: 1,
  },
});
