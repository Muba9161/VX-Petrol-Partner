import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Avatar, Button, Chip, ChoiceChips, Modal, Row, useToast } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import type { MembershipRole } from "@/features/auth/roles";
import { errorMessage } from "@/lib/api/errors";
import { formatMobile } from "@/lib/format";
import { fonts } from "@/theme/tokens";
import { useUpdateMember } from "../hooks/useTeam";
import type { TeamMember } from "../schemas";
import { memberAccess, STATUS_CHIP } from "../team-model";

interface MemberSheetProps {
  /** The member to show, or null when the sheet is closed. */
  member: TeamMember | null;
  invitableRoles: readonly MembershipRole[];
  onClose: () => void;
}

/** One team member: their details, and changing their role or access where the person may. */
export function MemberSheet({ member, invitableRoles, onClose }: MemberSheetProps) {
  // Keep showing the last member while the sheet slides closed.
  const [shown, setShown] = useState(member);
  if (member !== null && member !== shown) setShown(member);

  return (
    <Modal visible={member !== null} title="Team member" onClose={onClose}>
      {shown ? <MemberDetails key={shown.id} member={shown} invitableRoles={invitableRoles} onDone={onClose} /> : null}
    </Modal>
  );
}

function MemberDetails({
  member,
  invitableRoles,
  onDone,
}: {
  member: TeamMember;
  invitableRoles: readonly MembershipRole[];
  onDone: () => void;
}) {
  const { session } = useAuth();
  const toast = useToast();
  const update = useUpdateMember();
  const [confirming, setConfirming] = useState(false);
  const access = memberAccess(session, member, invitableRoles);
  const chip = STATUS_CHIP[member.status];
  const deactivated = member.status === "deactivated";
  // The member's own role stays listed even when the person could not give it to someone else.
  const roleOptions = (access.roles.includes(member.role) ? access.roles : [member.role, ...access.roles]).map(
    (value) => ({ value, label: value }),
  );

  function changeRole(role: MembershipRole) {
    if (role === member.role || update.isPending) return;
    update.mutate(
      { membershipId: member.id, change: { role } },
      {
        onSuccess: () => toast.show("Role updated", `${member.name} is now ${role}.`),
        onError: (problem) => toast.show("Role update failed", errorMessage(problem, "Could not update role."), "error"),
      },
    );
  }

  function toggleAccess() {
    const status = deactivated ? "active" : "deactivated";
    update.mutate(
      { membershipId: member.id, change: { status } },
      {
        onSuccess: () => {
          toast.show(status === "deactivated" ? "Access deactivated" : "Access restored", member.name);
          onDone();
        },
        onError: (problem) =>
          toast.show("Action failed", errorMessage(problem, "Could not update member access."), "error"),
        onSettled: () => setConfirming(false),
      },
    );
  }

  return (
    <View style={styles.stack}>
      <View style={styles.head}>
        <Avatar name={member.name} size={56} />
        <View style={styles.headText}>
          <AppText variant="heading" style={styles.name}>
            {member.name}
          </AppText>
          <Chip label={chip.label} tone={chip.tone} />
        </View>
      </View>

      <View style={styles.details}>
        <Row title={member.role} meta="Role" />
        <Row title={formatMobile(member.mobile)} meta="Mobile" />
        <Row title={member.outletLabel} meta="Outlet" />
      </View>

      {access.roles.length > 0 && !deactivated ? (
        <ChoiceChips label="Change role" options={roleOptions} selected={[member.role]} onToggle={changeRole} />
      ) : null}

      {access.toggle ? (
        confirming ? (
          <View style={styles.confirm} accessibilityLiveRegion="polite">
            <AppText variant="heading">{deactivated ? `Restore ${member.name}?` : `Deactivate ${member.name}?`}</AppText>
            <AppText variant="lead">
              {deactivated
                ? `${member.name} will regain access to ${member.outletLabel}.`
                : `They will lose access to ${member.outletLabel} straight away. Their past attendance and logs stay on record.`}
            </AppText>
            <Button
              label={deactivated ? "Reactivate" : "Deactivate"}
              variant={deactivated ? "primary" : "danger"}
              loading={update.isPending}
              onPress={toggleAccess}
            />
            <Button label="Cancel" variant="ghost" disabled={update.isPending} onPress={() => setConfirming(false)} />
          </View>
        ) : (
          <Button
            label={deactivated ? "Reactivate" : "Deactivate"}
            variant={deactivated ? "primary" : "danger"}
            onPress={() => setConfirming(true)}
          />
        )
      ) : null}

      {!confirming ? <Button label="Close" variant="ghost" onPress={onDone} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  head: { flexDirection: "row", alignItems: "center", gap: 14 },
  headText: { flex: 1, gap: 6 },
  name: { fontFamily: fonts.display },
  details: { gap: 10 },
  confirm: { gap: 12 },
});
