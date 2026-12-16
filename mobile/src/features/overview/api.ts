import { z } from "zod";
import { api } from "@/lib/api/instance";
import {
  billingSummarySchema,
  documentSchema,
  outletVisibilitySchema,
  saarthiStatusSchema,
  teamSchema,
  ticketSchema,
} from "./schemas";

const outletPath = (outletId: string) => `/api/v1/outlets/${encodeURIComponent(outletId)}`;

/** The backend calls behind the Overview. The server checks every role and outlet. */
export const overviewApi = {
  saarthiStatus: (outletId: string) =>
    api.request(`${outletPath(outletId)}/saarthi-status`, { schema: saarthiStatusSchema }),

  setSaarthiVisibility: (outletId: string, visible: boolean) =>
    api.request(outletPath(outletId), {
      method: "PATCH",
      body: { saarthiVisibilityEnabled: visible },
      schema: outletVisibilitySchema,
    }),

  documents: (outletId: string) =>
    api.request(`${outletPath(outletId)}/documents`, { schema: z.array(documentSchema) }),

  tickets: (outletId: string) =>
    api.request(`${outletPath(outletId)}/tickets`, { schema: z.array(ticketSchema) }),

  team: () => api.request("/api/v1/team", { schema: teamSchema }),

  billingSummary: () => api.request("/api/v1/billing/summary", { schema: billingSummarySchema }),
};
