"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { SelectField, TextField } from "@/components/ui/Fields";
import { MOBILE_RE } from "@/lib/format";
import { useApp } from "@/state/AppStore";
import { ROLES, type Role } from "@/types/domain";

export function InviteDialog({ defaultOutlet, onClose }: { defaultOutlet: string; onClose: () => void }) {
  const { state, dispatch, toast } = useApp();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: Record<string, string> = {};
    if (v("name").length < 2) errs.name = "Enter the person's name.";
    if (!MOBILE_RE.test(v("mobile"))) errs.mobile = "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.";
    if (state.team.some((m) => m.mobile === v("mobile"))) errs.mobile = "This mobile number is already on your team.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setTimeout(() => {
      dispatch({ type: "addMember", member: { id: `m${Date.now()}`, name: v("name"), mobile: v("mobile"), role: v("role") as Role, outletId: v("outlet"), state: "invited", since: "Invite sent" } });
      toast("Invite sent", `${v("name")} will get an SMS on +91 ${v("mobile")}.`);
      onClose();
    }, 500);
  };

  return (
    <Modal title="Invite staff" onClose={onClose}>
      <form onSubmit={submit} noValidate className="stack g14">
        <TextField label="Full name" name="name" placeholder="e.g. Rohit V." error={errors.name} />
        <div className="field">
          <label className="label" htmlFor="inv-mobile">Mobile number</label>
          <div style={{ display: "flex", gap: 8 }}>
            <span className="prefix" aria-hidden="true">+91</span>
            <input id="inv-mobile" name="mobile" type="tel" inputMode="numeric" maxLength={10} className="input" placeholder="10-digit mobile number" aria-invalid={!!errors.mobile} />
          </div>
          {errors.mobile ? <span className="errtext" role="alert">{errors.mobile}</span> : null}
        </div>
        <div className="duo" style={{ gap: 14 }}>
          <SelectField label="Role" name="role" defaultValue="Fuel attendant">{ROLES.filter((r) => r !== "Owner").map((r) => <option key={r}>{r}</option>)}</SelectField>
          <SelectField label="Outlet" name="outlet" defaultValue={defaultOutlet}>{state.outlets.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</SelectField>
        </div>
        <p className="meta" style={{ margin: 0 }}>Aadhaar and PAN are never mandatory for staff.</p>
        <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" busy={busy}>Send invite</Button>
        </div>
      </form>
    </Modal>
  );
}
