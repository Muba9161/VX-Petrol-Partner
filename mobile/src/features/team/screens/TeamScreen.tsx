import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  AppText,
  Avatar,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  Input,
  PermissionState,
  Row,
  Skeleton,
} from "@/components/ui";
import { AttendantLayout } from "@/features/attendant/components/AttendantLayout";
import { teamIsTab } from "@/features/attendant/tabs";
import { useAuth } from "@/features/auth/AuthProvider";
import { canSeeTeam } from "@/features/auth/screen-access";
import { useActiveOutlet } from "@/features/outlets/ActiveOutletProvider";
import { ApiClientError, errorMessage } from "@/lib/api/errors";
import { formatDate, formatMobile } from "@/lib/format";
import { InviteSheet } from "../components/InviteSheet";
import { MemberSheet } from "../components/MemberSheet";
import { TeamFilterChips } from "../components/TeamFilterChips";
import { useTeam } from "../hooks/useTeam";
import type { PendingInvite, Team } from "../schemas";
import {
  filterInvites,
  filterMembers,
  isFiltered,
  NO_FILTERS,
  STATUS_CHIP,
  teamSummary,
  type TeamFilters,
} from "../team-model";

const ASK_WHO = "your outlet owner or HR";

/** The web portal's Team page: members, their roles and access, invites and pending invites. */
export function TeamScreen() {
  const { session } = useAuth();
  const allowed = canSeeTeam(session);
  const team = useTeam(allowed);
  const data = team.data;

  return (
    <AttendantLayout
      kicker="Team"
      title="Your team"
      lead={data ? teamSummary(data.members.length, data.pendingInvites.length) : "Your staff and their access."}
      leadWithOutlet={false}
      outletSwitcher={false}
      // Outlet managers open Team from More; for everyone else it is a tab.
      {...(teamIsTab(session) ? {} : { back: { label: "More", onPress: () => router.navigate("/more") } })}
    >
      {!allowed ? (
        <PermissionState askWho={ASK_WHO} />
      ) : team.isPending ? (
        <View style={styles.stack}>
          <Skeleton height={64} />
          <Skeleton height={64} />
          <Skeleton height={64} />
        </View>
      ) : team.isError ? (
        team.error instanceof ApiClientError && team.error.status === 403 ? (
          <PermissionState askWho={ASK_WHO} />
        ) : (
          <ErrorState message={errorMessage(team.error, "Could not load team.")} onRetry={() => team.refetch()} />
        )
      ) : (
        <TeamBody team={team.data} />
      )}
    </AttendantLayout>
  );
}

function TeamBody({ team }: { team: Team }) {
  const { outlets } = useActiveOutlet();
  const [filters, setFilters] = useState<TeamFilters>(NO_FILTERS);
  const [openId, setOpenId] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const canInvite = team.invitableRoles.length > 0;

  const members = filterMembers(team.members, filters);
  const invites = filterInvites(team.pendingInvites, filters.query);
  const filtered = isFiltered(filters);
  // Read from the latest list so the sheet shows a role or access change straight away.
  const open = team.members.find((m) => m.id === openId) ?? null;

  return (
    <View style={styles.stack}>
      {canInvite ? <Button label="Invite staff" icon="plus" onPress={() => setInviting(true)} /> : null}

      <Input
        label="Search team"
        placeholder="Search by name or mobile"
        value={filters.query}
        onChangeText={(query) => setFilters((current) => ({ ...current, query }))}
        autoCapitalize="none"
        returnKeyType="search"
      />
      <TeamFilterChips members={team.members} outlets={outlets} filters={filters} onChange={setFilters} />

      <View style={styles.section} accessibilityLabel="Team members">
        <AppText variant="kicker">Members</AppText>
        {members.length === 0 ? (
          filtered ? (
            <EmptyState
              title="No one found"
              message="No team member matches these filters."
              actionLabel="Clear filters"
              onAction={() => setFilters(NO_FILTERS)}
            />
          ) : (
            <EmptyState
              title="No one found"
              message="Invite your managers, supervisors, and fuel attendants."
              {...(canInvite ? { actionLabel: "Invite staff", onAction: () => setInviting(true) } : {})}
            />
          )
        ) : (
          members.map((member, index) => {
            const chip = STATUS_CHIP[member.status];
            return (
              <Row
                key={member.id}
                title={member.name}
                meta={`${member.role} · ${member.outletLabel}`}
                leading={<Avatar name={member.name} index={index} />}
                trailing={<Chip label={chip.label} tone={chip.tone} />}
                onPress={() => setOpenId(member.id)}
              />
            );
          })
        )}
      </View>

      {invites.length > 0 ? <PendingInvites invites={invites} /> : null}

      <MemberSheet member={open} invitableRoles={team.invitableRoles} onClose={() => setOpenId(null)} />
      {canInvite ? (
        <InviteSheet visible={inviting} invitableRoles={team.invitableRoles} onClose={() => setInviting(false)} />
      ) : null}
    </View>
  );
}

function PendingInvites({ invites }: { invites: readonly PendingInvite[] }) {
  return (
    <View style={styles.section} accessibilityLabel="Pending invites">
      <AppText variant="kicker">Pending invites</AppText>
      <AppText variant="heading">Awaiting password setup</AppText>
      {invites.map((invite) => (
        <Row
          key={invite.id}
          title={`${invite.name} · ${invite.role}`}
          meta={`${formatMobile(invite.mobile)} · ${invite.outletLabel} · expires ${formatDate(new Date(invite.expiresAt))}`}
          trailing={<Chip label="Invite pending" tone="attention" />}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  section: { gap: 10 },
});
