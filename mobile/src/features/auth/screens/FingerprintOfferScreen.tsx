import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Banner, Button, Glass, Icon, Screen } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { describeFailure } from "../form-errors";
import { useAuth } from "../AuthProvider";

/** Offered once after the first password sign-in on a phone that can do fingerprint. */
export function FingerprintOfferScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { enableFingerprint, declineFingerprint } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function turnOn() {
    setBusy(true);
    setMessage(null);
    try {
      if (await enableFingerprint()) router.replace("/");
    } catch (error) {
      setMessage(describeFailure(error).message);
    } finally {
      setBusy(false);
    }
  }

  async function notNow() {
    await declineFingerprint();
    router.replace("/");
  }

  return (
    <Screen>
      <Glass>
        <View style={styles.card}>
          <View style={[styles.icon, { backgroundColor: colors.chip, borderColor: colors.chipBorder }]}>
            <Icon name="fingerprint" size={40} color={colors.accentText} />
          </View>
          <AppText variant="title" style={styles.centered}>
            Sign in with your fingerprint
          </AppText>
          <AppText variant="lead" style={styles.centered}>
            Next time, open the app with a touch instead of typing your password. You can turn this
            off any time in Account.
          </AppText>
          {message ? <Banner tone="error" message={message} /> : null}
          <Button label="Turn on fingerprint" onPress={turnOn} loading={busy} />
          <Button label="Not now" variant="ghost" onPress={notNow} disabled={busy} />
        </View>
      </Glass>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  icon: {
    alignSelf: "center",
    width: 84,
    height: 84,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  centered: { textAlign: "center" },
});
