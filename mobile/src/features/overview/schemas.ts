import { z } from "zod";

/** Only the fields the Overview reads; extra fields from the server are ignored. */

export const billingSummarySchema = z.object({
  subscription: z.object({ status: z.string() }).nullable(),
  invoices: z.array(
    z.object({
      id: z.string(),
      status: z.enum(["draft", "issued", "paid", "void"]),
      totalPaise: z.number().int(),
    }),
  ),
});

export type BillingSummary = z.infer<typeof billingSummarySchema>;
