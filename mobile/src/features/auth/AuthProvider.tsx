import * as Device from "expo-device";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Platform } from "react-native";
import { setSessionToken, setUnauthorizedHandler } from "@/lib/api/instance";
import { authApi, type CodePurpose, type RegisterInput } from "./api";
import { createAuthService, type AuthService, type UnlockResult } from "./auth-service";
import { deviceBiometric, type BiometricStatus } from "./biometric";
import { secureAuthStorage } from "./storage";
import type { Session } from "./types";

type AuthStatus = "booting" | "offline" | "locked" | "signedOut" | "signedIn";

interface AuthState {
  status: AuthStatus;
  session: Session | null;
  fingerprintEnabled: boolean;
  biometric: BiometricStatus;
  /** True right after sign-in when the person should be asked about fingerprint sign-in. */
  offerPending: boolean;
  /** One-time message for the sign-in screen, for example after a session ended. */
  notice: string | null;
}

export interface AuthContextValue extends AuthState {
  signIn(input: { identity: string; password: string }): Promise<void>;
  register(input: RegisterInput): Promise<void>;
  /** Emails a 6-digit code and returns the server's message to show. */
  requestCode(email: string, purpose: CodePurpose): Promise<string>;
  signInWithCode(input: { email: string; code: string }): Promise<void>;
  /** Sets a new password and returns the server's message to show. */
  resetPassword(input: { email: string; code: string; newPassword: string }): Promise<string>;
  signOut(): Promise<void>;
  unlock(): Promise<UnlockResult["result"]>;
  skipFingerprint(): void;
  enableFingerprint(): Promise<boolean>;
  declineFingerprint(): Promise<void>;
  disableFingerprint(): Promise<void>;
  resetFingerprintOnPhone(): Promise<void>;
  retryStartup(): void;
}

const INITIAL: AuthState = {
  status: "booting",
  session: null,
  fingerprintEnabled: false,
  biometric: "unsupported",
  offerPending: false,
  notice: null,
};

const SESSION_ENDED_NOTICE = "Your session ended. Sign in again to continue.";
const FINGERPRINT_RESET_NOTICE =
  "Fingerprint sign-in was turned off for this phone. Sign in with your password.";

function defaultService(): AuthService {
  return createAuthService({
    api: authApi,
    storage: secureAuthStorage,
    biometric: deviceBiometric,
    setToken: setSessionToken,
    device: () => ({
      name: (Device.deviceName ?? Device.modelName ?? "Phone").slice(0, 80),
      platform: Platform.OS === "ios" ? "ios" : "android",
    }),
  });
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  service: injected,
}: {
  children: ReactNode;
  service?: AuthService;
}) {
  const [service] = useState(() => injected ?? defaultService());
  const [state, setState] = useState<AuthState>(INITIAL);
  const [startupAttempt, setStartupAttempt] = useState(0);

  const patch = useCallback((changes: Partial<AuthState>) => {
    setState((current) => ({ ...current, ...changes }));
  }, []);

  const beginSession = useCallback(
    async (session: Session) => {
      const [fingerprintEnabled, biometric, offerPending] = await Promise.all([
        service.isFingerprintEnabled(),
        service.biometricStatus(),
        service.shouldOfferFingerprint(),
      ]);
      patch({ status: "signedIn", session, fingerprintEnabled, biometric, offerPending, notice: null });
    },
    [patch, service],
  );

  useEffect(() => {
    let active = true;
    service.bootstrap().then(async (boot) => {
      if (!active) return;
      if (boot.status === "signedIn") await beginSession(boot.session);
      else if (boot.status === "locked") patch({ status: "locked", fingerprintEnabled: true });
      else patch({ status: boot.status });
    });
    return () => {
      active = false;
    };
  }, [service, beginSession, patch, startupAttempt]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setSessionToken(null);
      setState((current) =>
        current.status === "signedIn"
          ? { ...current, status: "signedOut", session: null, offerPending: false, notice: SESSION_ENDED_NOTICE }
          : current,
      );
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,

      async signIn(input) {
        await beginSession(await service.signIn(input));
      },

      async register(input) {
        await beginSession(await service.register(input));
      },

      requestCode(email, purpose) {
        return service.requestCode(email, purpose);
      },

      async signInWithCode(input) {
        await beginSession(await service.signInWithCode(input));
      },

      resetPassword(input) {
        return service.resetPassword(input);
      },

      async signOut() {
        await service.signOut();
        patch({ status: "signedOut", session: null, offerPending: false, notice: null });
        patch({ fingerprintEnabled: await service.isFingerprintEnabled() });
      },

      async unlock() {
        const outcome = await service.unlock();
        if (outcome.result === "signedIn") {
          await beginSession(outcome.session);
        } else if (outcome.result === "revoked") {
          patch({ status: "signedOut", fingerprintEnabled: false, notice: FINGERPRINT_RESET_NOTICE });
        }
        return outcome.result;
      },

      skipFingerprint() {
        patch({ status: "signedOut", notice: null });
      },

      async enableFingerprint() {
        const outcome = await service.enableFingerprint();
        if (outcome === "enabled") patch({ fingerprintEnabled: true, offerPending: false });
        return outcome === "enabled";
      },

      async declineFingerprint() {
        await service.declineFingerprintOffer();
        patch({ offerPending: false });
      },

      async disableFingerprint() {
        await service.disableFingerprint();
        patch({ fingerprintEnabled: false });
      },

      async resetFingerprintOnPhone() {
        await service.resetFingerprintOnPhone();
        patch({ status: "signedOut", fingerprintEnabled: false, notice: FINGERPRINT_RESET_NOTICE });
      },

      retryStartup() {
        patch({ status: "booting" });
        setStartupAttempt((attempt) => attempt + 1);
      },
    }),
    [state, service, beginSession, patch],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider.");
  return value;
}
