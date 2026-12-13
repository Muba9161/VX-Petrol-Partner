import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Avatar, Banner, Button, Chip, Glass, Row, Screen, Switch } from "@/components/ui";
import { greeting } from "@/lib/format";
import { useAuth } from "@/features/auth/AuthProvider";
import { describeFailure } from "@/features/auth/form-errors";
import { roleLabels } from "@/features/auth/roles";

/** Who is signed in, their roles, fingerprint sign-in and sign out. */
export function AccountScreen() {
  const { session, biometric, fingerprintEnabled, enableFingerprint, disableFingerprint, signOut } =
    useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!session) return null;
  const roles = roleLabels(session);

  async function toggleFingerprint(next: boolean) {
    setBusy(true);
    setMessage(null);
    try {
      if (next) await enableFingerprint();
      else await disableFingerprint();
    } catch (error) {
      setMessage(describeFailure(error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen withTabBar>
      <AppText variant="kicker">{greeting(new Date().getHours())}</AppText>
      <View style={styles.who}>
        <Avatar name={session.user.name} size={48} />
        <View style={styles.whoText}>
          <AppText variant="title">{session.user.name}</AppText>
          {session.organization ? <AppText variant="lead">{session.organization.name}</AppText> : null}
        </View>
      </View>
      <View style={styles.roles}>
        {roles.map((role) => (
          <Chip key={role} label={role} tone="success" />
        ))}
      </View>

      <Glass>
        <View style={styles.card}>
          <AppText variant="heading">Account</AppText>
          {message ? <Banner tone="error" message={message} /> : null}
          {biometric === "ready" || fingerprintEnabled ? (
            <Row
              icon="fingerprint"
              title="Fingerprint sign-in"
              meta={fingerprintEnabled ? "On for this phone" : "Off"}
              trailing={
                <Switch
                  value={fingerprintEnabled}
                  onValueChange={toggleFingerprint}
                  label="Fingerprint sign-in"
                  disabled={busy}
                />
              }
            />
          ) : (
            <Banner
              tone="neutral"
              message={
                biometric === "not_enrolled"
                  ? "Add a fingerprint in your phone's settings to turn on fingerprint sign-in."
                  : "This phone doesn't support fingerprint sign-in."
              }
            />
          )}
          <Button label="Sign out" variant="ghost" onPress={signOut} />
        </View>
      </Glass>
    </Screen>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: "row", alignItems: "center", gap: 14 },
  whoText: { flex: 1 },
  roles: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  card: { gap: 14 },
});
