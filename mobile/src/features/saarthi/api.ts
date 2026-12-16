import { api } from "@/lib/api/instance";
import { outletVisibilitySchema, saarthiStatusSchema } from "./schemas";

const outletPath = (outletId: string) => `/api/v1/outlets/${encodeURIComponent(outletId)}`;

/** The backend calls behind the Saarthi listing. The server checks every role and outlet. */
export const saarthiApi = {
  status: (outletId: string) =>
    api.request(`${outletPath(outletId)}/saarthi-status`, { schema: saarthiStatusSchema }),

  setVisibility: (outletId: string, visible: boolean) =>
    api.request(outletPath(outletId), {
      method: "PATCH",
      body: { saarthiVisibilityEnabled: visible },
      schema: outletVisibilitySchema,
    }),
};
