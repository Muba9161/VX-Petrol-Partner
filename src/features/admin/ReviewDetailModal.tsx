"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip, DocStatusChip } from "@/components/ui/Chip";
import { TextArea, TextField } from "@/components/ui/Fields";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { decideAdminReviewApi, type AdminReviewRow } from "@/lib/api/admin.api";
import { ApiClientError } from "@/lib/api/client";
import { getDocumentDownloadUrlApi } from "@/lib/api/portal.api";
import { useApp } from "@/state/AppStore";

export function ReviewDetailModal({
  item,
  onClose,
  onDecided,
}: {
  item: AdminReviewRow;
  onClose: () => void;
  onDecided: () => void;
}) {
  const { toast } = useApp();
  const [notes, setNotes] = useState("");
  const [expiresAt, setExpiresAt] = useState(item.expiresAt ? item.expiresAt.slice(0, 10) : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [openingFile, setOpeningFile] = useState(false);

  const openFile = async () => {
    setOpeningFile(true);
    try {
      const { downloadUrl } = await getDocumentDownloadUrlApi(
        item.documentId,
        item.activeVersion?.id,
      );
      window.open(downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast(
        "Unable to open file",
        err instanceof ApiClientError ? err.message : "Could not generate signed link.",
        "bad",
      );
    } finally {
      setOpeningFile(false);
    }
  };

  const submitDecision = async (
    decision: "approved" | "rejected" | "resubmission_requested",
  ) => {
    setError("");
    if (decision !== "approved" && notes.trim().length < 3) {
      setError("Enter a clear reason for rejection or resubmission.");
      return;
    }

    if (!item.activeVersion?.id) {
      setError("No uploaded document version is available to review.");
      return;
    }

    setBusy(true);
    try {
      await decideAdminReviewApi(item.documentId, {
        versionId: item.activeVersion.id,
        decision,
        notes: notes.trim() || null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      });
      toast(
        decision === "approved" ? "Document approved" : "Document returned to owner",
        `${item.title} · ${item.outletName}`,
      );
      onDecided();
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save review decision.");
    } finally {
      setBusy(false);
    }
  };

  const ocrEntries = Object.entries(item.activeVersion?.ocrExtractedJson ?? {}).filter(
    ([, val]) => val !== null && val !== undefined && val !== "",
  );

  return (
    <Modal title={`Review · ${item.title}`} onClose={onClose} max={640}>
      <div className="stack g14">
        <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <span className="stack" style={{ gap: 2 }}>
            <b>{item.organizationName}</b>
            <span className="meta">
              {item.outletName} ({item.outletCity} · {item.omcBrand}) · {item.entityLegalName} ({item.entityPanMasked})
            </span>
          </span>
          <DocStatusChip status={item.status} />
        </div>

        {item.activeVersion ? (
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="stack" style={{ gap: 2 }}>
              <b style={{ fontSize: 14 }}>
                v{item.activeVersion.versionNumber} · {item.activeVersion.originalFilename}
              </b>
              <span className="meta">
                {(item.activeVersion.byteSize / 1024).toFixed(0)} KB ·{" "}
                {item.activeVersion.ocrConfidence !== null
                  ? `OCR confidence ${Math.round(item.activeVersion.ocrConfidence * 100)}%`
                  : "OCR pending"}
              </span>
            </span>
            <Button small icon="download" onClick={openFile} busy={openingFile}>
              Open file (60s)
            </Button>
          </div>
        ) : null}

        {item.activeVersion && item.activeVersion.mismatchFlags.length > 0 ? (
          <div className="stack g8">
            <span className="kicker">Cross-document mismatch flags</span>
            {item.activeVersion.mismatchFlags.map((flag, idx) => (
              <div
                key={`flag-${idx}`}
                className={flag.severity === "critical" ? "banner banner-r" : "banner banner-a"}
                style={{ padding: "10px 12px", fontSize: 13 }}
              >
                <Icon name="alert" size={16} />
                <span>
                  <b>{flag.field}:</b> {flag.message} ({flag.expectedMasked} vs {flag.extractedMasked})
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {ocrEntries.length > 0 ? (
          <div className="stack g8">
            <span className="kicker">Extracted fields</span>
            <div className="duo" style={{ gap: 10 }}>
              {ocrEntries.map(([key, value]) => (
                <div key={key} className="cell" style={{ padding: 10, gap: 4 }}>
                  <span className="meta" style={{ textTransform: "uppercase", fontSize: 11 }}>
                    {key}
                  </span>
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{String(value)}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <Chip tone="s">No OCR fields extracted yet</Chip>
        )}

        <TextField
          label="Verified expiry date (optional)"
          type="date"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
          disabled={busy}
        />

        <TextArea
          label="Reviewer notes"
          placeholder="Add notes (required if rejecting or requesting resubmission)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          error={error || undefined}
          disabled={busy}
        />

        <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
          <Button
            variant="danger"
            onClick={() => submitDecision("rejected")}
            busy={busy}
          >
            Reject
          </Button>
          <Button
            onClick={() => submitDecision("resubmission_requested")}
            busy={busy}
          >
            Request resubmission
          </Button>
          <Button
            variant="primary"
            icon="check"
            onClick={() => submitDecision("approved")}
            busy={busy}
          >
            Approve
          </Button>
        </div>
      </div>
    </Modal>
  );
}
