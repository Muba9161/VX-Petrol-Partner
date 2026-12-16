import { getApiBaseUrl } from "@/lib/api/config";
import { ApiClientError } from "@/lib/api/errors";
import { documentsApi } from "./api";
import { fileProblem, type AllowedMime } from "./documents-model";

/** A file chosen on the phone: a PDF, a photo from the library or a new camera photo. */
export interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
  /** Null when the picker does not report a size; the real size is read before upload. */
  size: number | null;
}

export interface UploadInput {
  outletId: string;
  docId: string;
  file: PickedFile;
  /** YYYY-MM-DD, or null when the document has no expiry. */
  expiresOn: string | null;
}

export interface UploadDeps {
  requestUpload: typeof documentsApi.requestUpload;
  confirmUpload: typeof documentsApi.confirmUpload;
  readFile: (uri: string) => Promise<Blob>;
  put: (url: string, body: Blob, mimeType: string) => Promise<{ ok: boolean }>;
  baseUrl: () => string;
}

const defaultDeps: UploadDeps = {
  requestUpload: documentsApi.requestUpload,
  confirmUpload: documentsApi.confirmUpload,
  readFile: async (uri) => (await fetch(uri)).blob(),
  put: (url, body, mimeType) => fetch(url, { method: "PUT", headers: { "Content-Type": mimeType }, body }),
  baseUrl: getApiBaseUrl,
};

/**
 * File addresses (upload and download) are full links when files are in cloud storage, and server
 * paths on a local development setup. Paths are joined to the backend address.
 */
export function resolveFileUrl(url: string, baseUrl: string): string {
  return /^https?:\/\//i.test(url) ? url : `${baseUrl}${url.startsWith("/") ? "" : "/"}${url}`;
}

function failure(code: string, message: string): ApiClientError {
  return new ApiClientError(0, code, message);
}

/**
 * Same three steps as the web app: ask for an upload address, send the file there, then confirm
 * so the server checks the file and starts verification.
 */
export async function uploadDocument(input: UploadInput, deps: UploadDeps = defaultDeps) {
  const { outletId, docId, file } = input;

  let blob: Blob;
  try {
    blob = await deps.readFile(file.uri);
  } catch {
    throw failure("FILE_UNREADABLE", "Could not read this file. Choose it again.");
  }
  const problem = fileProblem({ mimeType: file.mimeType, size: blob.size });
  if (problem) throw failure("INVALID_FILE", problem);
  const mimeType = file.mimeType as AllowedMime;

  const ticket = await deps.requestUpload(outletId, docId, {
    filename: file.name,
    mimeType,
    byteSize: blob.size,
  });

  // Worked out before sending, so a setup problem is not reported as a dropped connection.
  const uploadUrl = resolveFileUrl(ticket.uploadUrl, deps.baseUrl());
  let sent: { ok: boolean };
  try {
    sent = await deps.put(uploadUrl, blob, mimeType);
  } catch {
    throw failure("NETWORK_ERROR", "Can't reach the server. Check your connection and try again.");
  }
  if (!sent.ok) throw failure("UPLOAD_FAILED", "The file could not be sent. Please try again.");

  return deps.confirmUpload(outletId, docId, {
    storageKey: ticket.storageKey,
    filename: file.name,
    mimeType,
    expiresAt: input.expiresOn ? new Date(`${input.expiresOn}T00:00:00.000Z`).toISOString() : null,
  });
}
