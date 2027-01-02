"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { SelectField, TextField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { ApiClientError } from "@/lib/api/client";
import { createShiftApi } from "@/lib/api/operations.api";
import type { TeamMemberDto } from "@/lib/api/team.api";
import { useApp } from "@/state/AppStore";

export function ShiftDialog({
  outletId,
  members,
  onClose,
  onCreated,
}: {
  outletId: string;
  members: TeamMemberDto[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const { toast } = useApp();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const [todayIst] = useState(() =>
    new Date(Date.now() + (5 * 60 + 30) * 60 * 1000).toISOString().slice(0, 10),
  );

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: Record<string, string> = {};
    if (!v("userId")) errs.userId = "Select a staff member.";
    if (!v("shiftDate")) errs.shiftDate = "Select shift date.";
    if (!v("startTime")) errs.startTime = "Enter start time.";
    if (!v("endTime")) errs.endTime = "Enter end time.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const selected = members.find((m) => m.userId === v("userId"));
      await createShiftApi(outletId, {
        userId: v("userId"),
        shiftDate: v("shiftDate"),
        startTime: v("startTime"),
        endTime: v("endTime"),
        roleLabel: v("roleLabel") || selected?.role || "Shift staff",
      });
      toast("Shift scheduled", selected?.name);
      onCreated();
      onClose();
    } catch (err) {
      setErrors({
        _form: err instanceof ApiClientError ? err.message : "Could not schedule shift.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Schedule shift" onClose={onClose}>
      <form onSubmit={submit} noValidate className="stack g14">
        {errors._form ? <span className="errtext" role="alert">{errors._form}</span> : null}
        <SelectField label="Staff member" name="userId" error={errors.userId}>
          {members.map((m) => (
            <option key={m.id} value={m.userId}>
              {m.name} ({m.role})
            </option>
          ))}
        </SelectField>
        <div className="duo" style={{ gap: 12 }}>
          <TextField label="Date" name="shiftDate" type="date" defaultValue={todayIst} error={errors.shiftDate} />
          <TextField label="Role label" name="roleLabel" defaultValue="Fuel attendant" />
        </div>
        <div className="duo" style={{ gap: 12 }}>
          <TextField label="Start time" name="startTime" defaultValue="6:00 am" error={errors.startTime} />
          <TextField label="End time" name="endTime" defaultValue="2:00 pm" error={errors.endTime} />
        </div>
        <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" busy={busy}>
            Save shift
          </Button>
        </div>
      </form>
    </Modal>
  );
}
