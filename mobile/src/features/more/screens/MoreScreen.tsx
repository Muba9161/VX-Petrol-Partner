import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { AppText, Icon, PermissionState, Row } from "@/components/ui";
import { AttendantLayout } from "@/features/attendant/components/AttendantLayout";
import { useAuth } from "@/features/auth/AuthProvider";
import { can } from "@/features/auth/permissions";
import { canSeeOutlets } from "@/features/auth/screen-access";
import { useActiveOutlet } from "@/features/outlets/ActiveOutletProvider";
import { useTheme } from "@/theme/ThemeProvider";

/** The approved prototype's More tab: the pages that do not have a tab of their own. */
export function MoreScreen() {
  const { session } = useAuth();
  const { colors } = useTheme();
  const { outlets, loading } = useActiveOutlet();

  const count = `${outlets.length} ${outlets.length === 1 ? "outlet" : "outlets"}`;
  const outletsMeta = loading ? "Your outlets" : can(session, "outlets:write") ? `${count} · add or edit` : count;

  return (
    <AttendantLayout kicker="More" title="Manage" lead="Your business settings." leadWithOutlet={false} outletSwitcher={false}>
      {canSeeOutlets(session) ? (
        <View style={styles.section} accessibilityLabel="Manage">
          <AppText variant="kicker">Manage</AppText>
          <Row
            icon="outlets"
            title="Outlets"
            meta={outletsMeta}
            onPress={() => router.navigate("/outlets")}
            trailing={<Icon name="chevronRight" size={18} color={colors.muted} />}
          />
        </View>
      ) : (
        <PermissionState askWho="the outlet owner" />
      )}
    </AttendantLayout>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
});
