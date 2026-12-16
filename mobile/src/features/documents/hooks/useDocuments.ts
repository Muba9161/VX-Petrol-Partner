import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { documentsApi } from "../api";
import { uploadDocument, type UploadInput } from "../upload";

export const documentsKey = (outletId: string | undefined) => ["documents", outletId] as const;
const detailKey = (outletId: string, docId: string) => ["document", outletId, docId] as const;

/** The outlet's checklist. Shared with the Overview, which reads the same list. */
export function useDocuments(outletId: string | undefined, allowed = true) {
  return useQuery({
    queryKey: documentsKey(outletId),
    queryFn: () => documentsApi.list(outletId!),
    enabled: allowed && outletId !== undefined,
  });
}

export function useDocumentDetail(outletId: string, docId: string | null) {
  return useQuery({
    queryKey: detailKey(outletId, docId ?? ""),
    queryFn: () => documentsApi.detail(outletId, docId!),
    enabled: docId !== null,
  });
}

/**
 * Uploads one document. Afterwards the checklist, that document's history and the Saarthi status
 * reload, because a new upload changes verification and so whether the outlet can go live.
 */
export function useUploadDocument(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Omit<UploadInput, "outletId">) => uploadDocument({ ...input, outletId }),
    onSuccess: (_result, input) => {
      void queryClient.invalidateQueries({ queryKey: documentsKey(outletId) });
      void queryClient.invalidateQueries({ queryKey: detailKey(outletId, input.docId) });
      void queryClient.invalidateQueries({ queryKey: ["saarthi-status", outletId] });
    },
  });
}

export function useOpenVersion() {
  return useMutation({
    mutationFn: ({ docId, versionId }: { docId: string; versionId: string }) =>
      documentsApi.downloadLink(docId, versionId),
  });
}
