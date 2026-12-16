import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Button, ErrorState, FadeIn, Glass, Skeleton, Tabs, VerificationRing } from "@/components/ui";
import { AttendantLayout } from "@/features/attendant/components/AttendantLayout";
import { OutletGate } from "@/features/attendant/components/OutletGate";
import { useCan } from "@/features/auth/permissions";
import type { Outlet } from "@/features/outlets/api";
import { errorMessage } from "@/lib/api/errors";
import { DocumentRow } from "../components/DocumentRow";
import { HistorySheet } from "../components/HistorySheet";
import { UploadSheet } from "../components/UploadSheet";
import { filterDocuments, summarizeChecklist, type DocumentFilter } from "../documents-model";
import { useDocuments } from "../hooks/useDocuments";
import type { OutletDocument } from "../schemas";

/** The web portal's verification checklist for owners and managers. */
export function DocumentsScreen() {
  return (
    <AttendantLayout
      kicker="Documents"
      title="Verification checklist"
      lead="every document goes from upload to approval, with a reviewer on regulatory and OMC records."
    >
      <OutletGate permission="documents:read">{(outlet) => <DocumentsBody outlet={outlet} />}</OutletGate>
    </AttendantLayout>
  );
}

function DocumentsBody({ outlet }: { outlet: Outlet }) {
  const documents = useDocuments(outlet.id);
  const canUpload = useCan("documents:upload");
  const [filter, setFilter] = useState<DocumentFilter>("all");
  const [uploading, setUploading] = useState<OutletDocument | null>(null);
  const [history, setHistory] = useState<OutletDocument | null>(null);
  const now = useMemo(() => new Date(), []);

  if (documents.isPending) {
    return (
      <View style={styles.stack}>
        <Skeleton height={190} />
        <Skeleton height={110} />
        <Skeleton height={110} />
      </View>
    );
  }
  if (documents.isError) {
    return (
      <ErrorState
        message={errorMessage(documents.error, "Could not load documents.")}
        onRetry={() => documents.refetch()}
      />
    );
  }

  const docs = documents.data;
  const summary = summarizeChecklist(docs);
  const list = filterDocuments(docs, filter);
  const left = summary.mandatoryTotal - summary.mandatoryVerified;

  return (
    <View style={styles.stack}>
      <Glass>
        <View style={styles.progress}>
          <AppText variant="kicker">Mandatory progress</AppText>
          <VerificationRing verified={summary.mandatoryVerified} total={summary.mandatoryTotal} />
          <AppText variant="lead" style={styles.centered}>
            {summary.mandatoryTotal > 0 && left === 0
              ? "All mandatory documents verified."
              : `${left} mandatory ${left === 1 ? "document" : "documents"} still to finish.`}
          </AppText>
        </View>
      </Glass>

      <Tabs
        options={[
          { value: "all", label: `All ${summary.counts.all}` },
          { value: "attention", label: `Attention ${summary.counts.attention}` },
          { value: "verified", label: `Verified ${summary.counts.verified}` },
        ]}
        value={filter}
        onChange={setFilter}
      />

      <FadeIn key={filter}>
        {list.length === 0 ? (
          <Glass>
            <View style={styles.empty}>
              <AppText variant="heading" style={styles.centered}>
                Nothing in this view
              </AppText>
              <AppText variant="lead" style={styles.centered}>
                {filter === "attention" ? "No required documents need attention." : "No documents match this filter."}
              </AppText>
              <Button label="Show all documents" variant="ghost" onPress={() => setFilter("all")} />
            </View>
          </Glass>
        ) : (
          <View style={styles.list}>
            {list.map((doc) => (
              <DocumentRow
                key={doc.id}
                doc={doc}
                now={now}
                onUpload={canUpload ? () => setUploading(doc) : null}
                onHistory={() => setHistory(doc)}
              />
            ))}
          </View>
        )}
      </FadeIn>

      <AppText variant="meta" style={styles.centered}>
        OMC, PESO, Legal Metrology, Fire NOC and PCB records are never approved on OCR alone.
      </AppText>

      <UploadSheet outletId={outlet.id} doc={uploading} onClose={() => setUploading(null)} />
      <HistorySheet outletId={outlet.id} doc={history} onClose={() => setHistory(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  progress: { alignItems: "center", gap: 12 },
  centered: { textAlign: "center" },
  list: { gap: 10 },
  empty: { alignItems: "center", gap: 10 },
});
