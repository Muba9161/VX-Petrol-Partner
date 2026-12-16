import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Banner, Button, Icon, Input, Modal, useToast } from "@/components/ui";
import { errorMessage } from "@/lib/api/errors";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import { asksForExpiry, expiryInput, fileProblem, fileSize, parseExpiry } from "../documents-model";
import { useUploadDocument } from "../hooks/useDocuments";
import { pickDocument, type PickSource } from "../pickers";
import type { OutletDocument } from "../schemas";
import type { PickedFile } from "../upload";

interface UploadSheetProps {
  outletId: string;
  /** The document to upload; the sheet is closed when this is null. */
  doc: OutletDocument | null;
  onClose: () => void;
}

/** Upload or re-upload one document: choose a PDF or photo, add the expiry date, send. */
export function UploadSheet({ outletId, doc, onClose }: UploadSheetProps) {
  // Keep showing the last document while the sheet slides closed.
  const [shown, setShown] = useState(doc);
  if (doc !== null && doc !== shown) setShown(doc);

  return (
    <Modal visible={doc !== null} title={shown ? `Upload ${shown.title}` : "Upload"} onClose={onClose}>
      {shown ? <UploadForm key={shown.id} outletId={outletId} doc={shown} onDone={onClose} /> : null}
    </Modal>
  );
}

function UploadForm({ outletId, doc, onDone }: { outletId: string; doc: OutletDocument; onDone: () => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const upload = useUploadDocument(outletId);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [expiry, setExpiry] = useState(() => expiryInput(doc.expiresAt));
  const [error, setError] = useState<string | null>(null);
  const [expiryError, setExpiryError] = useState<string | undefined>();
  const showExpiry = asksForExpiry(doc.docCode);
  const busy = upload.isPending;

  async function choose(source: PickSource) {
    setError(null);
    try {
      const result = await pickDocument(source);
      if ("denied" in result) return setError(result.denied);
      if ("cancelled" in result) return;
      const problem = fileProblem(result.file);
      if (problem) {
        setFile(null);
        return setError(problem);
      }
      setFile(result.file);
    } catch {
      setError("Could not open the file picker. Please try again.");
    }
  }

  function submit() {
    setError(null);
    if (!file) return setError("Choose a file to upload.");
    const parsed = showExpiry ? parseExpiry(expiry) : { iso: null };
    if ("error" in parsed) return setExpiryError(parsed.error);
    setExpiryError(undefined);

    upload.mutate(
      { docId: doc.id, file, expiresOn: parsed.iso },
      {
        onSuccess: () => {
          toast.show("Document uploaded", `${doc.title} saved and queued for verification.`);
          onDone();
        },
        onError: (problem) => setError(errorMessage(problem, "Upload failed. Please try again.")),
      },
    );
  }

  return (
    <View style={styles.stack}>
      <AppText variant="lead">
        {doc.needsReviewer
          ? "This record is never approved on OCR alone. A reviewer will check it after the file is read."
          : "Smart OCR reads the file, registries confirm the details and a reviewer signs off."}
      </AppText>

      <View style={[styles.chosen, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
        <Icon name={file ? "doc" : "upload"} size={22} color={colors.text} />
        <View style={styles.chosenText}>
          <AppText variant="body" style={styles.chosenName} numberOfLines={1}>
            {file ? file.name : "No file chosen yet"}
          </AppText>
          <AppText variant="meta">
            {file?.size ? fileSize(file.size) : "PDF, JPG, PNG or WebP · up to 5 MB"}
          </AppText>
        </View>
      </View>

      <View style={styles.sources}>
        <Button label="Choose PDF or file" icon="doc" variant="ghost" size="sm" disabled={busy} onPress={() => choose("file")} />
        <View style={styles.row}>
          <View style={styles.half}>
            <Button label="Take photo" icon="camera" variant="ghost" size="sm" disabled={busy} onPress={() => choose("camera")} />
          </View>
          <View style={styles.half}>
            <Button label="From photos" icon="image" variant="ghost" size="sm" disabled={busy} onPress={() => choose("library")} />
          </View>
        </View>
      </View>

      {showExpiry ? (
        <Input
          label="Expiry date (if applicable)"
          placeholder="DD/MM/YYYY"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
          value={expiry}
          onChangeText={(text) => {
            setExpiry(text);
            setExpiryError(undefined);
          }}
          error={expiryError}
        />
      ) : null}

      {error ? <Banner tone="error" message={error} /> : null}

      <Button label={busy ? "Uploading…" : "Upload"} icon="upload" loading={busy} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  chosen: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radii.row,
    borderWidth: 1,
  },
  chosenText: { flex: 1, minWidth: 0, gap: 2 },
  chosenName: { fontFamily: fonts.bodySemiBold },
  sources: { gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  half: { flex: 1 },
});
