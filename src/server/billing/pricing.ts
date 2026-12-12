import type { InvoiceLineItem } from "@/db/schema/billing";
import type { BillingPlanCode } from "@/db/schema/enums";
import { getServerEnv } from "@/server/config/env";

export const STANDARD_OUTLET_PAISE = 149900;
export const FOUNDING_OUTLET_PAISE = 74950;
export const FOUNDING_DISCOUNT_PAISE = STANDARD_OUTLET_PAISE - FOUNDING_OUTLET_PAISE;
export const FOUNDING_MAX_CYCLES = 12;
export const FOUNDING_MAX_PLACES = 100;
export const FOUNDING_COUPON_CODE = "FOUNDING100";
export const INVOICE_DUE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export const GST_PERCENT = 18;

export function derivePlanCodeFromInvoice(inv: {
  discountPaise: number;
  couponCode?: string | null;
  lineItemsJson?: InvoiceLineItem[];
}): BillingPlanCode {
  if (
    inv.couponCode === FOUNDING_COUPON_CODE ||
    inv.discountPaise > 0 ||
    inv.lineItemsJson?.some((item) => item.code === "OUTLET_FOUNDING_100")
  ) {
    return "founding_100";
  }
  return "standard";
}

const STATE_NAME_TO_GST_CODE: Record<string, string> = {
  "jammu and kashmir": "01",
  "himachal pradesh": "02",
  punjab: "03",
  chandigarh: "04",
  uttarakhand: "05",
  haryana: "06",
  delhi: "07",
  rajasthan: "08",
  "uttar pradesh": "09",
  bihar: "10",
  sikkim: "11",
  "arunachal pradesh": "12",
  nagaland: "13",
  manipur: "14",
  mizoram: "15",
  tripura: "16",
  meghalaya: "17",
  assam: "18",
  "west bengal": "19",
  jharkhand: "20",
  odisha: "21",
  chhattisgarh: "22",
  "madhya pradesh": "23",
  gujarat: "24",
  "dadra and nagar haveli and daman and diu": "26",
  maharashtra: "27",
  karnataka: "29",
  goa: "30",
  lakshadweep: "31",
  kerala: "32",
  "tamil nadu": "33",
  puducherry: "34",
  "andaman and nicobar islands": "35",
  telangana: "36",
  "andhra pradesh": "37",
  ladakh: "38",
};

export function getSupplierGstStateCode(): string {
  try {
    return getServerEnv().SUPPLIER_GST_STATE_CODE;
  } catch {
    return "09";
  }
}

export function resolveBuyerGstStateCode(params: {
  gstin?: string | null;
  outletState?: string | null;
}): string | null {
  const gstin = params.gstin?.trim();
  if (gstin && /^[0-9]{2}/.test(gstin)) {
    return gstin.slice(0, 2);
  }
  const normalizedState = params.outletState?.trim().toLowerCase();
  if (normalizedState && STATE_NAME_TO_GST_CODE[normalizedState]) {
    return STATE_NAME_TO_GST_CODE[normalizedState]!;
  }
  return null;
}

export interface InvoicePricingBreakdown {
  outletCount: number;
  unitPricePaise: number;
  subtotalPaise: number;
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalGstPaise: number;
  totalPaise: number;
  isIntraState: boolean;
  supplierStateCode: string;
  buyerStateCode: string | null;
  lineItems: InvoiceLineItem[];
}

/**
 * Exact integer-paise pricing & 18% GST calculator.
 * Guarantees cgstPaise + sgstPaise === igstPaise === totalGstPaise.
 */
export function calculateInvoiceBreakdown(params: {
  outletCount: number;
  applyFoundingDiscount: boolean;
  buyerStateCode: string | null;
  supplierStateCode?: string;
}): InvoicePricingBreakdown {
  const { outletCount, applyFoundingDiscount, buyerStateCode } = params;
  if (!Number.isInteger(outletCount) || outletCount < 1) {
    throw new Error("outletCount must be an integer >= 1.");
  }

  const supplierStateCode = params.supplierStateCode ?? getSupplierGstStateCode();
  const subtotalPaise = outletCount * STANDARD_OUTLET_PAISE;
  const discountPaise = applyFoundingDiscount ? FOUNDING_DISCOUNT_PAISE : 0;
  const taxablePaise = subtotalPaise - discountPaise;
  const totalGstPaise = Math.round((taxablePaise * GST_PERCENT) / 100);
  const isIntraState = buyerStateCode !== null && buyerStateCode === supplierStateCode;

  const cgstPaise = isIntraState ? Math.floor(totalGstPaise / 2) : 0;
  const sgstPaise = isIntraState ? totalGstPaise - cgstPaise : 0;
  const igstPaise = isIntraState ? 0 : totalGstPaise;
  const totalPaise = taxablePaise + totalGstPaise;

  const lineItems: InvoiceLineItem[] = [
    {
      code: applyFoundingDiscount ? "OUTLET_FOUNDING_100" : "OUTLET_STANDARD_FIRST",
      description: applyFoundingDiscount
        ? "Petrol Partner monthly plan — First outlet (Founding 100 · 50% off)"
        : "Petrol Partner monthly plan — First outlet",
      quantity: 1,
      unitPricePaise: STANDARD_OUTLET_PAISE,
      discountPaise,
      taxablePaise: STANDARD_OUTLET_PAISE - discountPaise,
    },
  ];

  if (outletCount > 1) {
    const extraCount = outletCount - 1;
    lineItems.push({
      code: "OUTLET_STANDARD_EXTRA",
      description: "Petrol Partner monthly plan — Additional outlets",
      quantity: extraCount,
      unitPricePaise: STANDARD_OUTLET_PAISE,
      discountPaise: 0,
      taxablePaise: extraCount * STANDARD_OUTLET_PAISE,
    });
  }

  return {
    outletCount,
    unitPricePaise: STANDARD_OUTLET_PAISE,
    subtotalPaise,
    discountPaise,
    taxablePaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalGstPaise,
    totalPaise,
    isIntraState,
    supplierStateCode,
    buyerStateCode,
    lineItems,
  };
}
