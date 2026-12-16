import { z } from "zod";
import { api } from "@/lib/api/instance";
import {
  entitySchema,
  outletSchema,
  type BusinessEntity,
  type EntityInput,
  type Outlet,
  type OutletInput,
} from "./schemas";

export type { Outlet } from "./schemas";

const outletPath = (outletId: string) => `/api/v1/outlets/${encodeURIComponent(outletId)}`;

/** The outlets this person can see (the server already limits this to their own). */
export function listOutlets(): Promise<Outlet[]> {
  return api.request("/api/v1/outlets", { schema: z.array(outletSchema) });
}

/** Outlet and business-entity calls behind the Outlets screen. The server checks every role. */
export const outletsApi = {
  create: (input: OutletInput) => api.request("/api/v1/outlets", { body: input, schema: outletSchema }),

  update: (outletId: string, input: Partial<OutletInput>) =>
    api.request(outletPath(outletId), { method: "PATCH", body: input, schema: outletSchema }),

  entities: (): Promise<BusinessEntity[]> =>
    api.request("/api/v1/entities", { schema: z.array(entitySchema) }),

  createEntity: (input: EntityInput) =>
    api.request("/api/v1/entities", { body: input, schema: entitySchema }),
};
