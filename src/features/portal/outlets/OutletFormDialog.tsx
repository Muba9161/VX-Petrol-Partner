"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Fields";
import { blankDocuments } from "@/data/documents";
import { FUEL_NAMES } from "@/data/outlets";
import { useApp } from "@/state/AppStore";
import type { FuelId, Outlet } from "@/types/domain";

const FUELS: FuelId[] = ["petrol", "diesel", "cng"];

/** Add a new outlet, or edit an existing one when `outlet` is given. */
export function OutletFormDialog({ outlet, onClose }: { outlet?: Outlet; onClose: () => void }) {
  const { state, dispatch, toast } = useApp();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [fuels, setFuels] = useState<FuelId[]>(outlet?.fuels ?? ["petrol", "diesel"]);
  const [busy, setBusy] = useState(false);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: Record<string, string> = {};
    if (v("name").length < 3) errs.name = "Enter the outlet name.";
    if (v("label").length < 2) errs.label = "Enter a short name for the outlet switcher.";
    if (v("address").length < 8) errs.address = "Enter the full street address.";
    if (v("city").length < 2) errs.city = "Enter the city.";
    if (fuels.length === 0) errs.fuels = "Choose at least one fuel type.";
    if (state.outlets.some((o) => o.id !== outlet?.id && o.label.toLowerCase() === v("label").toLowerCase())) errs.label = "Another outlet already uses this short name.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setTimeout(() => {
      const patch = { name: v("name"), label: v("label"), address: v("address"), city: v("city"), hours: v("hours") || "Open · 24 hours", fuels };
      if (outlet) {
        dispatch({ type: "updateOutlet", id: outlet.id, patch });
        toast("Outlet updated", patch.name);
      } else {
        const id = `o${Date.now()}`;
        dispatch({ type: "addOutlet", outlet: { id, ...patch, open: true, summaryLive: `${patch.label} is live on Saarthi.` }, docs: blankDocuments(id) });
        toast("Outlet added", "Start its document checklist next.");
      }
      onClose();
    }, 500);
  };

  return (
    <Modal title={outlet ? "Edit outlet" : "Add outlet"} onClose={onClose} max={520}>
      <form onSubmit={submit} noValidate className="stack g14">
        <TextField label="Outlet name" name="name" defaultValue={outlet?.name} placeholder="e.g. Ring Road Outlet · Nagpur" error={errors.name} />
        <TextField label="Short name" name="label" defaultValue={outlet?.label} placeholder="e.g. Ring Road" hint="Shown in the outlet switcher." error={errors.label} />
        <TextField label="Street address" name="address" defaultValue={outlet?.address} placeholder="Road, area, pincode" error={errors.address} />
        <div className="duo" style={{ gap: 14 }}>
          <TextField label="City" name="city" defaultValue={outlet?.city} error={errors.city} />
          <TextField label="Opening hours" name="hours" defaultValue={outlet?.hours} placeholder="Open · 6 am – 11 pm" />
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack g8">
          <legend className="label" style={{ marginBottom: 8 }}>Fuel types</legend>
          <div className="wrap g8">
            {FUELS.map((fuel) => (
              <button key={fuel} type="button" className="seg" aria-pressed={fuels.includes(fuel)} data-state={fuels.includes(fuel) ? "available" : undefined} onClick={() => setFuels((p) => (p.includes(fuel) ? p.filter((x) => x !== fuel) : [...p, fuel]))}>
                {FUEL_NAMES[fuel]}
              </button>
            ))}
          </div>
          {errors.fuels ? <span className="errtext" role="alert">{errors.fuels}</span> : null}
        </fieldset>
        <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" busy={busy}>{outlet ? "Save changes" : "Add outlet"}</Button>
        </div>
      </form>
    </Modal>
  );
}
