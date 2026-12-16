import { StyleSheet, View } from "react-native";
import { AppText, Button, Chip, Icon, Surface } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import {
  DOCUMENT_CHIP,
  expiryText,
  needsUpload,
  REQUIREMENT_LABEL,
  uploadLabel,
} from "../documents-model";
import type { OutletDocument } from "../schemas";

interface DocumentRowProps {
  doc: OutletDocument;
  now: Date;
  /** Null when the role cannot upload. */
  onUpload: (() => void) | null;
  onHistory: () => void;
}

/** One checklist entry: name, requirement, current file, status and its actions. */
export function DocumentRow({ doc, now, onUpload, onHistory }: DocumentRowProps) {
  const { colors } = useTheme();
  const chip = DOCUMENT_CHIP[doc.status];
  const flagged = (doc.activeVersion?.mismatchFlags.length ?? 0) > 0;
  const file = doc.activeVersion
    ? `v${doc.activeVersion.versionNumber} · ${doc.activeVersion.originalFilename}`
    : "Not uploaded yet";

  return (
    <Surface>
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: colors.chip, borderColor: colors.chipBorder }]}>
          <Icon name="doc" size={19} color={colors.text} />
        </View>
        <View style={styles.text}>
          <AppText variant="body" style={styles.title}>
            {doc.title}
          </AppText>
          <AppText variant="meta">{`${REQUIREMENT_LABEL[doc.requirementLevel]} · ${file}`}</AppText>
        </View>
        <Chip label={chip.label} tone={chip.tone} />
      </View>

      {doc.rejectionReason ? (
        <AppText variant="meta" style={{ color: colors.error.text }}>
          {doc.rejectionReason}
        </AppText>
      ) : null}
      {flagged ? (
        <AppText variant="meta" style={{ color: colors.attention.text }}>
          Cross-document mismatch flagged for reviewer
        </AppText>
      ) : null}
      {doc.expiresAt ? <AppText variant="meta">{expiryText(doc.expiresAt, now)}</AppText> : null}

      {onUpload || doc.versionCount > 0 ? (
        <View style={styles.actions}>
          {doc.versionCount > 0 ? (
            <View style={styles.action}>
              <Button label={`History (${doc.versionCount})`} variant="ghost" size="sm" onPress={onHistory} />
            </View>
          ) : null}
          {onUpload ? (
            <View style={styles.action}>
              <Button
                label={uploadLabel(doc.status)}
                icon="upload"
                variant={needsUpload(doc.status) ? "primary" : "ghost"}
                size="sm"
                onPress={onUpload}
                accessibilityHint={`Uploads a file for ${doc.title}`}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </Surface>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  icon: {
    width: 38,
    height: 38,
    borderRadius: radii.icon,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 14.5 },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1 },
});
