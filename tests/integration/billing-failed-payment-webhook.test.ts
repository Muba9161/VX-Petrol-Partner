import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setPaymentGatewayAdapter, signWebhookPayload } from "@/server/billing/gateway.adapter";
import { resetServerEnvCache } from "@/server/config/env";

/**
 * Runs the real webhook route, billing service and billing repository. Only the Postgres driver
 * is replaced: drizzle's pg-proxy driver hands every generated statement to `fakeSql`, which
 * serves it from in-memory rows keyed by column name and records it for assertions.
 */
const fakeSql = vi.hoisted(() => {
  type Row = Record<string, unknown>;
  const tables: Record<string, Row[]> = { invoices: [], payment_events: [], outlets: [] };
  const statements: { sql: string; params: unknown[] }[] = [];

  const lastIdentifier = (fragment: string) => [...fragment.matchAll(/"([^"]+)"/g)].at(-1)?.[1] ?? "";
  const compare = (a: unknown, b: unknown) =>
    (a as number) < (b as number) ? -1 : (a as number) > (b as number) ? 1 : 0;

  function run(sql: string, params: unknown[]): unknown[][] {
    statements.push({ sql, params });
    const param = (placeholder: string) => params[Number(placeholder.slice(1)) - 1];

    const insert = /^insert into "(\w+)" \((.+?)\) values \((.+?)\)/.exec(sql);
    if (insert) {
      const values = insert[3]!.split(", ");
      const row = Object.fromEntries(
        insert[2]!
          .split(", ")
          .map((col, i) => [lastIdentifier(col), values[i] === "default" ? null : param(values[i]!)]),
      );
      tables[insert[1]!]!.push(row);
      return [];
    }

    const select = /^select (.+?) from "(\w+)"/.exec(sql);
    if (!select) return [];
    const columns = select[1]!.split(", ").map(lastIdentifier);
    let rows = [...tables[select[2]!]!];
    for (const [, col, placeholder] of sql.matchAll(/"\w+"\."(\w+)" = (\$\d+)/g)) {
      rows = rows.filter((row) => row[col!] === param(placeholder!));
    }
    const orderBy = / order by (.+?)(?: limit|$)/.exec(sql)?.[1]?.split(", ") ?? [];
    rows.sort((a, b) => {
      for (const term of orderBy) {
        const col = lastIdentifier(term);
        const result = compare(a[col], b[col]) * (term.endsWith(" desc") ? -1 : 1);
        if (result !== 0) return result;
      }
      return 0;
    });
    const limit = / limit (\$\d+)/.exec(sql)?.[1];
    if (limit) rows = rows.slice(0, Number(param(limit)));
    return rows.map((row) => columns.map((col) => row[col] ?? null));
  }

  function reset() {
    for (const rows of Object.values(tables)) rows.length = 0;
    statements.length = 0;
  }

  return { tables, statements, run, reset };
});

const sideEffects = vi.hoisted(() => ({ saarthiSyncs: 0 }));

vi.mock("@/db", async () => {
  const { drizzle } = await import("drizzle-orm/pg-proxy");
  const schema = await import("@/db/schema");
  const db = drizzle(async (sql, params) => ({ rows: fakeSql.run(sql, params) }), { schema });
  // pg-proxy has no transactions; run the callback on the same proxy so its statements are captured.
  const database = Object.assign(db, {
    transaction: async <T>(work: (tx: typeof db) => Promise<T>) => work(db),
  });
  return { getDb: () => database };
});

vi.mock("@/server/audit/audit.service", () => ({ recordAudit: async () => undefined }));
vi.mock("@/server/availability/saarthi.cache", () => ({
  invalidateSaarthiCache: async () => undefined,
}));
vi.mock("@/server/availability/saarthi.service", () => ({
  recordSaarthiSyncForOutlet: async () => {
    sideEffects.saarthiSyncs += 1;
    return { eligible: false, payloadSnapshot: null };
  },
}));

import { POST as webhookPost } from "@/app/api/v1/webhooks/cashfree/route";

const JWT_SECRET = "test-jwt-secret-key-at-least-32-chars-long";
const ORG_ID = crypto.randomUUID();
const SUBSCRIPTION_ID = crypto.randomUUID();
const DAY_MS = 24 * 60 * 60 * 1000;

function seedInvoice(invoiceNumber: string, status: "issued" | "paid", createdAt: Date) {
  const row = {
    id: crypto.randomUUID(),
    organization_id: ORG_ID,
    subscription_id: SUBSCRIPTION_ID,
    invoice_number: invoiceNumber,
    billing_period_start: createdAt,
    billing_period_end: new Date(createdAt.getTime() + 30 * DAY_MS),
    outlet_count: 1,
    subtotal_paise: 149900,
    discount_paise: 0,
    taxable_paise: 149900,
    cgst_paise: 13491,
    sgst_paise: 13491,
    igst_paise: 0,
    total_paise: 176882,
    currency: "INR",
    status,
    paid_at: status === "paid" ? createdAt : null,
    line_items_json: [],
    created_at: createdAt,
  };
  fakeSql.tables.invoices!.push(row);
  return row;
}

async function sendSignedWebhook(body: object, extraHeaders: Record<string, string> = {}) {
  const rawBody = JSON.stringify(body);
  const timestamp = "1733500000";
  const res = await webhookPost(
    new Request("http://localhost:3000/api/v1/webhooks/cashfree", {
      method: "POST",
      headers: {
        "x-webhook-timestamp": timestamp,
        "x-webhook-signature": signWebhookPayload({ timestamp, rawBody, secret: JWT_SECRET }),
        ...extraHeaders,
      },
      body: rawBody,
    }),
  );
  return { status: res.status, data: (await res.json()).data };
}

function failedPaymentBody(orderId: string, eventId?: string) {
  return {
    ...(eventId ? { event_id: eventId } : {}),
    type: "PAYMENT_FAILED_WEBHOOK",
    data: {
      order: { order_id: orderId },
      payment: { cf_payment_id: "pay_upi_1", payment_status: "FAILED" },
    },
  };
}

const pastDueUpdates = () =>
  fakeSql.statements.filter(
    (s) => s.sql.startsWith('update "subscriptions"') && s.params.includes("past_due"),
  );
const recordedEventStatuses = () => fakeSql.tables.payment_events!.map((e) => e.status);

describe("Cashfree failed-payment webhook against the billing repository", () => {
  beforeAll(() => {
    process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test";
    process.env.REDIS_URL = "redis://localhost:6379";
    process.env.JWT_SECRET = JWT_SECRET;
    process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
    delete process.env.CASHFREE_CLIENT_ID;
    delete process.env.CASHFREE_CLIENT_SECRET;
    resetServerEnvCache();
  });

  beforeEach(() => {
    fakeSql.reset();
    sideEffects.saarthiSyncs = 0;
    setPaymentGatewayAdapter(null);
    fakeSql.tables.outlets!.push({ id: crypto.randomUUID(), organization_id: ORG_ID });
  });

  it("keeps the subscription active when a failure arrives after the invoice was paid", async () => {
    const paid = seedInvoice("VX-INV-2026-0001", "paid", new Date());

    const res = await sendSignedWebhook(failedPaymentBody(paid.invoice_number, "evt_fail_late"));

    expect(res.status).toBe(200);
    expect(res.data.deduplicated).toBe(true);
    expect(pastDueUpdates()).toHaveLength(0);
    expect(recordedEventStatuses()).toEqual(["ignored_already_settled"]);
    expect(sideEffects.saarthiSyncs).toBe(0);
    expect(
      fakeSql.statements.some((s) => /^select .+ from "invoices" .+ for update$/.test(s.sql)),
    ).toBe(true);
  });

  it("ignores a failure for an unpaid invoice that a newer invoice has superseded", async () => {
    const older = seedInvoice("VX-INV-2026-0001", "issued", new Date(Date.now() - DAY_MS));
    seedInvoice("VX-INV-2026-0002", "issued", new Date());

    const res = await sendSignedWebhook(failedPaymentBody(older.invoice_number, "evt_fail_old"));

    expect(res.data.deduplicated).toBe(true);
    expect(pastDueUpdates()).toHaveLength(0);
    expect(recordedEventStatuses()).toEqual(["ignored_not_current"]);
  });

  it("marks the subscription past_due when the current unpaid invoice fails", async () => {
    const current = seedInvoice("VX-INV-2026-0001", "issued", new Date());

    const res = await sendSignedWebhook(failedPaymentBody(current.invoice_number, "evt_fail_now"));

    expect(res.data).toMatchObject({ deduplicated: false, status: "past_due" });
    expect(pastDueUpdates()).toHaveLength(1);
    expect(recordedEventStatuses()).toEqual(["failed"]);
    expect(sideEffects.saarthiSyncs).toBe(1);
  });

  it("deduplicates a replayed signed webhook even when the unsigned idempotency header changes", async () => {
    const current = seedInvoice("VX-INV-2026-0001", "issued", new Date());
    const body = failedPaymentBody(current.invoice_number);

    const first = await sendSignedWebhook(body, { "x-idempotency-key": "idem-original" });
    const replay = await sendSignedWebhook(body, { "x-idempotency-key": "idem-forged" });

    expect(first.data.deduplicated).toBe(false);
    expect(replay.status).toBe(200);
    expect(replay.data.deduplicated).toBe(true);
    expect(pastDueUpdates()).toHaveLength(1);
    expect(fakeSql.tables.payment_events).toHaveLength(1);
    expect(fakeSql.tables.payment_events![0]!.gateway_event_id).not.toContain("idem-");
  });
});
