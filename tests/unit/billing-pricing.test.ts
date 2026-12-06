import { describe, expect, it } from "vitest";
import {
  calculateInvoiceBreakdown,
  FOUNDING_DISCOUNT_PAISE,
  FOUNDING_OUTLET_PAISE,
  resolveBuyerGstStateCode,
  STANDARD_OUTLET_PAISE,
} from "@/server/billing/pricing";

describe("billing pricing & exact integer GST math", () => {
  it("computes Founding 100 1-outlet intra-state (UP 09) invoice with exact paisa split", () => {
    const res = calculateInvoiceBreakdown({
      outletCount: 1,
      applyFoundingDiscount: true,
      buyerStateCode: "09",
      supplierStateCode: "09",
    });

    expect(res.subtotalPaise).toBe(STANDARD_OUTLET_PAISE);
    expect(res.discountPaise).toBe(FOUNDING_DISCOUNT_PAISE);
    expect(res.taxablePaise).toBe(FOUNDING_OUTLET_PAISE);
    expect(res.totalGstPaise).toBe(13491);
    expect(res.cgstPaise + res.sgstPaise).toBe(res.totalGstPaise);
    expect(res.cgstPaise).toBe(6745);
    expect(res.sgstPaise).toBe(6746);
    expect(res.igstPaise).toBe(0);
    expect(res.totalPaise).toBe(88441);
    expect(res.isIntraState).toBe(true);
  });

  it("computes Founding 100 multi-outlet inter-state (IGST 18%) invoice accurately", () => {
    // 1st outlet = 74950, 2nd & 3rd outlets = 2 * 149900 = 299800 => taxable = 374750
    const res = calculateInvoiceBreakdown({
      outletCount: 3,
      applyFoundingDiscount: true,
      buyerStateCode: "06",
      supplierStateCode: "09",
    });

    expect(res.subtotalPaise).toBe(449700);
    expect(res.discountPaise).toBe(74950);
    expect(res.taxablePaise).toBe(374750);
    expect(res.totalGstPaise).toBe(67455);
    expect(res.igstPaise).toBe(67455);
    expect(res.cgstPaise).toBe(0);
    expect(res.sgstPaise).toBe(0);
    expect(res.totalPaise).toBe(442205);
    expect(res.lineItems).toHaveLength(2);
  });

  it("applies standard rate when Founding cycles are exhausted", () => {
    const res = calculateInvoiceBreakdown({
      outletCount: 2,
      applyFoundingDiscount: false,
      buyerStateCode: null,
      supplierStateCode: "09",
    });

    expect(res.subtotalPaise).toBe(299800);
    expect(res.discountPaise).toBe(0);
    expect(res.taxablePaise).toBe(299800);
    expect(res.igstPaise).toBe(53964);
    expect(res.totalPaise).toBe(353764);
  });

  it("resolves GST state code from GSTIN prefix first, then Indian state name", () => {
    expect(resolveBuyerGstStateCode({ gstin: "09AABCA1234F1Z5", outletState: "Haryana" })).toBe(
      "09",
    );
    expect(resolveBuyerGstStateCode({ gstin: null, outletState: "Uttar Pradesh" })).toBe("09");
    expect(resolveBuyerGstStateCode({ gstin: null, outletState: "Maharashtra" })).toBe("27");
    expect(resolveBuyerGstStateCode({ gstin: null, outletState: null })).toBeNull();
  });
});
