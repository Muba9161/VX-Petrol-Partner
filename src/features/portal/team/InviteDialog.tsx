"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { MobileField, SelectField, TextField } from "@/components/ui/Fields";
import { useSafeTimeout } from "@/hooks/useSafeTimeout";
import { hasErrors, readForm } from "@/lib/validation";
import { useApp } from "@/state/AppStore";
import { ROLES, type OutletId, type Role } from "@/types/domain";
import { validateInvite, type InviteErrors } from "./invite.validation";

const SEND_MS = 500;
/** Owner is not offered when inviting staff. */
const INVITE_ROLES = ROLES.filter((r) => r !== "Owner");

export function InviteDialog({ defaultOutlet, onClose }: { defaultOutlet: OutletId; onClose: () => void }) {
  const { state, dispatch, toast } = useApp();
  const [errors, setErrors] = useState<InviteErrors>({});
  const [busy, setBusy] = useState(false);
  const schedule = useSafeTimeout();

  const submit = (e: FormEvent<HTMLFormElement>, close: () => void) => {
    e.preventDefault();
    const value = readForm(e.currentTarget);
    const errs = validateInvite(value, state.team);
    setErrors(errs);
    if (hasErrors(errs)) return;
    setBusy(true);
    schedule(() => {
      dispatch({ type: "addMember", member: { id: `m${Date.now()}`, name: value("name"), mobile: value("mobile"), role: value("role") as Role, outletId: value("outlet"), state: "invited", since: "Invite sent" } });
      toast("Invite sent", `${value("name")} will get an SMS on +91 ${value("mobile")}.`);
      close();
    }, SEND_MS);
  };

  return (
    <Modal title="Invite staff" onClose={onClose} dismissible={!busy}>
      {({ close }) => (
        <form onSubmit={(e) => submit(e, close)} noValidate className="flex flex-col gap-3.5">
          <TextField label="Full name" name="name" placeholder="e.g. Rohit V." error={errors.name} />
          <MobileField name="mobile" error={errors.mobile} />
          <div className="duo gap-3.5">
            <SelectField label="Role" name="role" defaultValue="Fuel attendant">{INVITE_ROLES.map((r) => <option key={r}>{r}</option>)}</SelectField>
            <SelectField label="Outlet" name="outlet" defaultValue={defaultOutlet}>{state.outlets.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</SelectField>
          </div>
          <p className="meta">Aadhaar and PAN are never mandatory for staff.</p>
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button onClick={close} disabled={busy}>Cancel</Button>
            <Button variant="primary" type="submit" busy={busy}>Send invite</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
