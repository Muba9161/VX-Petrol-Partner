import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Avatar, Banner, Button, Chip, Row, Switch } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { describeFailure } from "@/features/auth/form-errors";
import { roleLabels } from "@/features/auth/roles";

/** Who is signed in, their roles, fingerprint sign-in and sign out. Used on a page and in a sheet. */
export function AccountPanel() {
  const { session, biometric, fingerprintEnabled, enableFingerprint, disableFingerprint, signOut } =
    useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!session) return null;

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
    <View style={styles.panel}>
      <View style={styles.who}>
        <Avatar name={session.user.name} index={1} size={48} />
        <View style={styles.whoText}>
          <AppText variant="heading">{session.user.name}</AppText>
          {session.organization ? <AppText variant="lead">{session.organization.name}</AppText> : null}
        </View>
      </View>
      <View style={styles.roles}>
        {roleLabels(session).map((role) => (
          <Chip key={role} label={role} tone="success" />
        ))}
      </View>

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
      <Button label="Sign out" icon="logout" variant="ghost" onPress={signOut} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 14 },
  who: { flexDirection: "row", alignItems: "center", gap: 14 },
  whoText: { flex: 1 },
  roles: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
