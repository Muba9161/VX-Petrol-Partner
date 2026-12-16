import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { AppText, Icon, PermissionState, Row } from "@/components/ui";
import { AttendantLayout } from "@/features/attendant/components/AttendantLayout";
import { teamIsTab } from "@/features/attendant/tabs";
import { useAuth } from "@/features/auth/AuthProvider";
import { can } from "@/features/auth/permissions";
import { canSeeOutlets, canSeeSaarthi, canSeeTeam } from "@/features/auth/screen-access";
import { operationsSections, sectionsSummary } from "@/features/operations/operations-model";
import { useActiveOutlet } from "@/features/outlets/ActiveOutletProvider";
import { useTeam } from "@/features/team/hooks/useTeam";
import { useTheme } from "@/theme/ThemeProvider";

/** The approved prototype's More tab: the pages that do not have a tab of their own. */
export function MoreScreen() {
  const { session } = useAuth();
  const { colors } = useTheme();
  const { outlets, loading } = useActiveOutlet();
  // Team is listed here only when it has no tab (an outlet manager's bar is full).
  const teamHere = canSeeTeam(session) && !teamIsTab(session);
  const team = useTeam(teamHere);
  const operations = operationsSections(session);
  const chevron = <Icon name="chevronRight" size={18} color={colors.muted} />;

  const count = `${outlets.length} ${outlets.length === 1 ? "outlet" : "outlets"}`;
  const outletsMeta = loading ? "Your outlets" : can(session, "outlets:write") ? `${count} · add or edit` : count;
  const members = team.data?.members.length;
  const teamMeta =
    members === undefined ? "Your staff and invites" : `${members} ${members === 1 ? "member" : "members"} · invite or manage`;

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
            trailing={chevron}
          />
          {operations.length > 0 ? (
            <Row
              icon="wrench"
              title="Operations"
              meta={sectionsSummary(operations)}
              onPress={() => router.navigate("/operations")}
              trailing={chevron}
            />
          ) : null}
          {canSeeSaarthi(session) ? (
            <Row
              icon="signal"
              title="Saarthi listing"
              meta="Eligibility, driver preview and sync"
              onPress={() => router.navigate("/saarthi")}
              trailing={chevron}
            />
          ) : null}
          {teamHere ? (
            <Row icon="users" title="Team" meta={teamMeta} onPress={() => router.navigate("/team")} trailing={chevron} />
          ) : null}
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
