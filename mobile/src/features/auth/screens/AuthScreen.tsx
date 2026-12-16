import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText, Banner, BrandMark, Button, FadeIn, Glass, Screen, Tabs } from "@/components/ui";
import { fonts, MIN_TOUCH } from "@/theme/tokens";
import { useAuth } from "../AuthProvider";
import { EmailCodeForm } from "../components/EmailCodeForm";
import { RegisterForm } from "../components/RegisterForm";
import { SignInForm } from "../components/SignInForm";

type AuthTab = "signin" | "register";
/** How to sign in, as on the web: password, a one-time code, or resetting the password. */
type SignInMethod = "password" | "code" | "reset";

const TABS = [
  { value: "signin", label: "Sign in" },
  { value: "register", label: "Create account" },
] as const;

const METHODS = [
  { value: "password", label: "Password" },
  { value: "code", label: "One-time code" },
] as const;

/** Copy from the web app's sign-in dialog. */
const HEADINGS: Record<SignInMethod | "register", { title: string; lead: string }> = {
  password: { title: "Welcome back", lead: "Sign in to manage your outlets, team and Saarthi listing." },
  code: { title: "Welcome back", lead: "Sign in with a 6-digit code sent to your email." },
  reset: {
    title: "Reset your password",
    lead: "Request a 6-digit code sent to your email to set a new password.",
  },
  register: {
    title: "Create your owner account",
    lead: "Founding offer: 50% off your first outlet for 12 months.",
  },
};

const SWITCH: Record<AuthTab, { prompt: string; action: string }> = {
  signin: { prompt: "New to Petrol Partner? ", action: "Create an account" },
  register: { prompt: "Already have an account? ", action: "Sign in" },
};

export function AuthScreen() {
  const { fingerprintEnabled, notice } = useAuth();
  const [tab, setTab] = useState<AuthTab>("signin");
  const [method, setMethod] = useState<SignInMethod>("password");
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const signingIn = tab === "signin";
  const heading = HEADINGS[signingIn ? method : "register"];
  const switcher = SWITCH[tab];

  function chooseTab(next: AuthTab) {
    setTab(next);
    setMethod("password");
    setStatusNote(null);
  }

  function chooseMethod(next: SignInMethod) {
    setMethod(next);
    setStatusNote(null);
  }

  return (
    <Screen>
      <View style={styles.brand}>
        <BrandMark />
        <View>
          <AppText variant="body" color="strong" style={styles.brandName}>
            Petrol Partner
          </AppText>
          <AppText variant="kicker" style={styles.brandKicker}>
            By VorldX
          </AppText>
        </View>
      </View>

      {notice ? <Banner tone="neutral" message={notice} /> : null}

      <Glass>
        <View style={styles.card}>
          <Tabs options={TABS} value={tab} onChange={chooseTab} />
          <View style={styles.heading}>
            <AppText variant="heading" accessibilityRole="header" style={styles.title}>
              {heading.title}
            </AppText>
            <AppText variant="lead">{heading.lead}</AppText>
          </View>
          {signingIn && method !== "reset" ? (
            <Tabs options={METHODS} value={method} onChange={chooseMethod} />
          ) : null}
          {statusNote ? <Banner tone="success" message={statusNote} /> : null}
          <FadeIn key={signingIn ? method : "register"} style={styles.forms}>
            {!signingIn ? <RegisterForm /> : null}
            {signingIn && method === "password" ? (
              <SignInForm onForgotPassword={() => chooseMethod("reset")} />
            ) : null}
            {signingIn && method === "code" ? <EmailCodeForm key="code" purpose="login" /> : null}
            {signingIn && method === "reset" ? (
              <>
                <EmailCodeForm
                  key="reset"
                  purpose="password_reset"
                  onPasswordReset={(message) => {
                    setMethod("password");
                    setStatusNote(message);
                  }}
                />
                <Button label="Back to sign in" variant="ghost" size="sm" onPress={() => chooseMethod("password")} />
              </>
            ) : null}
          </FadeIn>
          {fingerprintEnabled && signingIn && method !== "reset" ? <FingerprintShortcut /> : null}
          <View style={styles.switchRow}>
            <AppText variant="meta" color="muted" style={styles.switchText}>
              {switcher.prompt}
            </AppText>
            <Pressable
              accessibilityRole="button"
              onPress={() => chooseTab(signingIn ? "register" : "signin")}
              style={styles.switchButton}
            >
              <AppText variant="meta" color="link" style={styles.switchAction}>
                {switcher.action}
              </AppText>
            </Pressable>
          </View>
        </View>
      </Glass>

      <AppText variant="meta" style={styles.footer}>
        © 2026 VorldX · Made for India&apos;s fuel stations
      </AppText>
    </Screen>
  );
}

function FingerprintShortcut() {
  const { unlock, resetFingerprintOnPhone } = useAuth();
  const [failed, setFailed] = useState(false);

  async function tryFingerprint() {
    setFailed((await unlock()) === "failed");
  }

  return (
    <View style={styles.shortcut}>
      <Button label="Use fingerprint" icon="fingerprint" variant="ghost" onPress={tryFingerprint} />
      {failed ? (
        <Button
          label="Turn off fingerprint on this phone"
          variant="ghost"
          size="sm"
          onPress={resetFingerprintOnPhone}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 },
  brandName: { fontFamily: fonts.display, fontSize: 17, lineHeight: 21 },
  brandKicker: { fontSize: 10.5, letterSpacing: 1.6 },
  card: { gap: 16 },
  forms: { gap: 16 },
  heading: { gap: 4 },
  title: { fontSize: 22, lineHeight: 26 },
  shortcut: { gap: 8 },
  switchRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center" },
  switchText: { fontSize: 13.5 },
  switchButton: { minHeight: MIN_TOUCH, justifyContent: "center" },
  switchAction: { fontFamily: fonts.bodySemiBold, fontSize: 13.5 },
  footer: { textAlign: "center", marginTop: 4 },
});
