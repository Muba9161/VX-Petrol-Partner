import { useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { AppText, Banner, Button, ChoiceChips, Input, Modal, Surface, useToast } from "@/components/ui";
import type { MembershipRole } from "@/features/auth/roles";
import { useActiveOutlet } from "@/features/outlets/ActiveOutletProvider";
import { ApiClientError, errorMessage } from "@/lib/api/errors";
import { mobileDigits } from "@/lib/format";
import { fonts } from "@/theme/tokens";
import { useInviteStaff } from "../hooks/useTeam";
import type { InviteResult } from "../schemas";
import {
  checkInvite,
  defaultInviteRole,
  ORG_WIDE,
  ORG_WIDE_ROLES,
  type InviteErrors,
  type InviteValues,
} from "../team-model";

interface InviteSheetProps {
  visible: boolean;
  invitableRoles: readonly MembershipRole[];
  onClose: () => void;
}

/** The web app's invite dialog, as a sheet: the form, then the onboarding link to share. */
export function InviteSheet({ visible, invitableRoles, onClose }: InviteSheetProps) {
  const [result, setResult] = useState<InviteResult | null>(null);
  // A fresh form each time the sheet opens.
  const [round, setRound] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setResult(null);
      setRound((n) => n + 1);
    }
  }

  return (
    <Modal visible={visible} title={result ? "Invite link ready" : "Invite staff"} onClose={onClose}>
      {result ? (
        <InviteLink result={result} onDone={onClose} />
      ) : (
        <InviteForm key={round} invitableRoles={invitableRoles} onInvited={setResult} onCancel={onClose} />
      )}
    </Modal>
  );
}

function InviteForm({
  invitableRoles,
  onInvited,
  onCancel,
}: {
  invitableRoles: readonly MembershipRole[];
  onInvited: (result: InviteResult) => void;
  onCancel: () => void;
}) {
  const toast = useToast();
  const invite = useInviteStaff();
  const { outlets, outlet: active } = useActiveOutlet();
  const [values, setValues] = useState<InviteValues>(() => {
    const role = defaultInviteRole(invitableRoles);
    return { name: "", mobile: "", role, outlet: startingOutlet(role, active?.id ?? outlets[0]?.id) };
  });
  const [errors, setErrors] = useState<InviteErrors>({});
  const orgWide = ORG_WIDE_ROLES.includes(values.role);

  const outletOptions = [
    ...(orgWide ? [{ value: ORG_WIDE, label: "All outlets" }] : []),
    ...outlets.map((o) => ({ value: o.id, label: o.label })),
  ];

  function set<K extends keyof InviteValues>(field: K, value: InviteValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function pickRole(role: MembershipRole) {
    setValues((current) => {
      // Business-wide roles start with every outlet; outlet roles need one picked.
      const outlet = ORG_WIDE_ROLES.includes(role)
        ? ORG_WIDE
        : current.outlet === ORG_WIDE
          ? (active?.id ?? outlets[0]?.id ?? ORG_WIDE)
          : current.outlet;
      return { ...current, role, outlet };
    });
  }

  function submit() {
    const checked = checkInvite(values);
    if ("errors" in checked) return setErrors(checked.errors);
    setErrors({});
    invite.mutate(checked.input, {
      onSuccess: (result) => {
        toast.show("Invite created", `Share the onboarding link with ${result.invite.name}.`);
        onInvited(result);
      },
      onError: (problem) => setErrors(serverErrors(problem)),
    });
  }

  const busy = invite.isPending;
  return (
    <View style={styles.stack}>
      {errors.form ? <Banner tone="error" message={errors.form} /> : null}
      <Input
        label="Full name"
        placeholder="e.g. Rohit V."
        value={values.name}
        onChangeText={(text) => set("name", text)}
        autoComplete="name"
        error={errors.name}
      />
      <Input
        label="Mobile number"
        prefix="+91"
        placeholder="10-digit mobile number"
        keyboardType="number-pad"
        maxLength={10}
        value={values.mobile}
        onChangeText={(text) => set("mobile", mobileDigits(text))}
        error={errors.mobile}
      />
      <ChoiceChips
        label="Role"
        options={invitableRoles.map((value) => ({ value, label: value }))}
        selected={[values.role]}
        onToggle={pickRole}
      />
      <ChoiceChips
        label="Outlet"
        options={outletOptions}
        selected={[values.outlet]}
        onToggle={(outlet) => set("outlet", outlet)}
        error={errors.outletId}
      />
      <AppText variant="meta">Aadhaar and PAN are never mandatory for staff.</AppText>
      <Button label={busy ? "Creating invite…" : "Create invite"} icon="plus" loading={busy} onPress={submit} />
      <Button label="Cancel" variant="ghost" disabled={busy} onPress={onCancel} />
    </View>
  );
}

function InviteLink({ result, onDone }: { result: InviteResult; onDone: () => void }) {
  const toast = useToast();

  async function share() {
    try {
      await Share.share({ message: `Join our team on Petrol Partner: ${result.inviteUrl}` });
    } catch (problem) {
      toast.show("Could not share", errorMessage(problem, "Copy the link and send it yourself."), "error");
    }
  }

  return (
    <View style={styles.stack}>
      <Banner tone="success" message="Send this onboarding link so your teammate can set their password." />
      <Surface>
        <AppText variant="kicker">Onboarding link (expires in 7 days)</AppText>
        <AppText variant="meta" color="strong" selectable style={styles.url}>
          {result.inviteUrl}
        </AppText>
      </Surface>
      <Button label="Share link" icon="upload" onPress={share} />
      <Button label="Done" variant="ghost" onPress={onDone} />
    </View>
  );
}

function startingOutlet(role: MembershipRole, outletId: string | undefined): string {
  return ORG_WIDE_ROLES.includes(role) || !outletId ? ORG_WIDE : outletId;
}

const FIELDS = ["name", "mobile", "outletId"] as const;

/**
 * The server's messages under the fields they belong to. A message for a field this form does not
 * show, or no field messages at all, becomes one message for the whole form.
 */
function serverErrors(problem: unknown): InviteErrors {
  const fallback = errorMessage(problem, "Unable to create invite. Please try again.");
  const fields = problem instanceof ApiClientError ? (problem.fieldErrors ?? {}) : {};
  const errors: InviteErrors = {};
  let unplaced = false;
  for (const [field, message] of Object.entries(fields)) {
    const known = FIELDS.find((f) => f === field);
    if (known) errors[known] = message;
    else unplaced = true;
  }
  if (unplaced || Object.keys(errors).length === 0) errors.form = fallback;
  return errors;
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  url: { fontFamily: fonts.bodyMedium, fontSize: 13 },
});
