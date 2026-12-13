import * as SecureStore from "expo-secure-store";
import { secureAuthStorage } from "@/features/auth/storage";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

const store = SecureStore as jest.Mocked<typeof SecureStore>;

describe("secure auth storage", () => {
  it("keeps the device token behind the fingerprint but not the session token", async () => {
    await secureAuthStorage.setSessionToken("session");
    await secureAuthStorage.saveFingerprint({ deviceId: "device-1", deviceToken: "device-token" });

    expect(store.setItemAsync).toHaveBeenCalledWith("pp.session", "session");
    expect(store.setItemAsync).toHaveBeenCalledWith("pp.fingerprint.token", "device-token", {
      requireAuthentication: true,
    });
    expect(store.setItemAsync).toHaveBeenCalledWith("pp.fingerprint.id", "device-1");
  });

  it("asks for the fingerprint when reading the device token", async () => {
    store.getItemAsync.mockResolvedValue("device-token");

    expect(await secureAuthStorage.readDeviceToken("Sign in")).toBe("device-token");
    expect(store.getItemAsync).toHaveBeenCalledWith("pp.fingerprint.token", {
      requireAuthentication: true,
      authenticationPrompt: "Sign in",
    });
  });

  it("knows fingerprint is on from the device id without prompting", async () => {
    store.getItemAsync.mockResolvedValue("device-1");
    expect(await secureAuthStorage.getFingerprint()).toEqual({ enabled: true, deviceId: "device-1" });
    expect(store.getItemAsync).toHaveBeenCalledWith("pp.fingerprint.id");

    store.getItemAsync.mockResolvedValue(null);
    expect(await secureAuthStorage.getFingerprint()).toEqual({ enabled: false, deviceId: null });
  });

  it("removes both fingerprint entries when it is cleared", async () => {
    await secureAuthStorage.clearFingerprint();
    expect(store.deleteItemAsync).toHaveBeenCalledWith("pp.fingerprint.token");
    expect(store.deleteItemAsync).toHaveBeenCalledWith("pp.fingerprint.id");
  });

  it("remembers that the offer was declined and forgets it when fingerprint is turned on", async () => {
    await secureAuthStorage.setOfferDeclined(true);
    expect(store.setItemAsync).toHaveBeenCalledWith("pp.fingerprint.declined", "1");

    await secureAuthStorage.saveFingerprint({ deviceId: "d", deviceToken: "t" });
    expect(store.deleteItemAsync).toHaveBeenCalledWith("pp.fingerprint.declined");
  });
});
