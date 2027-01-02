import type { ApiDocumentDto } from "@/lib/api/portal.api";
import { daysUntil } from "../documents/document-status";

/** The three documents that expire first. */
export const nextRenewals = (documents: ApiDocumentDto[]) =>
  documents
    .flatMap(({ id, title, expiresAt }) => {
      const days = daysUntil(expiresAt);
      return days === null ? [] : [{ id, name: title, days }];
    })
    .sort((a, b) => a.days - b.days)
    .slice(0, 3);
