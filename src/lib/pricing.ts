/** Pricing facts from the design system (section 15). All amounts are paise integers. */

export const PRICE_PER_OUTLET_PAISE = 149900;
/** Founding 100: 50% off the first outlet for 12 consecutive months. */
export const FOUNDING_PRICE_PAISE = 74950;
/** GST rate shown on invoices. ASSUMED 18% (standard rate for software services); confirm with Sir. */
export const GST_RATE = 0.18;

export function monthlyTotalPaise(outlets: number, founding: boolean): number {
  if (outlets <= 0) return 0;
  const first = founding ? FOUNDING_PRICE_PAISE : PRICE_PER_OUTLET_PAISE;
  return first + (outlets - 1) * PRICE_PER_OUTLET_PAISE;
}

export function withGstPaise(basePaise: number): number {
  return Math.round(basePaise * (1 + GST_RATE));
}

export function gstPaise(basePaise: number): number {
  return withGstPaise(basePaise) - basePaise;
}
