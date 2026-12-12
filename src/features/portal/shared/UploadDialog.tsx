"use client";

import { useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Fields";
import { Icon } from "@/components/ui/Icon";
import { ApiClientError } from "@/lib/api/client";
import {
  confirmDocumentUploadApi,
  requestDocumentUploadUrlApi,
} from "@/lib/api/portal.api";
import { useApp } from "@/state/AppStore";

const MAX_MB = 5;
const OK_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
type AllowedMime = (typeof OK_TYPES)[number];

const RENEWABLE_CODES = new Set([
  "OMC_DEALERSHIP_LOI",
  "PESO_EXPLOSIVE_LICENCE",
  "LEGAL_METROLOGY_CERT",
  "FIRE_SAFETY_NOC",
  "STATE_PCB_CONSENT",
]);

export interface UploadTargetDoc {
  id: string;
  outletId: string;
  docCode?: string;
  title?: string;
  name?: string;
  needsReviewer: boolean;
  expiresAt?: string | null;
}

/** Upload (or re-upload) one document via private S3 presigned URL. */
export function UploadDialog({
  doc,
  onClose,
  onUploaded,
}: {
  doc: UploadTargetDoc;
  onClose: () => void;
  onUploaded?: () => void;
}) {
  const { dispatch, toast } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [expiresAt, setExpiresAt] = useState<string>(
    doc.expiresAt ? doc.expiresAt.slice(0, 10) : "",
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const label = doc.title ?? doc.name ?? "document";
  const showExpiry = !doc.docCode || RENEWABLE_CODES.has(doc.docCode);

  const pick = (f: File | undefined) => {
    setError("");
    if (!f) return setFile(null);
    if (!OK_TYPES.includes(f.type as AllowedMime)) {
      setFile(null);
      return setError("Use a PDF, JPG, PNG or WebP file.");
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setFile(null);
      return setError(`The file is larger than ${MAX_MB} MB. Upload a smaller copy.`);
    }
    setFile(f);
  };

  const submit = async () => {
    if (!file) return setError("Choose a file to upload.");
    setError("");

    // Fallback for legacy unmigrated store views
    if (!doc.docCode) {
      dispatch({ type: "uploadDoc", id: doc.id, fileName: file.name });
      toast("Document uploaded", `${label} is being read now.`);
      onClose();
      return;
    }

    setBusy(true);
    try {
      const mimeType = file.type as AllowedMime;
      const { uploadUrl, storageKey } = await requestDocumentUploadUrlApi(doc.outletId, doc.id, {
        filename: file.name,
        mimeType,
        byteSize: file.size,
      });

      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": mimeType },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error("Could not upload file to storage. Check bucket CORS or try again.");
      }

      await confirmDocumentUploadApi(doc.outletId, doc.id, {
        storageKey,
        filename: file.name,
        mimeType,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      });

      toast("Document uploaded", `${label} saved and queued for verification.`);
      onUploaded?.();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Upload failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Upload ${label}`} onClose={onClose}>
      <p className="lead lead-sm">
        {doc.needsReviewer
          ? "This record is never approved on OCR alone. A reviewer will check it after the file is read."
          : "Smart OCR reads the file, registries confirm the details and a reviewer signs off."}
      </p>
      <button
        type="button"
        className="state"
        style={{ cursor: "pointer", background: "var(--surface)", color: "inherit" }}
        onClick={() => input.current?.click()}
        disabled={busy}
      >
        <span className="ibox">
          <Icon name="upload" size={22} />
        </span>
        <span style={{ fontWeight: 600 }}>{file ? file.name : "Choose a file"}</span>
        <span className="meta">
          {file
            ? `${(file.size / 1024).toFixed(0)} KB`
            : `PDF, JPG, PNG or WebP · up to ${MAX_MB} MB`}
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        className="sr-only"
        tabIndex={-1}
        aria-label={`File for ${label}`}
        onChange={(e) => pick(e.target.files?.[0])}
      />
      {showExpiry ? (
        <TextField
          label="Expiry date (if applicable)"
          type="date"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
          disabled={busy}
        />
      ) : null}
      {error ? (
        <span className="errtext" role="alert">
          {error}
        </span>
      ) : null}
      <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
        <Button onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button variant="primary" icon="upload" onClick={submit} busy={busy}>
          {busy ? "Uploading…" : "Upload"}
        </Button>
      </div>
    </Modal>
  );
}
