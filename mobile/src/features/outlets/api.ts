import { z } from "zod";
import { api } from "@/lib/api/instance";

const outletSchema = z.object({
  id: z.string(),
  name: z.string(),
  label: z.string(),
  hours: z.string(),
  isOpen: z.boolean(),
});

export type Outlet = z.infer<typeof outletSchema>;

/** The outlets this person can see (the server already limits this to their own). */
export function listOutlets(): Promise<Outlet[]> {
  return api.request("/api/v1/outlets", { schema: z.array(outletSchema) });
}
