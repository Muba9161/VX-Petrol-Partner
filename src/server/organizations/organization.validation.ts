import { z } from "zod";

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, "Enter an organization name.").max(160),
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2, "Enter an organization name.").max(160),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
