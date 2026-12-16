import { StyleSheet, View } from "react-native";
import { AppText, Button, Chip, Glass, Icon, ProgressBar, Switch } from "@/components/ui";
import { useDocuments } from "@/features/documents/hooks/useDocuments";
import { useSaarthiStatus } from "@/features/overview/hooks/useOverview";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import { FUEL_NAMES } from "../fuels";
import { hoursTag } from "../outlet-form";
import type { BusinessEntity, Outlet } from "../schemas";

export interface OutletCardAccess {
  documents: boolean;
  availability: boolean;
  /** Edit the outlet and mark it open or closed. */
  write: boolean;
}

interface OutletCardProps {
  outlet: Outlet;
  /** Null when the role cannot see business entities. */
  entity: BusinessEntity | null;
  /** Null when the role cannot see the team. */
  staff: number | null;
  access: OutletCardAccess;
  onToggleOpen: (isOpen: boolean) => void;
  onEdit: () => void;
  onOpenDocuments: () => void;
  onOpenAvailability: () => void;
  onMakeActive: () => void;
}

/** One outlet: where it is, whether it is live and open, its documents, fuels and actions. */
export function OutletCard(props: OutletCardProps) {
  const { outlet, entity, staff, access } = props;
  const { colors } = useTheme();
  const tags = [
    outlet.omcBrand,
    ...outlet.fuels.map((fuel) => FUEL_NAMES[fuel]),
    `${outlet.city}, ${outlet.state} · ${outlet.pincode}`,
    hoursTag(outlet.hours),
    ...(staff !== null ? [`${staff} staff`] : []),
  ];

  return (
    <Glass>
      <View style={styles.stack}>
        <View style={styles.top}>
          <View style={styles.text}>
            <AppText variant="heading">{outlet.name}</AppText>
            <View style={styles.address}>
              <Icon name="pin" size={14} color={colors.muted} />
              <AppText variant="meta" style={styles.flex}>
                {outlet.address}
              </AppText>
            </View>
            {entity ? <AppText variant="meta">{`${entity.legalName} (${entity.panMasked})`}</AppText> : null}
          </View>
          <View style={styles.chips}>
            <LiveChip outletId={outlet.id} />
            <Chip label={outlet.isOpen ? "Open" : "Closed"} tone={outlet.isOpen ? "success" : "attention"} />
          </View>
        </View>

        {access.documents ? <DocumentProgress outletId={outlet.id} /> : null}

        <View style={styles.tags} accessibilityLabel="Fuel types and details">
          {tags.map((tag) => (
            <View key={tag} style={[styles.tag, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
              <AppText variant="meta">{tag}</AppText>
            </View>
          ))}
        </View>

        {access.write ? (
          <View style={[styles.openRow, { borderTopColor: colors.line }]}>
            <AppText variant="meta" style={styles.flex}>
              Outlet currently open
            </AppText>
            <Switch value={outlet.isOpen} onValueChange={props.onToggleOpen} label={`Mark ${outlet.label} as open`} />
          </View>
        ) : null}

        <View style={styles.actions}>
          {access.documents ? (
            <Button label="Documents" variant="ghost" size="sm" onPress={props.onOpenDocuments} />
          ) : null}
          {access.availability ? (
            <Button label="Availability" variant="ghost" size="sm" onPress={props.onOpenAvailability} />
          ) : null}
          {access.write ? <Button label="Edit" icon="edit" variant="ghost" size="sm" onPress={props.onEdit} /> : null}
          <Button label="Make active" variant="ghost" size="sm" onPress={props.onMakeActive} />
        </View>
      </View>
    </Glass>
  );
}

/** "Live on Saarthi" only once the server says so; nothing while it is still checking. */
function LiveChip({ outletId }: { outletId: string }) {
  const status = useSaarthiStatus(outletId);
  if (!status.data) return null;
  return status.data.eligible ? (
    <Chip label="Live on Saarthi" tone="success" />
  ) : (
    <Chip label="Not live yet" tone="neutral" />
  );
}

function DocumentProgress({ outletId }: { outletId: string }) {
  const documents = useDocuments(outletId);
  if (!documents.data) return null;
  const total = documents.data.length;
  const verified = documents.data.filter((d) => d.status === "verified").length;
  return (
    <View style={styles.progress}>
      <View style={styles.progressRow}>
        <AppText variant="meta">Documents verified</AppText>
        <AppText variant="meta" color="strong" style={styles.strong}>
          {`${verified} of ${total}`}
        </AppText>
      </View>
      <ProgressBar
        percent={total ? (verified / total) * 100 : 0}
        complete={total > 0 && verified === total}
        label="Documents verified"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  text: { flex: 1, minWidth: 0, gap: 6 },
  address: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  flex: { flex: 1 },
  chips: { alignItems: "flex-end", gap: 6 },
  progress: { gap: 8 },
  progressRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  strong: { fontFamily: fonts.bodySemiBold },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: { borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 5 },
  openRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
