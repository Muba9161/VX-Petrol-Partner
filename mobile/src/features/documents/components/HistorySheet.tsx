import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { AppText, Banner, Button, Chip, Modal, Skeleton, Surface, useToast } from "@/components/ui";
import { errorMessage } from "@/lib/api/errors";
import { getApiBaseUrl } from "@/lib/api/config";
import { formatDate } from "@/lib/format";
import { fonts } from "@/theme/tokens";
import { DECISION_LABEL, DOCUMENT_CHIP, fileSize, REQUIREMENT_LABEL } from "../documents-model";
import { useDocumentDetail, useOpenVersion } from "../hooks/useDocuments";
import type { DocumentDetail, DocumentVersion, OutletDocument } from "../schemas";
import { resolveFileUrl } from "../upload";

interface HistorySheetProps {
  outletId: string;
  /** The document whose history to show; the sheet is closed when this is null. */
  doc: OutletDocument | null;
  onClose: () => void;
}

/** Every uploaded version of one document, any mismatch flags and the reviewer's decisions. */
export function HistorySheet({ outletId, doc, onClose }: HistorySheetProps) {
  // Keep showing the last document while the sheet slides closed.
  const [shown, setShown] = useState(doc);
  if (doc !== null && doc !== shown) setShown(doc);
  const detail = useDocumentDetail(outletId, shown?.id ?? null);

  return (
    <Modal visible={doc !== null} title={shown?.title ?? "History"} onClose={onClose}>
      {detail.isPending ? (
        <View style={styles.stack}>
          <Skeleton height={56} />
          <Skeleton height={56} />
        </View>
      ) : detail.isError ? (
        <View style={styles.stack}>
          <Banner tone="error" message={errorMessage(detail.error, "Could not load document history.")} />
          <Button label="Try again" variant="ghost" size="sm" icon="refresh" onPress={() => detail.refetch()} />
        </View>
      ) : (
        <HistoryBody detail={detail.data} />
      )}
    </Modal>
  );
}

function HistoryBody({ detail }: { detail: DocumentDetail }) {
  const { document, versions, reviews } = detail;
  const chip = DOCUMENT_CHIP[document.status];
  return (
    <View style={styles.stack}>
      <View style={styles.chips}>
        <Chip label={REQUIREMENT_LABEL[document.requirementLevel]} />
        {document.needsReviewer ? <Chip label="Reviewer sign-off required" tone="attention" /> : null}
        <Chip label={chip.label} tone={chip.tone} />
      </View>
      {document.rejectionReason ? <Banner tone="error" message={document.rejectionReason} /> : null}

      <AppText variant="kicker">Uploaded versions</AppText>
      {versions.length === 0 ? (
        <AppText variant="lead">No file uploaded yet.</AppText>
      ) : (
        versions.map((version) => <VersionCell key={version.id} docId={document.id} version={version} />)
      )}

      {reviews.length > 0 ? (
        <>
          <AppText variant="kicker">Reviewer log</AppText>
          {reviews.map((review) => (
            <Surface key={review.id}>
              <AppText variant="body" style={styles.strong}>
                {`${DECISION_LABEL[review.decision]} · by ${review.reviewerName}`}
              </AppText>
              {review.notes ? <AppText variant="meta">{review.notes}</AppText> : null}
              <AppText variant="meta">{formatDate(new Date(review.createdAt))}</AppText>
            </Surface>
          ))}
        </>
      ) : null}
    </View>
  );
}

function VersionCell({ docId, version }: { docId: string; version: DocumentVersion }) {
  const toast = useToast();
  const open = useOpenVersion();

  function view() {
    open.mutate(
      { docId, versionId: version.id },
      {
        onSuccess: ({ downloadUrl }) => {
          Linking.openURL(resolveFileUrl(downloadUrl, getApiBaseUrl())).catch(() =>
            toast.show("Could not open the file", "No app on this phone can open it.", "error"),
          );
        },
        onError: (error) =>
          toast.show("Download failed", errorMessage(error, "Could not open the file."), "error"),
      },
    );
  }

  return (
    <Surface>
      <AppText variant="body" style={styles.strong} numberOfLines={2}>
        {`v${version.versionNumber} · ${version.originalFilename}`}
      </AppText>
      <AppText variant="meta">
        {`${fileSize(version.byteSize)} · ${formatDate(new Date(version.createdAt))}`}
      </AppText>
      {version.mismatchFlags.map((flag, index) => (
        <Banner
          key={`${version.id}-${index}`}
          tone={flag.severity === "critical" ? "error" : "attention"}
          message={`${flag.field}: ${flag.message} (${flag.expectedMasked} vs ${flag.extractedMasked})`}
        />
      ))}
      <Button label="View file" icon="download" variant="ghost" size="sm" loading={open.isPending} onPress={view} />
    </Surface>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  strong: { fontFamily: fonts.bodySemiBold, fontSize: 14.5 },
});
