import { CashfreeVerificationAdapter } from "./cashfree.adapter";
import { DigilockerAdapter } from "./digilocker.adapter";
import type { VerificationProviderAdapter } from "./verification.types";
import { Way2ApiAdapter } from "./way2api.adapter";

export * from "./verification.types";

let overrideAdapter: VerificationProviderAdapter | null = null;

export function setVerificationAdapterForTest(adapter: VerificationProviderAdapter | null): void {
  overrideAdapter = adapter;
}

export function getVerificationAdapter(): VerificationProviderAdapter {
  if (overrideAdapter) return overrideAdapter;
  if (process.env.FEATURE_DIGILOCKER_ENABLED === "true") {
    return new DigilockerAdapter();
  }
  if (process.env.FEATURE_WAY2API_ENABLED === "true") {
    return new Way2ApiAdapter();
  }
  return new CashfreeVerificationAdapter();
}
