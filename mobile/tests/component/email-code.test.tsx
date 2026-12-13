import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { AuthScreen } from "@/features/auth/screens/AuthScreen";
import { ApiClientError } from "@/lib/api/errors";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { CODE_SENT_MESSAGE, makeService } from "../helpers/fake-auth";

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

async function openSignIn() {
  const harness = makeService();
  await render(
    <SafeAreaProvider initialMetrics={SAFE_AREA}>
      <ThemeProvider>
        <AuthProvider service={harness.service}>
          <AuthScreen />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
  return harness;
}

async function sendCodeTo(email: string) {
  await fireEvent.changeText(screen.getByLabelText("Email address"), email);
  await fireEvent.press(screen.getByRole("button", { name: "Send verification code" }));
}

describe("sign in with a one-time code", () => {
  it("asks for a valid email before sending anything", async () => {
    const harness = await openSignIn();
    await fireEvent.press(screen.getByRole("tab", { name: "One-time code" }));
    expect(screen.getByText("Sign in with a 6-digit code sent to your email.")).toBeTruthy();

    await sendCodeTo("not-an-email");

    expect(await screen.findByText("Enter a valid email address.")).toBeTruthy();
    expect(harness.api.requestCode).not.toHaveBeenCalled();
  });

  it("sends the code, shows the server's neutral message and asks for the code", async () => {
    const harness = await openSignIn();
    await fireEvent.press(screen.getByRole("tab", { name: "One-time code" }));

    await sendCodeTo(" Vikram@Example.in ");

    await waitFor(() =>
      expect(harness.api.requestCode).toHaveBeenCalledWith({ email: "vikram@example.in", purpose: "login" }),
    );
    expect(await screen.findByText(CODE_SENT_MESSAGE)).toBeTruthy();
    expect(screen.getByLabelText("6-digit verification code")).toBeTruthy();
  });

  it("checks the code format, then signs in with it", async () => {
    const harness = await openSignIn();
    await fireEvent.press(screen.getByRole("tab", { name: "One-time code" }));
    await sendCodeTo("vikram@example.in");
    const codeField = await screen.findByLabelText("6-digit verification code");

    await fireEvent.changeText(codeField, "12");
    await fireEvent.press(screen.getByRole("button", { name: "Verify and sign in" }));
    expect(await screen.findByText("Enter the 6-digit verification code.")).toBeTruthy();
    expect(harness.api.signInWithCode).not.toHaveBeenCalled();

    await fireEvent.changeText(codeField, "482913");
    await fireEvent.press(screen.getByRole("button", { name: "Verify and sign in" }));
    await waitFor(() =>
      expect(harness.api.signInWithCode).toHaveBeenCalledWith({ email: "vikram@example.in", code: "482913" }),
    );
    await waitFor(() => expect(harness.storage.setSessionToken).toHaveBeenCalledWith("session-token-3"));
  });

  it("shows the server's message for a wrong or expired code", async () => {
    const harness = await openSignIn();
    harness.api.signInWithCode.mockRejectedValue(
      new ApiClientError(401, "UNAUTHORIZED", "Invalid or expired verification code."),
    );
    await fireEvent.press(screen.getByRole("tab", { name: "One-time code" }));
    await sendCodeTo("vikram@example.in");

    await fireEvent.changeText(await screen.findByLabelText("6-digit verification code"), "000000");
    await fireEvent.press(screen.getByRole("button", { name: "Verify and sign in" }));

    expect(await screen.findByText("Invalid or expired verification code.")).toBeTruthy();
  });

  it("can send a new code", async () => {
    const harness = await openSignIn();
    await fireEvent.press(screen.getByRole("tab", { name: "One-time code" }));
    await sendCodeTo("vikram@example.in");

    await fireEvent.press(await screen.findByRole("button", { name: "Resend code" }));

    await waitFor(() => expect(harness.api.requestCode).toHaveBeenCalledTimes(2));
  });

  it("asks for a new code when the email is changed", async () => {
    await openSignIn();
    await fireEvent.press(screen.getByRole("tab", { name: "One-time code" }));
    await sendCodeTo("vikram@example.in");
    await screen.findByLabelText("6-digit verification code");

    await fireEvent.changeText(screen.getByLabelText("Email address"), "someone@example.in");

    expect(screen.queryByLabelText("6-digit verification code")).toBeNull();
    expect(screen.getByRole("button", { name: "Send verification code" })).toBeTruthy();
  });
});

describe("forgot password", () => {
  it("resets the password with an emailed code and returns to password sign-in", async () => {
    const harness = await openSignIn();
    await fireEvent.press(screen.getByRole("button", { name: "Forgot password?" }));
    expect(screen.getByRole("header", { name: "Reset your password" })).toBeTruthy();

    await sendCodeTo("vikram@example.in");
    await waitFor(() =>
      expect(harness.api.requestCode).toHaveBeenCalledWith({ email: "vikram@example.in", purpose: "password_reset" }),
    );

    await fireEvent.changeText(await screen.findByLabelText("6-digit verification code"), "482913");
    await fireEvent.changeText(screen.getByLabelText("New password"), "short");
    await fireEvent.press(screen.getByRole("button", { name: "Verify and update password" }));
    expect(await screen.findByText("Enter a new password of at least 8 characters.")).toBeTruthy();
    expect(harness.api.resetPassword).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("New password"), "NewPass@2026");
    await fireEvent.press(screen.getByRole("button", { name: "Verify and update password" }));

    await waitFor(() =>
      expect(harness.api.resetPassword).toHaveBeenCalledWith({
        email: "vikram@example.in",
        code: "482913",
        newPassword: "NewPass@2026",
      }),
    );
    expect(await screen.findByText("Password updated. Sign in with your new password.")).toBeTruthy();
    expect(screen.getByRole("header", { name: "Welcome back" })).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(harness.storage.setSessionToken).not.toHaveBeenCalled();
  });

  it("can go back to sign in without resetting", async () => {
    await openSignIn();
    await fireEvent.press(screen.getByRole("button", { name: "Forgot password?" }));
    await fireEvent.press(screen.getByRole("button", { name: "Back to sign in" }));

    expect(screen.getByRole("header", { name: "Welcome back" })).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
  });
});
