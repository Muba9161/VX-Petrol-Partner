import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getPaymentGatewayAdapter,
  getPaymentGatewayProvider,
  isRealCashfreeCredential,
} from "@/server/billing/gateway.adapter";
import { resetServerEnvCache } from "@/server/config/env";
import { ServiceUnavailableError } from "@/server/lib/http";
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

  it("falls back to MockBillingAdapter for placeholder or missing Cashfree keys", () => {
    expect(isRealCashfreeCredential(undefined)).toBe(false);
    expect(isRealCashfreeCredential("")).toBe(false);
    expect(isRealCashfreeCredential("replace-with-client-id")).toBe(false);
    expect(isRealCashfreeCredential("your-cashfree-key")).toBe(false);
    expect(isRealCashfreeCredential("sandbox-placeholder")).toBe(false);
    expect(isRealCashfreeCredential("CF12345REALKEY")).toBe(true);

    const prevId = process.env.CASHFREE_CLIENT_ID;
    const prevSecret = process.env.CASHFREE_CLIENT_SECRET;
    process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test";
    process.env.REDIS_URL = "redis://localhost:6379";
    process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-chars-long";
    process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
    process.env.CASHFREE_CLIENT_ID = "sandbox-placeholder-id";
    process.env.CASHFREE_CLIENT_SECRET = "sandbox-placeholder-sec";
    resetServerEnvCache();

    expect(getPaymentGatewayAdapter().provider).toBe("mock");

    if (prevId === undefined) delete process.env.CASHFREE_CLIENT_ID;
    else process.env.CASHFREE_CLIENT_ID = prevId;
    if (prevSecret === undefined) delete process.env.CASHFREE_CLIENT_SECRET;
    else process.env.CASHFREE_CLIENT_SECRET = prevSecret;
    resetServerEnvCache();
  });
});

describe("payment gateway selection in production", () => {
  function stubProductionEnv(cashfree: { clientId: string; clientSecret: string }) {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/test");
    vi.stubEnv("REDIS_URL", "redis://localhost:6379");
    vi.stubEnv("JWT_SECRET", "test-jwt-secret-key-at-least-32-chars-long");
    vi.stubEnv("OTP_PEPPER", "test-otp-pepper-at-least-16-chars");
    vi.stubEnv("CASHFREE_CLIENT_ID", cashfree.clientId);
    vi.stubEnv("CASHFREE_CLIENT_SECRET", cashfree.clientSecret);
    resetServerEnvCache();
  }

  afterEach(() => {
    vi.unstubAllEnvs();
    resetServerEnvCache();
  });

  it("refuses the mock gateway when Cashfree keys are placeholders, so no invoice settles unpaid", () => {
    stubProductionEnv({ clientId: "replace-with-access-key", clientSecret: "replace-with-secret-key" });
    expect(() => getPaymentGatewayAdapter()).toThrow(ServiceUnavailableError);
    expect(() => getPaymentGatewayAdapter()).toThrow(/not configured/);
    expect(getPaymentGatewayProvider()).toBe("mock");
  });

  it("refuses the mock gateway when Cashfree keys are missing", () => {
    stubProductionEnv({ clientId: "", clientSecret: "" });
    expect(() => getPaymentGatewayAdapter()).toThrow(ServiceUnavailableError);
  });

  it("surfaces an invalid server environment instead of falling back to the mock gateway", () => {
    stubProductionEnv({ clientId: "CF12345REALKEY", clientSecret: "CFREALSECRET987" });
    vi.stubEnv("JWT_SECRET", "too-short");
    resetServerEnvCache();
    expect(() => getPaymentGatewayAdapter()).toThrow(/Invalid server environment configuration/);
  });

  it("uses Cashfree when real keys are configured", () => {
    stubProductionEnv({ clientId: "CF12345REALKEY", clientSecret: "CFREALSECRET987" });
    expect(getPaymentGatewayAdapter().provider).toBe("cashfree");
    expect(getPaymentGatewayProvider()).toBe("cashfree");
  });
});
