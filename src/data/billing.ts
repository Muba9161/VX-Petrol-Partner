import type { Invoice } from "@/types/domain";
import { monthlyTotalPaise } from "@/lib/pricing";

/** Sample account: two outlets with the founding offer on the first. */
const TWO_OUTLETS_FOUNDING = monthlyTotalPaise(2, true);

export const INVOICES: Invoice[] = [
  { id: "i1", number: "PP-2026-0012", period: "December 2026", issued: "1 December 2026", basePaise: TWO_OUTLETS_FOUNDING, status: "Due" },
  { id: "i2", number: "PP-2026-0011", period: "November 2026", issued: "1 November 2026", basePaise: TWO_OUTLETS_FOUNDING, status: "Paid" },
  { id: "i3", number: "PP-2026-0010", period: "October 2026", issued: "1 October 2026", basePaise: TWO_OUTLETS_FOUNDING, status: "Paid" },
];
