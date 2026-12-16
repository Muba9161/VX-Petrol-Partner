import { z } from "zod";
import { api } from "@/lib/api/instance";
import { billingSummarySchema, ticketSchema } from "./schemas";

const outletPath = (outletId: string) => `/api/v1/outlets/${encodeURIComponent(outletId)}`;

/** The backend calls behind the Overview. The server checks every role and outlet. */
export const overviewApi = {
  tickets: (outletId: string) =>
    api.request(`${outletPath(outletId)}/tickets`, { schema: z.array(ticketSchema) }),

  billingSummary: () => api.request("/api/v1/billing/summary", { schema: billingSummarySchema }),
};
