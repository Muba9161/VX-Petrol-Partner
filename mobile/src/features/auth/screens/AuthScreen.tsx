import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText, Banner, BrandMark, Button, Glass, Screen, Tabs } from "@/components/ui";
import { fonts, MIN_TOUCH } from "@/theme/tokens";
import { useAuth } from "../AuthProvider";
import { RegisterForm } from "../components/RegisterForm";
import { SignInForm } from "../components/SignInForm";

type AuthTab = "signin" | "register";

const TABS = [
  { value: "signin", label: "Sign in" },
  { value: "register", label: "Create account" },
] as const;

/** Copy from the web app's sign-in dialog. */
const COPY: Record<AuthTab, { title: string; lead: string; switchPrompt: string; switchAction: string }> = {
  signin: {
    title: "Welcome back",
    lead: "Sign in to manage your outlets, team and Saarthi listing.",
    switchPrompt: "New to Petrol Partner? ",
    switchAction: "Create an account",
  },
  register: {
    title: "Create your owner account",
    lead: "Founding offer: 50% off your first outlet for 12 months.",
    switchPrompt: "Already have an account? ",
    switchAction: "Sign in",
  },
};

export function AuthScreen() {
  const { fingerprintEnabled, notice } = useAuth();
  const [tab, setTab] = useState<AuthTab>("signin");
  const copy = COPY[tab];
  const signingIn = tab === "signin";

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
          <Tabs options={TABS} value={tab} onChange={setTab} />
          <View style={styles.heading}>
            <AppText variant="heading" accessibilityRole="header" style={styles.title}>
              {copy.title}
            </AppText>
            <AppText variant="lead">{copy.lead}</AppText>
          </View>
          {signingIn ? <SignInForm /> : <RegisterForm />}
          {fingerprintEnabled && signingIn ? <FingerprintShortcut /> : null}
          <View style={styles.switchRow}>
            <AppText variant="meta" color="muted" style={styles.switchText}>
              {copy.switchPrompt}
            </AppText>
            <Pressable
              accessibilityRole="button"
              onPress={() => setTab(signingIn ? "register" : "signin")}
              style={styles.switchButton}
            >
              <AppText variant="meta" color="link" style={styles.switchAction}>
                {copy.switchAction}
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
  heading: { gap: 4 },
  title: { fontSize: 22, lineHeight: 26 },
  shortcut: { gap: 8 },
  switchRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center" },
  switchText: { fontSize: 13.5 },
  switchButton: { minHeight: MIN_TOUCH, justifyContent: "center" },
  switchAction: { fontFamily: fonts.bodySemiBold, fontSize: 13.5 },
  footer: { textAlign: "center", marginTop: 4 },
});
