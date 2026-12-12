import { apiFetch } from "./client";

export interface BillingLineItemDto {
  code: string;
  description: string;
  quantity: number;
  unitPricePaise: number;
  discountPaise: number;
  taxablePaise: number;
}

export interface InvoicePricingBreakdownDto {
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
  lineItems: BillingLineItemDto[];
}

export interface SafeSubscriptionDto {
  id: string;
  planCode: "founding_100" | "standard";
  status: "active" | "trialing" | "past_due" | "canceled" | "incomplete" | "expired";
  outletQuantity: number;
  unitPricePaise: number;
  foundingDiscountCyclesRemaining: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  gatewayProvider: "cashfree" | "mock";
}

export interface SafeInvoiceDto {
  id: string;
  invoiceNumber: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  outletCount: number;
  subtotalPaise: number;
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  currency: string;
  couponCode: string | null;
  status: "draft" | "issued" | "paid" | "void";
  dueAt: string | null;
  paidAt: string | null;
  lineItems: BillingLineItemDto[];
  createdAt: string;
}

export interface BillingSummaryDto {
  canManageBilling: boolean;
  gatewayProvider: "cashfree" | "mock";
  foundingOfferClaimed: boolean;
  foundingOfferEligible: boolean;
  foundingCyclesRemaining: number;
  autoCouponCode: string | null;
  foundingPlacesRemaining: number;
  foundingPlacesTaken: number;
  foundingMaxPlaces: number;
  outletCount: number;
  subscription: SafeSubscriptionDto | null;
  currentEstimate: InvoicePricingBreakdownDto;
  invoices: SafeInvoiceDto[];
}

export async function getBillingSummaryApi(): Promise<BillingSummaryDto> {
  return apiFetch<BillingSummaryDto>("/api/v1/billing/summary");
}

export async function checkoutBillingApi(payload?: {
  outletCount?: number;
  claimFoundingOffer?: boolean;
}): Promise<{
  mode: "settled" | "pending";
  paymentSessionId: string | null;
  gatewayOrderId: string;
  subscription: SafeSubscriptionDto;
  invoice: SafeInvoiceDto;
}> {
  return apiFetch("/api/v1/billing/checkout", {
    method: "POST",
    body: JSON.stringify(payload ?? {}),
  });
}

export async function payInvoiceApi(invoiceId: string): Promise<{
  mode: "settled" | "pending";
  paymentSessionId: string | null;
  invoice: SafeInvoiceDto;
  subscription: SafeSubscriptionDto | null;
}> {
  return apiFetch(`/api/v1/billing/invoices/${invoiceId}/pay`, {
    method: "POST",
  });
}

export function invoiceReceiptUrl(invoiceId: string): string {
  return `/api/v1/billing/invoices/${invoiceId}/receipt`;
}
