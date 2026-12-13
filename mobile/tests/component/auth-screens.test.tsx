import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AccountScreen } from "@/features/account/screens/AccountScreen";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { AuthScreen } from "@/features/auth/screens/AuthScreen";
import { FingerprintOfferScreen } from "@/features/auth/screens/FingerprintOfferScreen";
import { UnlockScreen } from "@/features/auth/screens/UnlockScreen";
import { ApiClientError } from "@/lib/api/errors";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { FINGERPRINT_ON, makeService, rejected } from "../helpers/fake-auth";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

type Harness = ReturnType<typeof makeService>;

async function renderWithAuth(ui: ReactElement, harness: Harness) {
  const view = await render(
    <SafeAreaProvider initialMetrics={SAFE_AREA}>
      <ThemeProvider>
        <AuthProvider service={harness.service}>{ui}</AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
  return view;
}

function signedInHarness(options?: Parameters<typeof makeService>[0]) {
  const harness = makeService(options);
  harness.storage.getSessionToken.mockResolvedValue("saved-token");
  return harness;
}

describe("sign-in form", () => {
  it("shows what is wrong without calling the server", async () => {
    const harness = makeService();
    await renderWithAuth(<AuthScreen />, harness);

    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Enter your email or 10-digit mobile number.")).toBeTruthy();
    expect(screen.getByText("Enter your password.")).toBeTruthy();
    expect(harness.api.login).not.toHaveBeenCalled();
  });

  it("signs in with a cleaned-up identity", async () => {
    const harness = makeService();
    await renderWithAuth(<AuthScreen />, harness);

    await fireEvent.changeText(screen.getByLabelText("Email or mobile number"), "+91 98110 11223");
    await fireEvent.changeText(screen.getByLabelText("Password"), "OwnerDemo@2026");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(harness.api.login).toHaveBeenCalledWith({
        identity: "9811011223",
        password: "OwnerDemo@2026",
      }),
    );
  });

  it("shows the server's message when the password is wrong", async () => {
    const harness = makeService();
    harness.api.login.mockRejectedValue(
      new ApiClientError(401, "UNAUTHORIZED", "Incorrect email/mobile or password."),
    );
    await renderWithAuth(<AuthScreen />, harness);

    await fireEvent.changeText(screen.getByLabelText("Email or mobile number"), "arjun@petrolpartner.in");
    await fireEvent.changeText(screen.getByLabelText("Password"), "wrong");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Incorrect email/mobile or password.")).toBeTruthy();
  });

  it("explains a rate limit instead of failing silently", async () => {
    const harness = makeService();
    harness.api.login.mockRejectedValue(
      new ApiClientError(429, "RATE_LIMITED", "Too many sign-in attempts. Please try again in 15 minutes."),
    );
    await renderWithAuth(<AuthScreen />, harness);

    await fireEvent.changeText(screen.getByLabelText("Email or mobile number"), "arjun@petrolpartner.in");
    await fireEvent.changeText(screen.getByLabelText("Password"), "x");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText(/Too many sign-in attempts/)).toBeTruthy();
  });
});

describe("create account form", () => {
  async function openRegister(harness: Harness) {
    await renderWithAuth(<AuthScreen />, harness);
    await fireEvent.press(screen.getByRole("tab", { name: "Create account" }));
  }

  it("requires the terms to be accepted", async () => {
    const harness = makeService();
    await openRegister(harness);

    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Accept the terms to continue.")).toBeTruthy();
    expect(harness.api.register).not.toHaveBeenCalled();
  });

  it("sends the cleaned-up details with the +91 prefix handled", async () => {
    const harness = makeService();
    await openRegister(harness);

    await fireEvent.changeText(screen.getByLabelText("Full name"), "Arjun R.");
    await fireEvent.changeText(screen.getByLabelText("Email"), "Arjun@PetrolPartner.in");
    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "98110 11223");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password@123");
    await fireEvent.press(screen.getByRole("switch", { name: "Accept the terms" }));
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() =>
      expect(harness.api.register).toHaveBeenCalledWith({
        name: "Arjun R.",
        email: "arjun@petrolpartner.in",
        mobile: "9811011223",
        password: "Password@123",
        organizationName: undefined,
        termsAccepted: true,
      }),
    );
  });

  it("shows the server's field errors, such as an email that is already registered", async () => {
    const harness = makeService();
    harness.api.register.mockRejectedValue(
      new ApiClientError(409, "CONFLICT", "An account with this email already exists.", {
        email: "This email is already registered. Sign in instead.",
      }),
    );
    await openRegister(harness);

    await fireEvent.changeText(screen.getByLabelText("Full name"), "Arjun R.");
    await fireEvent.changeText(screen.getByLabelText("Email"), "arjun@petrolpartner.in");
    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "9811011223");
    await fireEvent.changeText(screen.getByLabelText("Password"), "Password@123");
    await fireEvent.press(screen.getByRole("switch", { name: "Accept the terms" }));
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("This email is already registered. Sign in instead.")).toBeTruthy();
  });
});

describe("fingerprint shortcut on the sign-in screen", () => {
  it("is hidden when fingerprint sign-in is off", async () => {
    await renderWithAuth(<AuthScreen />, makeService());
    expect(screen.queryByRole("button", { name: "Use fingerprint" })).toBeNull();
  });
});

describe("unlock screen", () => {
  function lockedHarness() {
    const harness = makeService();
    harness.storage.getFingerprint.mockResolvedValue(FINGERPRINT_ON);
    return harness;
  }

  it("asks for the fingerprint as soon as it opens", async () => {
    const harness = lockedHarness();
    await renderWithAuth(<UnlockScreen />, harness);

    await waitFor(() => expect(harness.api.deviceLogin).toHaveBeenCalledTimes(1));
  });

  it("explains a failed fingerprint and offers the password", async () => {
    const harness = lockedHarness();
    harness.storage.readDeviceToken.mockRejectedValue(new Error("not recognised"));
    await renderWithAuth(<UnlockScreen />, harness);

    expect(
      await screen.findByText("Fingerprint wasn't recognised. Try again or use your password."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Use password instead" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Turn off fingerprint on this phone" })).toBeNull();
  });

  it("offers to turn fingerprint off after repeated failures", async () => {
    const harness = lockedHarness();
    harness.storage.readDeviceToken.mockRejectedValue(new Error("not recognised"));
    await renderWithAuth(<UnlockScreen />, harness);
    await screen.findByText(/wasn't recognised/);

    await fireEvent.press(screen.getByRole("button", { name: "Use fingerprint" }));

    expect(
      await screen.findByRole("button", { name: "Turn off fingerprint on this phone" }),
    ).toBeTruthy();
  });

  it("falls back to sign-in when the server no longer accepts the phone", async () => {
    const harness = lockedHarness();
    harness.api.deviceLogin.mockRejectedValue(rejected());
    await renderWithAuth(<UnlockScreen />, harness);

    await waitFor(() => expect(harness.storage.clearFingerprint).toHaveBeenCalled());
  });
});

describe("fingerprint offer screen", () => {
  beforeEach(() => mockReplace.mockClear());

  it("turns fingerprint on and goes home", async () => {
    const harness = signedInHarness();
    await renderWithAuth(<FingerprintOfferScreen />, harness);

    await fireEvent.press(screen.getByRole("button", { name: "Turn on fingerprint" }));

    await waitFor(() => expect(harness.storage.saveFingerprint).toHaveBeenCalled());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
  });

  it("stays put when the fingerprint check is cancelled", async () => {
    const harness = signedInHarness();
    harness.biometric.authenticate.mockResolvedValue(false);
    await renderWithAuth(<FingerprintOfferScreen />, harness);

    await fireEvent.press(screen.getByRole("button", { name: "Turn on fingerprint" }));

    await waitFor(() => expect(harness.biometric.authenticate).toHaveBeenCalled());
    expect(harness.api.registerDevice).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("remembers 'Not now' and goes home", async () => {
    const harness = signedInHarness();
    await renderWithAuth(<FingerprintOfferScreen />, harness);

    await fireEvent.press(screen.getByRole("button", { name: "Not now" }));

    await waitFor(() => expect(harness.storage.setOfferDeclined).toHaveBeenCalledWith(true));
    expect(mockReplace).toHaveBeenCalledWith("/");
  });
});

describe("account screen", () => {
  it("shows who is signed in with their roles", async () => {
    await renderWithAuth(<AccountScreen />, signedInHarness());

    expect(await screen.findByText("Arjun R.")).toBeTruthy();
    expect(screen.getByText("Arjun Fuels")).toBeTruthy();
    expect(screen.getByText("Owner")).toBeTruthy();
  });

  it("turns fingerprint sign-in on from the switch", async () => {
    const harness = signedInHarness();
    await renderWithAuth(<AccountScreen />, harness);

    await fireEvent.press(await screen.findByRole("switch", { name: "Fingerprint sign-in" }));

    await waitFor(() => expect(harness.storage.saveFingerprint).toHaveBeenCalled());
  });

  it("explains when the phone has no fingerprint set up", async () => {
    await renderWithAuth(<AccountScreen />, signedInHarness({ biometric: "not_enrolled" }));

    expect(
      await screen.findByText("Add a fingerprint in your phone's settings to turn on fingerprint sign-in."),
    ).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("signs out", async () => {
    const harness = signedInHarness();
    await renderWithAuth(<AccountScreen />, harness);

    await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));

    await waitFor(() => expect(harness.api.logout).toHaveBeenCalled());
    expect(harness.storage.clearSessionToken).toHaveBeenCalled();
  });
});
