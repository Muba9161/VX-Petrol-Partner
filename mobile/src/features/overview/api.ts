import { api } from "@/lib/api/instance";
import { billingSummarySchema } from "./schemas";

/** The backend calls behind the Overview. The server checks every role and outlet. */
export const overviewApi = {
  billingSummary: () => api.request("/api/v1/billing/summary", { schema: billingSummarySchema }),
};
