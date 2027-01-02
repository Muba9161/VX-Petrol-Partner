import { z } from "zod";

export const checkoutSchema = z.object({
  outletCount: z
    .number()
    .int()
    .min(1, "At least 1 outlet is required.")
    .max(500, "Maximum 500 outlets per checkout.")
    .optional(),
  claimFoundingOffer: z.boolean().optional(),
});

export const invoiceIdParamSchema = z.string().uuid("Invalid invoice ID.");

export const cashfreeWebhookSchema = z.object({
  event_id: z.string().trim().min(1).max(128).optional(),
  type: z.string().trim().min(1).max(80),
  data: z.object({
    order: z.object({
      order_id: z.string().trim().min(1).max(64),
      order_amount: z.number().optional(),
    }),
    payment: z
      .object({
        cf_payment_id: z.union([z.string(), z.number()]).optional(),
        payment_status: z.string().trim().optional(),
        payment_amount: z.number().optional(),
      })
      .optional(),
  }),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type CashfreeWebhookPayload = z.infer<typeof cashfreeWebhookSchema>;
