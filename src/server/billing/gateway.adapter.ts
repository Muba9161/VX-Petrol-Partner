import crypto from "node:crypto";
import type { BillingGateway } from "@/db/schema/enums";
import { getServerEnv, type ServerEnv } from "@/server/config/env";
import { ServiceUnavailableError } from "@/server/lib/http";

export interface GatewayPaymentResult {
  mode: "settled" | "pending";
  gatewayOrderId: string;
  gatewaySubscriptionId: string | null;
  paymentSessionId?: string;
  paymentUrl?: string;
  eventId?: string;
}

export interface PaymentGatewayAdapter {
  readonly provider: BillingGateway;
  createInvoicePayment(params: {
    invoiceId: string;
    invoiceNumber: string;
    organizationId: string;
    amountPaise: number;
    customerName: string;
    customerEmail: string | null;
    customerMobile: string;
  }): Promise<GatewayPaymentResult>;
  verifyWebhookSignature(params: { rawBody: string; headers: Headers }): boolean;
}

function getMockWebhookSecret(): string {
  try {
    const env = getServerEnv();
    return env.CASHFREE_CLIENT_SECRET || env.JWT_SECRET;
  } catch {
    return process.env.CASHFREE_CLIENT_SECRET || process.env.JWT_SECRET || "";
  }
}

export function signWebhookPayload(params: {
  timestamp: string;
  rawBody: string;
  secret: string;
}): string {
  return crypto
    .createHmac("sha256", params.secret)
    .update(`${params.timestamp}${params.rawBody}`)
    .digest("base64");
}

function verifyHmacSignature(params: {
  rawBody: string;
  headers: Headers;
  secret: string;
}): boolean {
  const sig = params.headers.get("x-webhook-signature") ?? "";
  const timestamp = params.headers.get("x-webhook-timestamp") ?? "";
  if (!sig || !timestamp || !params.secret) return false;

  const expected = signWebhookPayload({
    timestamp,
    rawBody: params.rawBody,
    secret: params.secret,
  });
  const actualBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export class MockBillingAdapter implements PaymentGatewayAdapter {
  readonly provider = "mock" as const;

  async createInvoicePayment(params: {
    invoiceId: string;
    invoiceNumber: string;
    organizationId: string;
  }): Promise<GatewayPaymentResult> {
    return {
      mode: "settled",
      gatewayOrderId: `mock_ord_${params.invoiceNumber}`,
      gatewaySubscriptionId: `mock_sub_${params.organizationId.slice(0, 8)}`,
      eventId: `mock_evt_${params.invoiceId}_${crypto.randomUUID()}`,
    };
  }

  verifyWebhookSignature(params: { rawBody: string; headers: Headers }): boolean {
    const secret = getMockWebhookSecret();
    return verifyHmacSignature({ ...params, secret });
  }
}

export class CashfreeBillingAdapter implements PaymentGatewayAdapter {
  readonly provider = "cashfree" as const;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly baseUrl: string;

  constructor(params: {
    clientId: string;
    clientSecret: string;
    env: "sandbox" | "production";
  }) {
    this.clientId = params.clientId;
    this.clientSecret = params.clientSecret;
    this.baseUrl =
      params.env === "production"
        ? "https://api.cashfree.com/pg"
        : "https://sandbox.cashfree.com/pg";
  }

  async createInvoicePayment(params: {
    invoiceId: string;
    invoiceNumber: string;
    organizationId: string;
    amountPaise: number;
    customerName: string;
    customerEmail: string | null;
    customerMobile: string;
  }): Promise<GatewayPaymentResult> {
    const res = await fetch(`${this.baseUrl}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-version": "2023-08-01",
        "x-client-id": this.clientId,
        "x-client-secret": this.clientSecret,
      },
      body: JSON.stringify({
        order_id: params.invoiceNumber,
        order_amount: Number((params.amountPaise / 100).toFixed(2)),
        order_currency: "INR",
        customer_details: {
          customer_id: params.organizationId,
          customer_name: params.customerName,
          customer_email: params.customerEmail ?? "billing@vorldx.in",
          customer_phone: params.customerMobile.replace(/^\+91/, ""),
        },
        order_meta: {
          notify_url: `${getServerEnv().NEXT_PUBLIC_APP_URL}/api/v1/webhooks/cashfree`,
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Cashfree order creation failed with status ${res.status}.`);
    }

    const body = (await res.json()) as {
      cf_order_id?: string | number;
      payment_session_id?: string;
    };

    return {
      mode: "pending",
      gatewayOrderId: String(body.cf_order_id ?? params.invoiceNumber),
      gatewaySubscriptionId: null,
      paymentSessionId: body.payment_session_id,
    };
  }

  verifyWebhookSignature(params: { rawBody: string; headers: Headers }): boolean {
    return verifyHmacSignature({ ...params, secret: this.clientSecret });
  }
}

let customGatewayAdapter: PaymentGatewayAdapter | null = null;

const PLACEHOLDER_CREDENTIAL_RE = /^(replace-with-|your-|placeholder|sandbox|mock|dummy|changeme)/i;

export function isRealCashfreeCredential(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_CREDENTIAL_RE.test(trimmed);
}

export function setPaymentGatewayAdapter(adapter: PaymentGatewayAdapter | null): void {
  customGatewayAdapter = adapter;
}

function readCashfreeConfig(): ConstructorParameters<typeof CashfreeBillingAdapter>[0] | null {
  let env: ServerEnv;
  try {
    env = getServerEnv();
  } catch (err) {
    // Local runs and unit tests may lack a full server env; production must surface it.
    if (process.env.NODE_ENV === "production") throw err;
    return null;
  }
  if (
    !isRealCashfreeCredential(env.CASHFREE_CLIENT_ID) ||
    !isRealCashfreeCredential(env.CASHFREE_CLIENT_SECRET)
  ) {
    return null;
  }
  return {
    clientId: env.CASHFREE_CLIENT_ID,
    clientSecret: env.CASHFREE_CLIENT_SECRET,
    env: env.CASHFREE_ENV,
  };
}

/** The gateway payments would go through, for display only. Never throws when none is configured. */
export function getPaymentGatewayProvider(): BillingGateway {
  if (customGatewayAdapter) return customGatewayAdapter.provider;
  return readCashfreeConfig() ? "cashfree" : "mock";
}

export function getPaymentGatewayAdapter(): PaymentGatewayAdapter {
  if (customGatewayAdapter) return customGatewayAdapter;
  const cashfreeConfig = readCashfreeConfig();
  if (cashfreeConfig) return new CashfreeBillingAdapter(cashfreeConfig);
  // The mock adapter settles invoices without collecting money, so production must never use it.
  if (process.env.NODE_ENV === "production") {
    throw new ServiceUnavailableError(
      "PAYMENT_GATEWAY_UNCONFIGURED",
      "Online payments are not configured yet. Contact VorldX support.",
    );
  }
  return new MockBillingAdapter();
}
