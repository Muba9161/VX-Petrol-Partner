"use client";

import { useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useApp } from "@/state/AppStore";
import type { OutletDocument } from "@/types/domain";

const MAX_MB = 5;
const OK_TYPES = ["application/pdf", "image/jpeg", "image/png"];

/** Upload (or re-upload) one document. Starts the verification stages on submit. */
export function UploadDialog({ doc, onClose }: { doc: OutletDocument; onClose: () => void }) {
  const { dispatch, toast } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const pick = (f: File | undefined) => {
    setError("");
    if (!f) return setFile(null);
    if (!OK_TYPES.includes(f.type)) { setFile(null); return setError("Use a PDF, JPG or PNG file."); }
    if (f.size > MAX_MB * 1024 * 1024) { setFile(null); return setError(`The file is larger than ${MAX_MB} MB. Upload a smaller copy.`); }
    setFile(f);
  };

  const submit = () => {
    if (!file) return setError("Choose a file to upload.");
    dispatch({ type: "uploadDoc", id: doc.id, fileName: file.name });
    toast("Document uploaded", `${doc.name} is being read now.`);
    onClose();
  };

  return (
    <Modal title={`Upload ${doc.name}`} onClose={onClose}>
      <p className="lead lead-sm">
        {doc.needsReviewer
          ? "This record is never approved on OCR alone. A reviewer will check it after the file is read."
          : "Smart OCR reads the file, registries confirm the details and a reviewer signs off."}
      </p>
      <button type="button" className="state" style={{ cursor: "pointer", background: "var(--surface)", color: "inherit" }} onClick={() => input.current?.click()}>
        <span className="ibox"><Icon name="upload" size={22} /></span>
        <span style={{ fontWeight: 600 }}>{file ? file.name : "Choose a file"}</span>
        <span className="meta">{file ? `${(file.size / 1024).toFixed(0)} KB` : `PDF, JPG or PNG · up to ${MAX_MB} MB`}</span>
      </button>
      <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" tabIndex={-1} aria-label={`File for ${doc.name}`} onChange={(e) => pick(e.target.files?.[0])} />
      {error ? <span className="errtext" role="alert">{error}</span> : null}
      <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" icon="upload" onClick={submit}>Upload</Button>
      </div>
    </Modal>
  );
}
