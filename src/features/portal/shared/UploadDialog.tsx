"use client";

import { useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useAppActions } from "@/state/AppStore";
import type { OutletDocument } from "@/types/domain";

const MAX_MB = 5;
const OK_TYPES = ["application/pdf", "image/jpeg", "image/png"];

/** Checks type and size on the client. The server must check again once uploads are real. */
function fileError(f: File): string | null {
  if (!OK_TYPES.includes(f.type)) return "Use a PDF, JPG or PNG file.";
  if (f.size > MAX_MB * 1024 * 1024) return `The file is larger than ${MAX_MB} MB. Upload a smaller copy.`;
  return null;
}

/** Upload (or re-upload) one document. Starts the verification stages on submit. */
export function UploadDialog({ doc, onClose }: { doc: OutletDocument; onClose: () => void }) {
  const { dispatch, toast } = useAppActions();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const pick = (f: File | undefined) => {
    const problem = f ? fileError(f) : null;
    setError(problem ?? "");
    setFile(f && !problem ? f : null);
  };

  const submit = (close: () => void) => {
    if (!file) return setError("Choose a file to upload.");
    dispatch({ type: "uploadDoc", id: doc.id, fileName: file.name });
    toast("Document uploaded", `${doc.name} is being read now.`);
    close();
  };

  return (
    <Modal title={`Upload ${doc.name}`} onClose={onClose}>
      {({ close }) => (
        <>
          <p className="lead lead-sm">
            {doc.needsReviewer
              ? "This record is never approved on OCR alone. A reviewer will check it after the file is read."
              : "Smart OCR reads the file, registries confirm the details and a reviewer signs off."}
          </p>
          <button type="button" className="state cursor-pointer bg-surface text-inherit" onClick={() => input.current?.click()}>
            <span className="ibox"><Icon name="upload" size={22} /></span>
            <span className="font-semibold">{file ? file.name : "Choose a file"}</span>
            <span className="meta">{file ? `${(file.size / 1024).toFixed(0)} KB` : `PDF, JPG or PNG · up to ${MAX_MB} MB`}</span>
          </button>
          <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" tabIndex={-1} aria-label={`File for ${doc.name}`} onChange={(e) => pick(e.target.files?.[0])} />
          {error ? <span className="errtext" role="alert">{error}</span> : null}
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button onClick={close}>Cancel</Button>
            <Button variant="primary" icon="upload" onClick={() => submit(close)}>Upload</Button>
          </div>
        </>
      )}
    </Modal>
  );
}
