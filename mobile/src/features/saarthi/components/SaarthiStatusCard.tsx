import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { AppText, Button, Chip, Glass, Switch } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { needsCoordinates, statusLead } from "../saarthi-model";
import type { SaarthiStatus } from "../schemas";
import { ConditionList } from "./ConditionList";

interface SaarthiStatusCardProps {
  status: SaarthiStatus;
  outletLabel: string;
  /** Null when the role cannot change visibility; the switch is then not shown. */
  onToggleVisible: ((visible: boolean) => void) | null;
  saving: boolean;
  /** Which fixes the role can open: Documents and Outlets. */
  links: { documents: boolean; outlets: boolean };
}

/** The web page's Status tile: eligibility, the six conditions, the fixes and the visibility switch. */
export function SaarthiStatusCard({ status, outletLabel, onToggleVisible, saving, links }: SaarthiStatusCardProps) {
  const { colors } = useTheme();
  const showDocuments = !status.eligible && links.documents;
  const showCoordinates = needsCoordinates(status) && links.outlets;

  return (
    <Glass>
      <View style={styles.stack}>
        <View style={styles.top}>
          <AppText variant="kicker">Status</AppText>
          <Chip label={status.eligible ? "Eligible" : "Not eligible yet"} tone={status.eligible ? "success" : "neutral"} />
        </View>
        <View style={styles.text}>
          <AppText variant="heading" accessibilityRole="header">
            {status.eligible ? "Live on Saarthi" : "Not visible yet"}
          </AppText>
          <AppText variant="lead">{statusLead(status, outletLabel)}</AppText>
        </View>

        <ConditionList conditions={status.conditions} />

        {showDocuments || showCoordinates ? (
          <View style={styles.actions}>
            {showDocuments ? (
              <Button label="Finish documents" icon="doc" variant="ghost" onPress={() => router.navigate("/documents")} />
            ) : null}
            {showCoordinates ? (
              <Button label="Add coordinates" icon="pin" variant="ghost" onPress={() => router.navigate("/outlets")} />
            ) : null}
          </View>
        ) : null}

        <View style={[styles.visibility, { borderTopColor: colors.line }]}>
          <View style={styles.text}>
            <AppText variant="body" style={styles.title}>
              Show this outlet on Saarthi
            </AppText>
            <AppText variant="meta">
              {onToggleVisible
                ? "Switch off any time"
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
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  text: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  actions: { gap: 10 },
  visibility: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 14, borderTopWidth: 1 },
});
