import { z } from "zod";
import { membershipRoleEnum } from "@/db/schema/enums";
import { indianMobileInputSchema } from "@/server/auth/auth.validation";

export const inviteStaffSchema = z.object({
  name: z.string().trim().min(2, "Enter the staff member's name.").max(120),
  mobile: indianMobileInputSchema,
  role: z.enum(membershipRoleEnum.enumValues),
  outletId: z.string().uuid("Select a valid outlet.").nullable().optional(),
});

export const updateMembershipSchema = z
  .object({
    role: z.enum(membershipRoleEnum.enumValues).optional(),
    status: z.enum(["active", "deactivated"]).optional(),
  })
  .refine((d) => d.role !== undefined || d.status !== undefined, {
    message: "Provide a role or status to update.",
  });

export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;
export type UpdateMembershipInput = z.infer<typeof updateMembershipSchema>;
