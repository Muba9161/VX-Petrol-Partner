import { ApiClientError } from "@/lib/api/errors";
import { FINGERPRINT_ON, makeService, offline, OWNER_RESPONSE, rejected } from "../helpers/fake-auth";

describe("bootstrap", () => {
  it("goes to sign-in when nothing is saved", async () => {
    const { service } = makeService();
    expect(await service.bootstrap()).toEqual({ status: "signedOut" });
  });

  it("restores a saved session after checking it with the server", async () => {
    const { service, storage, api, setToken } = makeService();
    storage.getSessionToken.mockResolvedValue("saved-token");

    const result = await service.bootstrap();

    expect(setToken).toHaveBeenCalledWith("saved-token");
    expect(api.me).toHaveBeenCalled();
    expect(result.status).toBe("signedIn");
  });

  it("drops a saved session the server rejects", async () => {
    const { service, storage, api, setToken } = makeService();
    storage.getSessionToken.mockResolvedValue("old-token");
    api.me.mockRejectedValue(rejected());

    expect(await service.bootstrap()).toEqual({ status: "signedOut" });
    expect(storage.clearSessionToken).toHaveBeenCalled();
    expect(setToken).toHaveBeenLastCalledWith(null);
  });

  it("keeps the saved session and reports offline when the server is unreachable", async () => {
    const { service, storage, api } = makeService();
    storage.getSessionToken.mockResolvedValue("saved-token");
    api.me.mockRejectedValue(offline());

    expect(await service.bootstrap()).toEqual({ status: "offline" });
    expect(storage.clearSessionToken).not.toHaveBeenCalled();
  });

  it("asks for the fingerprint first when fingerprint sign-in is on", async () => {
    const { service, storage, api } = makeService();
    storage.getFingerprint.mockResolvedValue(FINGERPRINT_ON);
    storage.getSessionToken.mockResolvedValue("saved-token");

    expect(await service.bootstrap()).toEqual({ status: "locked" });
    expect(api.me).not.toHaveBeenCalled();
  });
});

describe("sign in and sign out", () => {
  it("stores the token and returns the session without it", async () => {
    const { service, storage, setToken, api } = makeService();

    const session = await service.signIn({ identity: "arjun@petrolpartner.in", password: "secret" });

    expect(api.login).toHaveBeenCalledWith({ identity: "arjun@petrolpartner.in", password: "secret" });
    expect(setToken).toHaveBeenCalledWith("session-token-1");
    expect(storage.setSessionToken).toHaveBeenCalledWith("session-token-1");
    expect(session.user.name).toBe("Arjun R.");
    expect(session).not.toHaveProperty("sessionToken");
  });

  it("stores nothing when sign-in fails", async () => {
    const { service, storage, setToken, api } = makeService();
    api.login.mockRejectedValue(new ApiClientError(401, "UNAUTHORIZED", "Incorrect email/mobile or password."));

    await expect(service.signIn({ identity: "a@b.in", password: "x" })).rejects.toThrow(
      "Incorrect email/mobile or password.",
    );
    expect(storage.setSessionToken).not.toHaveBeenCalled();
    expect(setToken).not.toHaveBeenCalled();
  });

  it("registers an owner and signs them in", async () => {
    const { service, api, setToken } = makeService();
    await service.register({
      name: "Arjun R.",
      email: "arjun@petrolpartner.in",
      mobile: "9811011223",
      password: "Password@123",
      termsAccepted: true,
    });
    expect(api.register).toHaveBeenCalled();
    expect(setToken).toHaveBeenCalledWith(OWNER_RESPONSE.sessionToken);
  });

  it("signs out on the phone even when the server cannot be reached", async () => {
    const { service, storage, setToken, api } = makeService();
    api.logout.mockRejectedValue(offline());

    await service.signOut();

    expect(storage.clearSessionToken).toHaveBeenCalled();
    expect(setToken).toHaveBeenLastCalledWith(null);
  });

  it("keeps fingerprint sign-in on after signing out", async () => {
    const { service, storage } = makeService();
    await service.signOut();
    expect(storage.clearFingerprint).not.toHaveBeenCalled();
  });
});

describe("fingerprint offer", () => {
  it("is offered when the phone is ready and nothing was decided", async () => {
    const { service } = makeService();
    expect(await service.shouldOfferFingerprint()).toBe(true);
  });

  it.each([
    ["no fingerprint is set up on the phone", "not_enrolled"],
    ["the phone has no fingerprint sensor", "unsupported"],
  ] as const)("is not offered when %s", async (_label, status) => {
    const { service } = makeService({ biometric: status });
    expect(await service.shouldOfferFingerprint()).toBe(false);
  });

  it("is not offered again after the person said no", async () => {
    const { service, storage } = makeService();
    storage.isOfferDeclined.mockResolvedValue(true);
    expect(await service.shouldOfferFingerprint()).toBe(false);
  });

  it("is not offered when it is already on", async () => {
    const { service, storage } = makeService();
    storage.getFingerprint.mockResolvedValue(FINGERPRINT_ON);
    expect(await service.shouldOfferFingerprint()).toBe(false);
  });
});

describe("turning fingerprint on and off", () => {
  it("confirms the fingerprint, registers the phone and saves the device token", async () => {
    const { service, biometric, api, storage } = makeService();

    expect(await service.enableFingerprint()).toBe("enabled");

    expect(biometric.authenticate).toHaveBeenCalled();
    expect(api.registerDevice).toHaveBeenCalledWith({ name: "Pixel 8", platform: "android" });
    expect(storage.saveFingerprint).toHaveBeenCalledWith({
      deviceId: "device-1",
      deviceToken: "d".repeat(43),
    });
  });

  it("registers nothing when the fingerprint check is cancelled", async () => {
    const { service, biometric, api, storage } = makeService();
    biometric.authenticate.mockResolvedValue(false);

    expect(await service.enableFingerprint()).toBe("cancelled");
    expect(api.registerDevice).not.toHaveBeenCalled();
    expect(storage.saveFingerprint).not.toHaveBeenCalled();
  });

  it("revokes the new device when it cannot be saved on the phone", async () => {
    const { service, storage, api } = makeService();
    storage.saveFingerprint.mockRejectedValue(new Error("keystore unavailable"));

    await expect(service.enableFingerprint()).rejects.toThrow("keystore unavailable");
    expect(api.removeDevice).toHaveBeenCalledWith("device-1");
  });

  it("revokes the device on the server and forgets it on the phone when turned off", async () => {
    const { service, storage, api } = makeService();
    storage.getFingerprint.mockResolvedValue(FINGERPRINT_ON);

    await service.disableFingerprint();

    expect(api.removeDevice).toHaveBeenCalledWith("device-1");
    expect(storage.clearFingerprint).toHaveBeenCalled();
    expect(storage.setOfferDeclined).toHaveBeenCalledWith(true);
  });

  it("still forgets the device on the phone when the server cannot be reached", async () => {
    const { service, storage, api } = makeService();
    storage.getFingerprint.mockResolvedValue(FINGERPRINT_ON);
    api.removeDevice.mockRejectedValue(offline());

    await service.disableFingerprint();
    expect(storage.clearFingerprint).toHaveBeenCalled();
  });
});

describe("unlock with fingerprint", () => {
  it("signs in with the stored device token", async () => {
    const { service, api, setToken, storage } = makeService();

    const outcome = await service.unlock();

    expect(api.deviceLogin).toHaveBeenCalledWith("d".repeat(43));
    expect(setToken).toHaveBeenCalledWith("session-token-2");
    expect(storage.setSessionToken).toHaveBeenCalledWith("session-token-2");
    expect(outcome.result).toBe("signedIn");
  });

  it("fails without calling the server when the fingerprint is cancelled or not recognised", async () => {
    const { service, storage, api } = makeService();
    storage.readDeviceToken.mockRejectedValue(new Error("User canceled"));

    expect(await service.unlock()).toEqual({ result: "failed" });
    expect(api.deviceLogin).not.toHaveBeenCalled();
  });

  it("turns fingerprint off when the stored token is gone", async () => {
    const { service, storage } = makeService();
    storage.readDeviceToken.mockResolvedValue(null);

    expect(await service.unlock()).toEqual({ result: "revoked" });
    expect(storage.clearFingerprint).toHaveBeenCalled();
  });

  it("turns fingerprint off when the server no longer accepts the device", async () => {
    const { service, storage, api } = makeService();
    api.deviceLogin.mockRejectedValue(rejected());

    expect(await service.unlock()).toEqual({ result: "revoked" });
    expect(storage.clearFingerprint).toHaveBeenCalled();
  });

  it("keeps fingerprint on and reports the error when the server is unreachable", async () => {
    const { service, storage, api } = makeService();
    api.deviceLogin.mockRejectedValue(offline());

    await expect(service.unlock()).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    expect(storage.clearFingerprint).not.toHaveBeenCalled();
  });
});

describe("email codes", () => {
  it("returns the server's neutral message when a code is requested", async () => {
    const { service, api } = makeService();
    const message = await service.requestCode("vikram@example.in", "login");
    expect(api.requestCode).toHaveBeenCalledWith({ email: "vikram@example.in", purpose: "login" });
    expect(message).toMatch(/If an active account matches/);
  });

  it("starts a session when the sign-in code is right", async () => {
    const { service, setToken, storage } = makeService();
    const session = await service.signInWithCode({ email: "vikram@example.in", code: "482913" });
    expect(setToken).toHaveBeenCalledWith("session-token-3");
    expect(storage.setSessionToken).toHaveBeenCalledWith("session-token-3");
    expect(session).not.toHaveProperty("sessionToken");
  });

  it("does not sign anyone in when a password is reset", async () => {
    const { service, setToken, storage } = makeService();
    const message = await service.resetPassword({ email: "vikram@example.in", code: "482913", newPassword: "NewPass@2026" });
    expect(message).toBe("Password updated. Sign in with your new password.");
    expect(setToken).not.toHaveBeenCalled();
    expect(storage.setSessionToken).not.toHaveBeenCalled();
  });
});
