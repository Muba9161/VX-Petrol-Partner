import { ServiceUnavailableError } from "@/server/lib/http";
import type { OtpPurpose } from "@/server/redis/otp.store";

export interface OtpDispatchPayload {
  email: string;
  purpose: OtpPurpose;
  code: string;
}

export interface OtpDeliveryProvider {
  sendOtp(payload: OtpDispatchPayload): Promise<void>;
}

const devConsoleProvider: OtpDeliveryProvider = {
  async sendOtp(payload) {
    if (process.env.NODE_ENV === "production") {
      throw new ServiceUnavailableError(
        "OTP_PROVIDER_UNCONFIGURED",
        "Email OTP delivery (SMTP) is not configured yet.",
      );
    }
    if (process.env.NODE_ENV === "development") {
      console.info(
        `[otp-dev] purpose=${payload.purpose} channel=email to=${payload.email} code=${payload.code}`,
      );
    }
  },
};

let activeProvider: OtpDeliveryProvider = devConsoleProvider;

export function setOtpDeliveryProvider(provider: OtpDeliveryProvider): void {
  activeProvider = provider;
}

export function resetOtpDeliveryProvider(): void {
  activeProvider = devConsoleProvider;
}

export async function dispatchOtpCode(payload: OtpDispatchPayload): Promise<void> {
  await activeProvider.sendOtp(payload);
}
