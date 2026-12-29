import { inr } from "@/lib/format";
import { FOUNDING_MAX_CYCLES, FOUNDING_OUTLET_PAISE, STANDARD_OUTLET_PAISE } from "@/server/billing/pricing";

/** What Eendhan costs, from the amounts the billing charges. Only for server components. */
export const PRICES = {
  perOutlet: inr(STANDARD_OUTLET_PAISE),
  foundingPercentOff: Math.round((1 - FOUNDING_OUTLET_PAISE / STANDARD_OUTLET_PAISE) * 100),
  foundingMonths: FOUNDING_MAX_CYCLES,
} as const;
