import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Banner, BrandMark, Button, Glass, Icon, Screen } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { useAuth } from "../AuthProvider";

const FAILED_MESSAGE = "Fingerprint wasn't recognised. Try again or use your password.";
const OFFLINE_MESSAGE = "Can't reach the server. Check your connection and try again.";

/** Shown at launch when fingerprint sign-in is on. Asks for the fingerprint straight away. */
export function UnlockScreen() {
  const { colors } = useTheme();
  const { unlock, skipFingerprint, resetFingerprintOnPhone } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const prompted = useRef(false);

  async function attempt() {
    setBusy(true);
    setMessage(null);
    try {
      if ((await unlock()) === "failed") {
        setFailures((count) => count + 1);
        setMessage(FAILED_MESSAGE);
      }
    } catch {
      setMessage(OFFLINE_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (prompted.current) return;
    prompted.current = true;
    attempt();
    // Runs once when the screen opens; later attempts come from the button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Screen>
      <View style={styles.brand}>
        <BrandMark />
        <AppText variant="heading">Petrol Partner</AppText>
      </View>
      <Glass>
        <View style={styles.card}>
          <View style={[styles.icon, { backgroundColor: colors.chip, borderColor: colors.chipBorder }]}>
            <Icon name="fingerprint" size={40} color={colors.accentText} />
          </View>
          <AppText variant="title" style={styles.centered}>
            Welcome back
          </AppText>
          <AppText variant="lead" style={styles.centered}>
            Touch the fingerprint sensor to sign in.
          </AppText>
          {message ? <Banner tone="attention" message={message} /> : null}
          <Button label="Use fingerprint" onPress={attempt} loading={busy} />
          <Button label="Use password instead" variant="ghost" onPress={skipFingerprint} />
          {failures >= 2 ? (
            <Button
              label="Turn off fingerprint on this phone"
              variant="ghost"
              size="sm"
              onPress={resetFingerprintOnPhone}
            />
          ) : null}
        </View>
      </Glass>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: "row", alignItems: "center", gap: 12 },
  card: { gap: 14, alignItems: "stretch" },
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
