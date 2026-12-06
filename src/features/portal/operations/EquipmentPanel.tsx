"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { SelectField, TextField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/States";
import { ApiClientError } from "@/lib/api/client";
import {
  createEquipmentApi,
  updateEquipmentApi,
  type EquipmentCategory,
  type EquipmentDto,
  type EquipmentStatus,
} from "@/lib/api/operations.api";
import { useApp } from "@/state/AppStore";

const CATEGORIES: { value: EquipmentCategory; label: string }[] = [
  { value: "dispenser", label: "Dispenser" },
  { value: "nozzle", label: "Nozzle" },
  { value: "tank", label: "Underground tank" },
  { value: "compressor", label: "Air compressor" },
  { value: "generator", label: "DG generator" },
  { value: "pos_terminal", label: "POS / UPI terminal" },
  { value: "safety", label: "Safety equipment" },
];

const STATUSES: { value: EquipmentStatus; label: string; tone: "t" | "a" | "r" }[] = [
  { value: "operational", label: "Operational", tone: "t" },
  { value: "needs_attention", label: "Needs attention", tone: "a" },
  { value: "out_of_service", label: "Out of service", tone: "r" },
];

export function EquipmentPanel({
  outletId,
  equipment,
  onChanged,
}: {
  outletId: string;
  equipment: EquipmentDto[];
  onChanged: () => void;
}) {
  const { toast } = useApp();
  const [adding, setAdding] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: Record<string, string> = {};
    if (v("name").length < 2) errs.name = "Enter equipment name.";
    if (v("serialOrCode").length < 1) errs.serialOrCode = "Enter serial or asset code.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      await createEquipmentApi(outletId, {
        name: v("name"),
        category: v("category") as EquipmentCategory,
        serialOrCode: v("serialOrCode"),
        warrantyUntil: v("warrantyUntil") || null,
      });
      toast("Equipment added", v("name"));
      setAdding(false);
      onChanged();
    } catch (err) {
      setErrors({
        _form: err instanceof ApiClientError ? err.message : "Could not add equipment.",
      });
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (item: EquipmentDto, nextStatus: EquipmentStatus) => {
    try {
      await updateEquipmentApi(outletId, item.id, { status: nextStatus });
      toast("Equipment updated", item.name);
      onChanged();
    } catch (err) {
      toast(
        "Update failed",
        err instanceof ApiClientError ? err.message : "Could not update equipment.",
        "bad",
      );
    }
  };

  return (
    <div className="stack g14">
      <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <span className="meta">
          {equipment.length} registered {equipment.length === 1 ? "asset" : "assets"}
        </span>
        <Button small icon="plus" onClick={() => setAdding(true)}>
          Add equipment
        </Button>
      </div>

      {equipment.length === 0 ? (
        <EmptyState
          icon="wrench"
          kicker="No equipment logged"
          text="Add dispensers, tanks, generators, and safety equipment for this outlet."
          action={
            <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>
              Add equipment
            </Button>
          }
        />
      ) : (
        <ul className="tri list" style={{ display: "grid" }}>
          {equipment.map((eq) => {
            const meta = STATUSES.find((s) => s.value === eq.status)!;
            return (
              <li key={eq.id} className="cell">
                <span className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <b style={{ fontSize: 14.5 }}>{eq.name}</b>
                  <Chip tone={meta.tone}>{meta.label}</Chip>
                </span>
                <span className="meta">
                  {eq.category.replace(/_/g, " ")} · {eq.serialOrCode}
                  {eq.warrantyUntil ? ` · warranty ${eq.warrantyUntil}` : ""}
                </span>
                <select
                  className="input select"
                  style={{ height: 40 }}
                  aria-label={`Status for ${eq.name}`}
                  value={eq.status}
                  onChange={(e) => changeStatus(eq, e.target.value as EquipmentStatus)}
                >
                  {STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ul>
      )}

      {adding ? (
        <Modal title="Add outlet equipment" onClose={() => setAdding(false)}>
          <form onSubmit={submit} noValidate className="stack g14">
            {errors._form ? <span className="errtext" role="alert">{errors._form}</span> : null}
            <TextField
              label="Equipment name"
              name="name"
              placeholder="e.g. Dispenser 1 · MS/HSD"
              error={errors.name}
            />
            <div className="duo" style={{ gap: 12 }}>
              <SelectField label="Category" name="category" defaultValue="dispenser">
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Serial or asset code"
                name="serialOrCode"
                placeholder="e.g. MPD-01"
                error={errors.serialOrCode}
              />
            </div>
            <TextField label="Warranty until (optional)" name="warrantyUntil" type="date" />
            <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
              <Button onClick={() => setAdding(false)} disabled={busy}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" busy={busy}>
                Save equipment
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
