import { StyleSheet, View } from "react-native";
import { AppText, Banner, Chip, Row } from "@/components/ui";
import { daysLabel, DOCUMENT_CHIP, type DocumentSummary } from "../overview-model";
import { OverviewCard } from "./OverviewCard";
import { VerificationRing } from "./VerificationRing";

/** Verification tile: progress ring, what needs attention, or the next renewal when all is well. */
export function VerificationCard({ summary }: { summary: DocumentSummary }) {
  const { verified, total, needing, renewals } = summary;
  const next = renewals[0];
  const count = needing.length;

  return (
    <OverviewCard kicker="Verification">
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
              <Row
                key={doc.id}
                title={doc.title}
                meta={doc.rejectionReason ?? undefined}
                trailing={<Chip label={chip.label} tone={chip.tone} />}
              />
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
  head: { flexDirection: "row", alignItems: "center", gap: 16 },
  text: { flex: 1, minWidth: 0, gap: 6 },
  list: { gap: 8 },
});
