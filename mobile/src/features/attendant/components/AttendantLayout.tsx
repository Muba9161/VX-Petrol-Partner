import type { ReactNode } from "react";
import { Pressable, StyleSheet } from "react-native";
import { AppText, Icon, Screen } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, MIN_TOUCH } from "@/theme/tokens";
import { AttendantHeader } from "./AttendantHeader";
import { ScreenHeader } from "./ScreenHeader";

interface AttendantLayoutProps {
  title: string;
  lead: string;
  /** Start the help line with the outlet name, as availability and checklist do on the web. */
  leadWithOutlet?: boolean;
  kicker?: string;
  children: ReactNode;
}

/** Shared frame of the signed-in screens, matching the web app: header card, title, content, sign out. */
export function AttendantLayout({ title, lead, leadWithOutlet = true, kicker, children }: AttendantLayoutProps) {
  return (
    <Screen withTabBar>
      <AttendantHeader />
      <ScreenHeader title={title} lead={lead} leadWithOutlet={leadWithOutlet} kicker={kicker} />
      {children}
      <SignOutLink />
    </Screen>
  );
}

function SignOutLink() {
  const { colors } = useTheme();
  const { signOut } = useAuth();
  return (
    <Pressable accessibilityRole="button" onPress={signOut} style={styles.signOut}>
      <Icon name="logout" size={16} color={colors.link} />
      <AppText variant="body" color="link" style={styles.signOutText}>
        Sign out
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  signOut: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: MIN_TOUCH,
    paddingHorizontal: 12,
    marginTop: 8,
  },
  signOutText: { fontFamily: fonts.bodySemiBold, fontSize: 14.5 },
});
