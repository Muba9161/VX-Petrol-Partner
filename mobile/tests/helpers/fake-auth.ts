import { ApiClientError } from "@/lib/api/errors";
import type { AuthApi } from "@/features/auth/api";
import { createAuthService, type AuthServiceDeps } from "@/features/auth/auth-service";
import type { Biometric, BiometricStatus } from "@/features/auth/biometric";
import type { AuthStorage } from "@/features/auth/storage";
import type { SignInResponse } from "@/features/auth/types";

export const OWNER_RESPONSE: SignInResponse = {
  sessionToken: "session-token-1",
  user: {
    id: "user-1",
    name: "Arjun R.",
    email: "arjun@petrolpartner.in",
    mobile: "+919811011223",
    systemRole: "USER",
    emailVerifiedAt: null,
    mobileVerifiedAt: null,
    status: "active",
  },
  organization: {
    id: "org-1",
    ownerUserId: "user-1",
    name: "Arjun Fuels",
    status: "active",
    foundingOfferClaimed: false,
  },
  memberships: [
    {
      id: "m-1",
      organizationId: "org-1",
      userId: "user-1",
      outletId: null,
      role: "Owner",
      status: "active",
    },
  ],
};

export const CODE_SENT_MESSAGE =
  "If an active account matches that email address, a 6-digit verification code has been sent.";

export const rejected = () => new ApiClientError(401, "UNAUTHORIZED", "Please sign in to continue.");
export const offline = () => new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server.");

export interface Fakes {
  api: jest.Mocked<AuthApi>;
  storage: jest.Mocked<AuthStorage>;
  biometric: jest.Mocked<Biometric>;
  setToken: jest.Mock;
  deps: AuthServiceDeps;
}

export function makeFakes(options: { biometric?: BiometricStatus } = {}): Fakes {
  const api: jest.Mocked<AuthApi> = {
    login: jest.fn().mockResolvedValue(OWNER_RESPONSE),
    register: jest.fn().mockResolvedValue(OWNER_RESPONSE),
    me: jest.fn().mockResolvedValue(OWNER_RESPONSE),
    requestCode: jest.fn().mockResolvedValue({ message: CODE_SENT_MESSAGE }),
    signInWithCode: jest.fn().mockResolvedValue({ ...OWNER_RESPONSE, sessionToken: "session-token-3" }),
    resetPassword: jest.fn().mockResolvedValue({ message: "Password updated. Sign in with your new password." }),
    logout: jest.fn().mockResolvedValue(undefined),
    registerDevice: jest.fn().mockResolvedValue({
      device: { id: "device-1", name: "Pixel 8", platform: "android" },
      deviceToken: "d".repeat(43),
    }),
    deviceLogin: jest.fn().mockResolvedValue({ ...OWNER_RESPONSE, sessionToken: "session-token-2" }),
    removeDevice: jest.fn().mockResolvedValue(undefined),
  };

  const storage: jest.Mocked<AuthStorage> = {
    getSessionToken: jest.fn().mockResolvedValue(null),
    setSessionToken: jest.fn().mockResolvedValue(undefined),
    clearSessionToken: jest.fn().mockResolvedValue(undefined),
    getFingerprint: jest.fn().mockResolvedValue({ enabled: false, deviceId: null }),
    readDeviceToken: jest.fn().mockResolvedValue("d".repeat(43)),
    saveFingerprint: jest.fn().mockResolvedValue(undefined),
    clearFingerprint: jest.fn().mockResolvedValue(undefined),
    isOfferDeclined: jest.fn().mockResolvedValue(false),
    setOfferDeclined: jest.fn().mockResolvedValue(undefined),
  };

  const biometric: jest.Mocked<Biometric> = {
    status: jest.fn().mockResolvedValue(options.biometric ?? "ready"),
    authenticate: jest.fn().mockResolvedValue(true),
  };

  const setToken = jest.fn();
  const deps: AuthServiceDeps = {
    api,
    storage,
    biometric,
    setToken,
    device: () => ({ name: "Pixel 8", platform: "android" }),
  };
  return { api, storage, biometric, setToken, deps };
}

export function makeService(options: { biometric?: BiometricStatus } = {}) {
  const fakes = makeFakes(options);
  return { ...fakes, service: createAuthService(fakes.deps) };
}

export const FINGERPRINT_ON = { enabled: true, deviceId: "device-1" } as const;
