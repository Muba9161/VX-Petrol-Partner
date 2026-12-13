import { ApiClientError } from "@/lib/api/errors";
import type { AuthApi, CodePurpose, RegisterInput } from "./api";
import type { Biometric, BiometricStatus } from "./biometric";
import type { AuthStorage } from "./storage";
import type { Session, SignInResponse } from "./types";

export interface AuthServiceDeps {
  api: AuthApi;
  storage: AuthStorage;
  biometric: Biometric;
  /** Gives the shared API client the token to send. */
  setToken(token: string | null): void;
  device(): { name: string; platform: "ios" | "android" };
}

export type BootResult =
  | { status: "locked" }
  | { status: "signedOut" }
  | { status: "signedIn"; session: Session }
  | { status: "offline" };

export type UnlockResult =
  | { result: "signedIn"; session: Session }
  | { result: "failed" }
  | { result: "revoked" };

export type EnableResult = "enabled" | "cancelled";

const UNLOCK_PROMPT = "Sign in to Petrol Partner";
const ENROL_PROMPT = "Confirm your fingerprint";

function isNetworkProblem(error: unknown): boolean {
  return error instanceof ApiClientError && (error.status === 0 || error.status >= 500);
}

function isRejected(error: unknown): boolean {
  return error instanceof ApiClientError && error.status === 401;
}

function toSession({ user, organization, memberships }: SignInResponse): Session {
  return { user, organization, memberships };
}

export type AuthService = ReturnType<typeof createAuthService>;

/** Sign-in, session storage and fingerprint rules, with every device dependency injected. */
export function createAuthService(deps: AuthServiceDeps) {
  const { api, storage, biometric, setToken } = deps;

  async function startSession(response: SignInResponse): Promise<Session> {
    setToken(response.sessionToken);
    await storage.setSessionToken(response.sessionToken);
    return toSession(response);
  }

  async function discardSession(): Promise<void> {
    setToken(null);
    await storage.clearSessionToken();
  }

  return {
    /** Decides the first screen: fingerprint unlock, a restored session, or sign-in. */
    async bootstrap(): Promise<BootResult> {
      if ((await storage.getFingerprint()).enabled) return { status: "locked" };

      const token = await storage.getSessionToken();
      if (!token) return { status: "signedOut" };

      setToken(token);
      try {
        return { status: "signedIn", session: await api.me() };
      } catch (error) {
        if (isNetworkProblem(error)) return { status: "offline" };
        await discardSession();
        return { status: "signedOut" };
      }
    },

    async signIn(input: { identity: string; password: string }): Promise<Session> {
      return startSession(await api.login(input));
    },

    async register(input: RegisterInput): Promise<Session> {
      return startSession(await api.register(input));
    },

    /** Emails a 6-digit code. The answer never reveals whether the email has an account. */
    async requestCode(email: string, purpose: CodePurpose): Promise<string> {
      return (await api.requestCode({ email, purpose })).message;
    },

    async signInWithCode(input: { email: string; code: string }): Promise<Session> {
      return startSession(await api.signInWithCode(input));
    },

    /** Sets a new password with an emailed code. It signs nobody in; the person signs in afterwards. */
    async resetPassword(input: { email: string; code: string; newPassword: string }): Promise<string> {
      return (await api.resetPassword(input)).message;
    },

    async signOut(): Promise<void> {
      // The token is discarded on the phone even when the server cannot be reached.
      await api.logout().catch(() => undefined);
      await discardSession();
    },

    biometricStatus(): Promise<BiometricStatus> {
      return biometric.status();
    },

    async isFingerprintEnabled(): Promise<boolean> {
      return (await storage.getFingerprint()).enabled;
    },

    /** True when the phone can do fingerprint and the person has not turned it on or said no. */
    async shouldOfferFingerprint(): Promise<boolean> {
      if ((await storage.getFingerprint()).enabled) return false;
      if (await storage.isOfferDeclined()) return false;
      return (await biometric.status()) === "ready";
    },

    async enableFingerprint(): Promise<EnableResult> {
      if (!(await biometric.authenticate(ENROL_PROMPT))) return "cancelled";

      const registration = await api.registerDevice(deps.device());
      try {
        await storage.saveFingerprint({
          deviceId: registration.device.id,
          deviceToken: registration.deviceToken,
        });
      } catch (error) {
        // Nothing was saved on the phone, so the new device credential must not stay valid.
        await api.removeDevice(registration.device.id).catch(() => undefined);
        throw error;
      }
      return "enabled";
    },

    declineFingerprintOffer(): Promise<void> {
      return storage.setOfferDeclined(true);
    },

    async disableFingerprint(): Promise<void> {
      const { deviceId } = await storage.getFingerprint();
      if (deviceId) await api.removeDevice(deviceId).catch(() => undefined);
      await storage.clearFingerprint();
      await storage.setOfferDeclined(true);
    },

    /** Forgets fingerprint sign-in on this phone only, for when the fingerprint can no longer unlock it. */
    resetFingerprintOnPhone(): Promise<void> {
      return storage.clearFingerprint();
    },

    async unlock(): Promise<UnlockResult> {
      let deviceToken: string | null;
      try {
        deviceToken = await storage.readDeviceToken(UNLOCK_PROMPT);
      } catch {
        // Cancelled, not recognised, or the phone's enrolled fingerprints changed.
        return { result: "failed" };
      }
      if (!deviceToken) {
        await storage.clearFingerprint();
        return { result: "revoked" };
      }

      try {
        return { result: "signedIn", session: await startSession(await api.deviceLogin(deviceToken)) };
      } catch (error) {
        if (!isRejected(error)) throw error;
        await storage.clearFingerprint();
        return { result: "revoked" };
      }
    },
  };
}
