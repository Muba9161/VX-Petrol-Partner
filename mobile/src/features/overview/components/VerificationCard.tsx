import { Pressable, StyleSheet, View } from "react-native";
import { AppText, Banner, Button, Chip, Icon, Surface, VerificationRing } from "@/components/ui";
import { DOCUMENT_CHIP, needsUpload } from "@/features/documents/documents-model";
import type { OutletDocument } from "@/features/documents/schemas";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, MIN_TOUCH } from "@/theme/tokens";
import { daysLabel, type DocumentSummary } from "../overview-model";
import { OverviewCard } from "./OverviewCard";

interface VerificationCardProps {
  summary: DocumentSummary;
  onOpenChecklist: () => void;
  /** Null when the role cannot upload. */
  onUpload: ((doc: OutletDocument) => void) | null;
}

/** Verification tile: progress ring, what needs attention, or the next renewal when all is well. */
export function VerificationCard({ summary, onOpenChecklist, onUpload }: VerificationCardProps) {
  const { colors } = useTheme();
  const { verified, total, needing, renewals } = summary;
  const next = renewals[0];
  const count = needing.length;

  return (
    <OverviewCard
      kicker="Verification"
      trailing={
        <Pressable accessibilityRole="button" onPress={onOpenChecklist} style={styles.link}>
          <AppText variant="meta" color="link" style={styles.linkText}>
            Open checklist
          </AppText>
          <Icon name="arrow" size={14} color={colors.link} />
        </Pressable>
      }
    >
      <View style={styles.head}>
        <VerificationRing verified={verified} total={total} />
        <View style={styles.text}>
          <AppText variant="heading">
            {count === 0
              ? "All documents verified"
              : `${count} ${count === 1 ? "document needs" : "documents need"} attention`}
          </AppText>
          <AppText variant="lead">
            {count === 0
              ? "Nothing needs you right now. Renewal reminders go out well before anything expires."
              : "A reviewer is checking some records. Others may need a clearer copy from you."}
          </AppText>
        </View>
      </View>
      {count > 0 ? (
        <View style={styles.list}>
          {needing.slice(0, 3).map((doc) => {
            const chip = DOCUMENT_CHIP[doc.status];
            return (
              <Surface key={doc.id}>
                <View style={styles.row}>
                  <View style={styles.text}>
                    <AppText variant="body" style={styles.title}>
                      {doc.title}
                    </AppText>
                    {doc.rejectionReason ? <AppText variant="meta">{doc.rejectionReason}</AppText> : null}
                  </View>
                  <Chip label={chip.label} tone={chip.tone} />
                </View>
                {onUpload && needsUpload(doc.status) ? (
                  <Button label="Upload" icon="upload" size="sm" onPress={() => onUpload(doc)} />
                ) : null}
              </Surface>
            );
          })}
        </View>
      ) : next ? (
        <Banner
          tone="success"
          message={`Next renewal: ${next.title} ${next.days === 0 ? "today" : `in ${daysLabel(next.days)}`}. Reminders are on.`}
        />
      ) : null}
    </OverviewCard>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: MIN_TOUCH },
  linkText: { fontFamily: fonts.bodySemiBold },
  head: { flexDirection: "row", alignItems: "center", gap: 16 },
  text: { flex: 1, minWidth: 0, gap: 4 },
  list: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 14.5 },
});
