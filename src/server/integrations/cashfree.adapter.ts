import { getServerEnv } from "@/server/config/env";
import type {
  OcrExtractionOutput,
  RegistryVerificationResult,
  VerificationProviderAdapter,
} from "./verification.types";

const CASHFREE_HOSTS = {
  sandbox: "https://sandbox.cashfree.com/verification",
  production: "https://api.cashfree.com/verification",
} as const;

export class CashfreeVerificationAdapter implements VerificationProviderAdapter {
  readonly name = "cashfree" as const;
  readonly mode: "live" | "sandbox" | "mock";
  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly baseUrl: string;

  constructor() {
    let env: ReturnType<typeof getServerEnv> | null = null;
    try {
      env = getServerEnv();
    } catch {
      env = null;
    }

    this.clientId = env?.CASHFREE_CLIENT_ID;
    this.clientSecret = env?.CASHFREE_CLIENT_SECRET;
    const targetEnv = env?.CASHFREE_ENV ?? "sandbox";
    this.baseUrl = CASHFREE_HOSTS[targetEnv];
    if (this.clientId && this.clientSecret) {
      this.mode = targetEnv === "production" ? "live" : "sandbox";
    } else {
      this.mode = "mock";
    }
  }

  async extractDocumentOcr(params: {
    docCode: string;
    mimeType: string;
    filename: string;
    bytes: Buffer;
  }): Promise<OcrExtractionOutput> {
    if (this.mode === "mock") {
      return {
        provider: "cashfree",
        mode: "mock",
        confidence: 0.72,
        extracted: {},
        rawSummary: {
          reason: "CASHFREE_CREDENTIALS_UNSET",
          docCode: params.docCode,
          filename: params.filename,
          byteSize: params.bytes.length,
        },
      };
    }

    const docType =
      params.docCode === "ENTITY_PAN"
        ? "PAN"
        : params.docCode === "GSTIN_CERT"
          ? "GSTIN"
          : "GENERIC";

    const form = new FormData();
    form.append("document_type", docType);
    form.append(
      "file",
      new Blob([new Uint8Array(params.bytes)], { type: params.mimeType }),
      params.filename,
    );

    const res = await fetch(`${this.baseUrl}/bharat-ocr`, {
      method: "POST",
      headers: {
        "x-client-id": this.clientId!,
        "x-client-secret": this.clientSecret!,
      },
      body: form,
    });

    if (!res.ok) {
      return {
        provider: "cashfree",
        mode: this.mode,
        confidence: 0,
        extracted: {},
        rawSummary: { status: res.status, error: "OCR_HTTP_ERROR" },
      };
    }

    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const data = (body.data ?? body) as Record<string, unknown>;
    return {
      provider: "cashfree",
      mode: this.mode,
      confidence: typeof data.confidence === "number" ? data.confidence : 0.85,
      extracted: {
        pan: typeof data.pan === "string" ? data.pan.toUpperCase() : null,
        gstin: typeof data.gstin === "string" ? data.gstin.toUpperCase() : null,
        legalName: typeof data.name === "string" ? data.name : null,
        address: typeof data.address === "string" ? data.address : null,
        pincode: typeof data.pincode === "string" ? data.pincode : null,
      },
      rawSummary: { status: res.status, requestId: body.reference_id ?? null },
    };
  }

  async verifyPan(params: { pan: string; legalName?: string }): Promise<RegistryVerificationResult> {
    if (this.mode === "mock") {
      return {
        provider: "cashfree",
        mode: "mock",
        matched: false,
        details: { reason: "CASHFREE_CREDENTIALS_UNSET" },
      };
    }

    const res = await fetch(`${this.baseUrl}/pan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": this.clientId!,
        "x-client-secret": this.clientSecret!,
      },
      body: JSON.stringify({
        pan: params.pan.toUpperCase(),
        ...(params.legalName ? { name: params.legalName } : {}),
      }),
    });

    if (!res.ok) {
      return {
        provider: "cashfree",
        mode: this.mode,
        matched: false,
        details: { status: res.status },
      };
    }

    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const valid = body.valid === true || body.status === "VALID";
    return {
      provider: "cashfree",
      mode: this.mode,
      matched: valid,
      details: { status: body.status ?? "UNKNOWN", referenceId: body.reference_id ?? null },
    };
  }

  async verifyGstin(params: { gstin: string; legalName?: string }): Promise<RegistryVerificationResult> {
    if (this.mode === "mock") {
      return {
        provider: "cashfree",
        mode: "mock",
        matched: false,
        details: { reason: "CASHFREE_CREDENTIALS_UNSET" },
      };
    }

    const res = await fetch(`${this.baseUrl}/gstin`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": this.clientId!,
        "x-client-secret": this.clientSecret!,
      },
      body: JSON.stringify({
        GSTIN: params.gstin.toUpperCase(),
        ...(params.legalName ? { business_name: params.legalName } : {}),
      }),
    });

    if (!res.ok) {
      return {
        provider: "cashfree",
        mode: this.mode,
        matched: false,
        details: { status: res.status },
      };
    }

    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const active = body.valid === true || body.gst_in_status === "Active";
    return {
      provider: "cashfree",
      mode: this.mode,
      matched: active,
      details: { status: body.gst_in_status ?? "UNKNOWN", referenceId: body.reference_id ?? null },
    };
  }
}
