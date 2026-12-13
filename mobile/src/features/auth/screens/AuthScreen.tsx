import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Banner, BrandMark, Button, Glass, Screen, Tabs } from "@/components/ui";
import { useAuth } from "../AuthProvider";
import { RegisterForm } from "../components/RegisterForm";
import { SignInForm } from "../components/SignInForm";

type AuthTab = "signin" | "register";

const TABS = [
  { value: "signin", label: "Sign in" },
  { value: "register", label: "Create account" },
] as const;

export function AuthScreen() {
  const { fingerprintEnabled, notice } = useAuth();
  const [tab, setTab] = useState<AuthTab>("signin");
  const signingIn = tab === "signin";

  return (
    <Screen>
      <View style={styles.brand}>
        <BrandMark />
        <View>
          <AppText variant="heading">Petrol Partner</AppText>
          <AppText variant="meta">by VorldX</AppText>
        </View>
      </View>

      {notice ? <Banner tone="neutral" message={notice} /> : null}

      <Glass>
        <View style={styles.card}>
          <Tabs options={TABS} value={tab} onChange={setTab} />
          <View style={styles.heading}>
            <AppText variant="title">{signingIn ? "Welcome back" : "Create your account"}</AppText>
            <AppText variant="lead">
              {signingIn
                ? "Sign in with your email or mobile number."
                : "Set up your business to manage your outlets."}
            </AppText>
          </View>
          {signingIn ? <SignInForm /> : <RegisterForm />}
          {fingerprintEnabled && signingIn ? <FingerprintShortcut /> : null}
        </View>
      </Glass>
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
      <Button label="Use fingerprint" variant="ghost" onPress={tryFingerprint} />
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
  brand: { flexDirection: "row", alignItems: "center", gap: 12 },
  card: { gap: 18 },
  heading: { gap: 6 },
  shortcut: { gap: 8 },
});
