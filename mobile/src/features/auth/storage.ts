import * as SecureStore from "expo-secure-store";

const SESSION_KEY = "pp.session";
const DEVICE_TOKEN_KEY = "pp.fingerprint.token";
const DEVICE_ID_KEY = "pp.fingerprint.id";
const OFFER_DECLINED_KEY = "pp.fingerprint.declined";

export interface FingerprintState {
  enabled: boolean;
  deviceId: string | null;
}

export interface AuthStorage {
  getSessionToken(): Promise<string | null>;
  setSessionToken(token: string): Promise<void>;
  clearSessionToken(): Promise<void>;
  getFingerprint(): Promise<FingerprintState>;
  /** Reading the token makes the phone ask for the fingerprint first. */
  readDeviceToken(prompt: string): Promise<string | null>;
  saveFingerprint(params: { deviceId: string; deviceToken: string }): Promise<void>;
  clearFingerprint(): Promise<void>;
  isOfferDeclined(): Promise<boolean>;
  setOfferDeclined(declined: boolean): Promise<void>;
}

/**
 * Secrets live in the Keychain (iOS) or Keystore (Android). The device token is stored behind
 * biometrics; the session token is not, so reopening the app does not ask for a fingerprint
 * unless the person turned fingerprint sign-in on.
 */
export const secureAuthStorage: AuthStorage = {
  getSessionToken: () => SecureStore.getItemAsync(SESSION_KEY),
  setSessionToken: (token) => SecureStore.setItemAsync(SESSION_KEY, token),
  clearSessionToken: () => SecureStore.deleteItemAsync(SESSION_KEY),

  async getFingerprint() {
    const deviceId = await SecureStore.getItemAsync(DEVICE_ID_KEY);
    return { enabled: deviceId !== null, deviceId };
  },

  readDeviceToken: (prompt) =>
    SecureStore.getItemAsync(DEVICE_TOKEN_KEY, {
      requireAuthentication: true,
      authenticationPrompt: prompt,
    }),

  async saveFingerprint({ deviceId, deviceToken }) {
    await SecureStore.setItemAsync(DEVICE_TOKEN_KEY, deviceToken, { requireAuthentication: true });
    await SecureStore.setItemAsync(DEVICE_ID_KEY, deviceId);
    await SecureStore.deleteItemAsync(OFFER_DECLINED_KEY);
  },

  async clearFingerprint() {
    await SecureStore.deleteItemAsync(DEVICE_TOKEN_KEY);
    await SecureStore.deleteItemAsync(DEVICE_ID_KEY);
  },

  async isOfferDeclined() {
    return (await SecureStore.getItemAsync(OFFER_DECLINED_KEY)) === "1";
  },

  async setOfferDeclined(declined) {
    if (declined) await SecureStore.setItemAsync(OFFER_DECLINED_KEY, "1");
    else await SecureStore.deleteItemAsync(OFFER_DECLINED_KEY);
  },
};
