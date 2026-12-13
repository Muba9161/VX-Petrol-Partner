import * as LocalAuthentication from "expo-local-authentication";

export type BiometricStatus = "ready" | "not_enrolled" | "unsupported";

export interface Biometric {
  status(): Promise<BiometricStatus>;
  /** Shows the system fingerprint prompt; false when cancelled or not recognised. */
  authenticate(prompt: string): Promise<boolean>;
}

export const deviceBiometric: Biometric = {
  async status() {
    if (!(await LocalAuthentication.hasHardwareAsync())) return "unsupported";
    return (await LocalAuthentication.isEnrolledAsync()) ? "ready" : "not_enrolled";
  },

  async authenticate(prompt) {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: prompt,
      cancelLabel: "Cancel",
      disableDeviceFallback: true,
    });
    return result.success;
  },
};
