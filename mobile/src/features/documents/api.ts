import { z } from "zod";
import { api } from "@/lib/api/instance";
import type { AllowedMime } from "./documents-model";
import {
  confirmedUploadSchema,
  documentDetailSchema,
  documentSchema,
  downloadLinkSchema,
  uploadTicketSchema,
} from "./schemas";

const docPath = (outletId: string, docId: string) =>
  `/api/v1/outlets/${encodeURIComponent(outletId)}/documents/${encodeURIComponent(docId)}`;

/** The backend calls behind the Documents screen. The server checks every role and outlet. */
export const documentsApi = {
  list: (outletId: string) =>
    api.request(`/api/v1/outlets/${encodeURIComponent(outletId)}/documents`, {
      schema: z.array(documentSchema),
    }),

  detail: (outletId: string, docId: string) =>
    api.request(docPath(outletId, docId), { schema: documentDetailSchema }),

  /** Step 1 of an upload: a short-lived address to send the file to. */
  requestUpload: (
    outletId: string,
    docId: string,
    file: { filename: string; mimeType: AllowedMime; byteSize: number },
  ) => api.request(`${docPath(outletId, docId)}/upload-url`, { body: file, schema: uploadTicketSchema }),

  /** Step 3: tells the server the file is in place so it can check it and start verification. */
  confirmUpload: (
    outletId: string,
    docId: string,
    input: { storageKey: string; filename: string; mimeType: AllowedMime; expiresAt: string | null },
  ) =>
    api.request(`${docPath(outletId, docId)}/confirm-upload`, { body: input, schema: confirmedUploadSchema }),

  downloadLink: (docId: string, versionId: string) =>
    api.request(
      `/api/v1/documents/${encodeURIComponent(docId)}/download-url?versionId=${encodeURIComponent(versionId)}`,
      { schema: downloadLinkSchema },
    ),
};
