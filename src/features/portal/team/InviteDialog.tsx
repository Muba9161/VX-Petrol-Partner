"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { SelectField, TextField } from "@/components/ui/Fields";
import { ApiClientError } from "@/lib/api/client";
import { inviteStaffApi } from "@/lib/api/team.api";
import { MOBILE_RE } from "@/lib/format";
import { useApp } from "@/state/AppStore";
import type { Role } from "@/types/domain";

const ORG_WIDE_ROLES = new Set<Role>(["Owner", "General manager", "HR", "Accountant"]);

export function InviteDialog({
  defaultOutlet,
  invitableRoles,
  onClose,
  onInvited,
}: {
  defaultOutlet: string;
  invitableRoles: Role[];
  onClose: () => void;
  onInvited: () => void;
}) {
  const { state, toast } = useApp();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [selectedRole, setSelectedRole] = useState<Role>(
    invitableRoles.includes("Fuel attendant")
      ? "Fuel attendant"
      : (invitableRoles[0] ?? "Fuel attendant"),
  );
  const [busy, setBusy] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isOrgWide = ORG_WIDE_ROLES.has(selectedRole);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: Record<string, string> = {};
    if (v("name").length < 2) errs.name = "Enter the person's name.";
    if (!MOBILE_RE.test(v("mobile"))) {
      errs.mobile = "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.";
    }
    const outletId = v("outlet") || null;
    if (!isOrgWide && !outletId) {
      errs.outletId = "Select an outlet for this role.";
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const res = await inviteStaffApi({
        name: v("name"),
        mobile: v("mobile"),
        role: selectedRole,
        outletId,
      });
      setInviteUrl(res.inviteUrl);
      toast("Invite created", `Share the onboarding link with ${res.invite.name}.`);
      onInvited();
    } catch (err) {
      if (err instanceof ApiClientError) {
        const nextErrs: Record<string, string> = { ...(err.fieldErrors ?? {}) };
        if (!Object.keys(nextErrs).length) nextErrs._form = err.message;
        setErrors(nextErrs);
      } else {
        setErrors({ _form: "Unable to create invite. Please try again." });
      }
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast("Invite link copied");
    } catch {
      toast("Copy failed", "Select and copy the link manually.", "bad");
    }
  };

  return (
    <Modal title={inviteUrl ? "Invite link ready" : "Invite staff"} onClose={onClose}>
      {inviteUrl ? (
        <div className="stack g14">
          <div className="banner banner-t">
            <Icon name="check" size={18} />
            <span>Send this onboarding link so your teammate can set their password.</span>
          </div>
          <div className="cell" style={{ gap: 8 }}>
            <span className="kicker">Onboarding URL (expires in 7 days)</span>
            <code
              style={{
                fontSize: 12.5,
                wordBreak: "break-all",
                color: "var(--strong)",
                background: "transparent",
              }}
            >
              {inviteUrl}
            </code>
          </div>
          <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
            <Button onClick={copyLink} icon="check">
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="stack g14">
          {errors._form ? (
            <div className="banner banner-r" role="alert">
              <Icon name="alert" size={18} />
              <span>{errors._form}</span>
            </div>
          ) : null}
          <TextField label="Full name" name="name" placeholder="e.g. Rohit V." error={errors.name} />
          <div className="field">
            <label className="label" htmlFor="inv-mobile">
              Mobile number
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <span className="prefix" aria-hidden="true">
                +91
              </span>
              <input
                id="inv-mobile"
                name="mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                className="input"
                placeholder="10-digit mobile number"
                aria-invalid={!!errors.mobile}
              />
            </div>
            {errors.mobile ? (
              <span className="errtext" role="alert">
                {errors.mobile}
              </span>
            ) : null}
          </div>
          <div className="duo" style={{ gap: 14 }}>
            <SelectField
              label="Role"
              name="role"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as Role)}
            >
              {invitableRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Outlet"
              name="outlet"
              defaultValue={defaultOutlet || (isOrgWide ? "" : state.outlets[0]?.id ?? "")}
              error={errors.outletId}
            >
              {isOrgWide ? <option value="">All outlets</option> : null}
              {state.outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </SelectField>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            Aadhaar and PAN are never mandatory for staff.
          </p>
          <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
            <Button onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" busy={busy}>
              {busy ? "Creating invite…" : "Create invite"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
