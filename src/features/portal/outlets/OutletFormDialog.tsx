"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Fields";
import { blankDocuments } from "@/data/documents";
import { FUEL_NAMES } from "@/data/outlets";
import { useSafeTimeout } from "@/hooks/useSafeTimeout";
import { hasErrors, readForm } from "@/lib/validation";
import { useApp } from "@/state/AppStore";
import type { FuelId, Outlet } from "@/types/domain";
import { validateOutlet, type OutletErrors } from "./outlet.validation";

const FUELS: FuelId[] = ["petrol", "diesel", "cng"];
const SAVE_MS = 500;

/** Add a new outlet, or edit an existing one when `outlet` is given. */
export function OutletFormDialog({ outlet, onClose }: { outlet?: Outlet; onClose: () => void }) {
  const { state, dispatch, toast } = useApp();
  const [errors, setErrors] = useState<OutletErrors>({});
  const [fuels, setFuels] = useState<FuelId[]>(outlet?.fuels ?? ["petrol", "diesel"]);
  const [busy, setBusy] = useState(false);
  const schedule = useSafeTimeout();

  const toggleFuel = (fuel: FuelId) => setFuels((p) => (p.includes(fuel) ? p.filter((x) => x !== fuel) : [...p, fuel]));

  const submit = (e: FormEvent<HTMLFormElement>, close: () => void) => {
    e.preventDefault();
    const value = readForm(e.currentTarget);
    const errs = validateOutlet(value, fuels, state.outlets, outlet?.id);
    setErrors(errs);
    if (hasErrors(errs)) return;
    setBusy(true);
    schedule(() => {
      const patch = { name: value("name"), label: value("label"), address: value("address"), city: value("city"), hours: value("hours") || "Open · 24 hours", fuels };
      if (outlet) {
        dispatch({ type: "updateOutlet", id: outlet.id, patch });
        toast("Outlet updated", patch.name);
      } else {
        const id = `o${Date.now()}`;
        dispatch({ type: "addOutlet", outlet: { id, ...patch, open: true, summaryLive: `${patch.label} is live on Saarthi.` }, docs: blankDocuments(id) });
        toast("Outlet added", "Start its document checklist next.");
      }
      close();
    }, SAVE_MS);
  };

  return (
    <Modal title={outlet ? "Edit outlet" : "Add outlet"} onClose={onClose} wide dismissible={!busy}>
      {({ close }) => (
        <form onSubmit={(e) => submit(e, close)} noValidate className="flex flex-col gap-3.5">
          <TextField label="Outlet name" name="name" defaultValue={outlet?.name} placeholder="e.g. Ring Road Outlet · Nagpur" error={errors.name} />
          <TextField label="Short name" name="label" defaultValue={outlet?.label} placeholder="e.g. Ring Road" hint="Shown in the outlet switcher." error={errors.label} />
          <TextField label="Street address" name="address" defaultValue={outlet?.address} placeholder="Road, area, pincode" error={errors.address} />
          <div className="duo gap-3.5">
            <TextField label="City" name="city" defaultValue={outlet?.city} error={errors.city} />
            <TextField label="Opening hours" name="hours" defaultValue={outlet?.hours} placeholder="Open · 6 am – 11 pm" />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="label mb-2">Fuel types</legend>
            <div className="flex flex-wrap gap-2">
              {FUELS.map((fuel) => {
                const on = fuels.includes(fuel);
                return (
                  <button key={fuel} type="button" className="seg" aria-pressed={on} data-state={on ? "available" : undefined} onClick={() => toggleFuel(fuel)}>
                    {FUEL_NAMES[fuel]}
                  </button>
                );
              })}
            </div>
            {errors.fuels ? <span className="errtext" role="alert">{errors.fuels}</span> : null}
          </fieldset>
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button onClick={close} disabled={busy}>Cancel</Button>
            <Button variant="primary" type="submit" busy={busy}>{outlet ? "Save changes" : "Add outlet"}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
