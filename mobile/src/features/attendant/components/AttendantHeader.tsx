import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText, Avatar, Glass, Modal, ThemeToggle } from "@/components/ui";
import { AccountPanel } from "@/features/account/components/AccountPanel";
import { useAuth } from "@/features/auth/AuthProvider";
import { canClockIn as rolesClockIn } from "@/features/auth/screen-access";
import { useActiveOutlet } from "@/features/outlets/ActiveOutletProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { useAttendance } from "../hooks/useAttendance";

/**
 * The web app's attendant header: avatar, name, shift status and outlet, and the theme toggle.
 * Tapping the name opens the account sheet (roles, fingerprint sign-in, sign out).
 */
export function AttendantHeader() {
  const { colors } = useTheme();
  const { session } = useAuth();
  const { outlet } = useActiveOutlet();
  const canClockIn = rolesClockIn(session);
  const attendance = useAttendance(canClockIn ? outlet?.id : undefined);
  const [accountOpen, setAccountOpen] = useState(false);

  if (!session) return null;
  const onShift = attendance.data?.activeLog != null;
  const outletLabel = outlet?.label ?? "No outlet assigned";
  // Roles that never clock in (owner, general manager, accountant) see only their outlet.
  const status = canClockIn ? `${onShift ? "On shift" : "Off shift"} · ${outletLabel}` : outletLabel;

  return (
    <>
      <Glass radius={22} padded={false}>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${session.user.name}, ${status}`}
            accessibilityHint="Opens your account"
            onPress={() => setAccountOpen(true)}
            style={styles.who}
          >
            <Avatar name={session.user.name} index={1} size={42} />
            <View style={styles.text}>
              <AppText variant="body" color="strong" style={styles.name} numberOfLines={1}>
                {session.user.name}
              </AppText>
              <View style={styles.status}>
                <View style={[styles.dot, { backgroundColor: onShift ? colors.ok : colors.unknown }]} />
                <AppText variant="meta" numberOfLines={1} style={styles.statusText}>
                  {status}
                </AppText>
              </View>
            </View>
          </Pressable>
          <ThemeToggle />
        </View>
      </Glass>
      <Modal visible={accountOpen} title="Your account" onClose={() => setAccountOpen(false)}>
        <AccountPanel />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingLeft: 12, paddingRight: 10 },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  text: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20 },
  status: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { flexShrink: 1 },
});
