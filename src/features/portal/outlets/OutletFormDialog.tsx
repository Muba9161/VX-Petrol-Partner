"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { SelectField, TextField } from "@/components/ui/Fields";
import { Switch } from "@/components/ui/Switch";
import { blankDocuments } from "@/data/documents";
import { FUEL_NAMES } from "@/data/outlets";
import { ApiClientError } from "@/lib/api/client";
import { mapApiOutletToDomain } from "@/lib/api/mappers";
import { createEntityApi, createOutletApi, updateOutletApi } from "@/lib/api/portal.api";
import { useApp } from "@/state/AppStore";
import type { EntityType, FuelId, Outlet } from "@/types/domain";

const FUELS: FuelId[] = [
  "petrol",
  "diesel",
  "cng",
  "ev",
  "premium_petrol",
  "premium_diesel",
];
const OMC_OPTIONS = ["IOCL", "BPCL", "HPCL", "Nayara", "Jio-bp", "Shell", "Other"] as const;
const ENTITY_TYPE_LABELS: Record<EntityType, string> = {
  proprietorship: "Sole proprietorship",
  partnership: "Partnership firm",
  llp: "Limited liability partnership (LLP)",
  pvt_ltd: "Private limited (Pvt. Ltd.)",
  public_ltd: "Public limited",
};

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const PINCODE_RE = /^[1-9][0-9]{5}$/;

/** Add a new outlet, or edit an existing one when `outlet` is given. */
export function OutletFormDialog({ outlet, onClose }: { outlet?: Outlet; onClose: () => void }) {
  const { state, dispatch, toast } = useApp();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [fuels, setFuels] = useState<FuelId[]>(outlet?.fuels ?? ["petrol", "diesel"]);
  const [isOpen, setIsOpen] = useState<boolean>(outlet?.open ?? true);
  const [selectedEntityId, setSelectedEntityId] = useState<string>(
    outlet?.businessEntityId ?? state.entities[0]?.id ?? "__new__",
  );
  const [creatingEntity, setCreatingEntity] = useState<boolean>(state.entities.length === 0);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: Record<string, string> = {};

    const needNewEntity = creatingEntity || selectedEntityId === "__new__";
    if (needNewEntity) {
      if (v("legalName").length < 2) errs.legalName = "Enter the legal business name.";
      if (!PAN_RE.test(v("pan").toUpperCase())) errs.pan = "Enter a valid 10-character PAN (e.g. AABCA1234F).";
    } else if (!selectedEntityId) {
      errs.businessEntityId = "Select a business entity.";
    }

    if (v("name").length < 3) errs.name = "Enter the outlet name.";
    if (v("label").length < 2) errs.label = "Enter a short name for the outlet switcher.";
    if (v("omcBrand").length < 2) errs.omcBrand = "Select an OMC brand.";
    if (v("address").length < 8) errs.address = "Enter the full street address.";
    if (v("city").length < 2) errs.city = "Enter the city.";
    if (v("state").length < 2) errs.state = "Enter the state.";
    if (!PINCODE_RE.test(v("pincode"))) errs.pincode = "Enter a valid 6-digit Indian pincode.";

    const latRaw = v("latitude");
    const lngRaw = v("longitude");
    let latitude: number | null = null;
    let longitude: number | null = null;
    if (latRaw) {
      const parsed = Number(latRaw);
      if (Number.isNaN(parsed) || parsed < -90 || parsed > 90) errs.latitude = "Enter a valid latitude (-90 to 90).";
      else latitude = parsed;
    }
    if (lngRaw) {
      const parsed = Number(lngRaw);
      if (Number.isNaN(parsed) || parsed < -180 || parsed > 180) errs.longitude = "Enter a valid longitude (-180 to 180).";
      else longitude = parsed;
    }

    if (fuels.length === 0) errs.fuels = "Choose at least one fuel type.";
    if (
      state.outlets.some(
        (o) => o.id !== outlet?.id && o.label.toLowerCase() === v("label").toLowerCase(),
      )
    ) {
      errs.label = "Another outlet already uses this short name.";
    }

    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      let businessEntityId = selectedEntityId;
      if (needNewEntity) {
        const entity = await createEntityApi({
          legalName: v("legalName"),
          entityType: v("entityType") as EntityType,
          pan: v("pan").toUpperCase(),
          gstin: v("gstin") ? v("gstin").toUpperCase() : null,
        });
        dispatch({ type: "addEntity", entity });
        businessEntityId = entity.id;
      }

      const payload = {
        businessEntityId,
        name: v("name"),
        label: v("label"),
        omcBrand: v("omcBrand"),
        address: v("address"),
        city: v("city"),
        state: v("state"),
        pincode: v("pincode"),
        latitude,
        longitude,
        hours: v("hours") || "Open · 24 hours",
        fuels,
        isOpen,
      };

      if (outlet) {
        const updated = await updateOutletApi(outlet.id, payload);
        const mapped = mapApiOutletToDomain(updated);
        dispatch({
          type: "updateOutlet",
          id: outlet.id,
          patch: {
            businessEntityId: mapped.businessEntityId,
            name: mapped.name,
            label: mapped.label,
            omcBrand: mapped.omcBrand,
            address: mapped.address,
            city: mapped.city,
            state: mapped.state,
            pincode: mapped.pincode,
            latitude: mapped.latitude,
            longitude: mapped.longitude,
            hours: mapped.hours,
            fuels: mapped.fuels,
            open: mapped.open,
          },
        });
        toast("Outlet updated", mapped.name);
      } else {
        const created = await createOutletApi(payload);
        const mapped = mapApiOutletToDomain(created);
        dispatch({ type: "addOutlet", outlet: mapped, docs: blankDocuments(mapped.id) });
        toast("Outlet added", "Start its document checklist next.");
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        const nextErrs: Record<string, string> = { ...(err.fieldErrors ?? {}) };
        if (!Object.keys(nextErrs).length) nextErrs._form = err.message;
        setErrors(nextErrs);
      } else {
        setErrors({ _form: "Unable to save outlet. Please try again." });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={outlet ? "Edit outlet" : "Add outlet"} onClose={onClose} max={560}>
      <form onSubmit={submit} noValidate className="stack g14">
        {errors._form ? (
          <div className="banner banner-r" role="alert">
            <Icon name="alert" size={18} />
            <span>{errors._form}</span>
          </div>
        ) : null}

        {state.entities.length > 0 && !creatingEntity ? (
          <div className="stack g8">
            <SelectField
              label="Business entity"
              name="businessEntityId"
              value={selectedEntityId}
              onChange={(e) => {
                if (e.target.value === "__new__") {
                  setCreatingEntity(true);
                  setSelectedEntityId("__new__");
                } else {
                  setSelectedEntityId(e.target.value);
                }
              }}
              error={errors.businessEntityId}
            >
              {state.entities.map((ent) => (
                <option key={ent.id} value={ent.id}>
                  {ent.legalName} ({ent.panMasked})
                </option>
              ))}
              <option value="__new__">+ Add a new business entity</option>
            </SelectField>
          </div>
        ) : (
          <div
            className="stack g12"
            style={{
              padding: 14,
              borderRadius: 16,
              background: "var(--surface)",
              border: "1px solid var(--surface-b)",
            }}
          >
            <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <span className="kicker">Business entity</span>
              {state.entities.length > 0 ? (
                <button
                  type="button"
                  className="textbtn"
                  style={{ minHeight: 28 }}
                  onClick={() => {
                    setCreatingEntity(false);
                    setSelectedEntityId(state.entities[0]!.id);
                  }}
                >
                  Use existing entity
                </button>
              ) : null}
            </div>
            <TextField
              label="Legal business name"
              name="legalName"
              placeholder="e.g. Arjun Fuels Private Limited"
              error={errors.legalName}
            />
            <div className="duo" style={{ gap: 12 }}>
              <SelectField label="Entity type" name="entityType" defaultValue="proprietorship">
                {(Object.entries(ENTITY_TYPE_LABELS) as [EntityType, string][]).map(([val, lbl]) => (
                  <option key={val} value={val}>
                    {lbl}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Entity PAN"
                name="pan"
                maxLength={10}
                placeholder="AABCA1234F"
                error={errors.pan}
              />
            </div>
            <TextField
              label="GSTIN (optional)"
              name="gstin"
              maxLength={15}
              placeholder="15-character GSTIN"
              error={errors.gstin}
            />
          </div>
        )}

        <TextField
          label="Outlet name"
          name="name"
          defaultValue={outlet?.name}
          placeholder="e.g. Ring Road Outlet · Nagpur"
          error={errors.name}
        />
        <div className="duo" style={{ gap: 14 }}>
          <TextField
            label="Short name"
            name="label"
            defaultValue={outlet?.label}
            placeholder="e.g. Ring Road"
            hint="Shown in the outlet switcher."
            error={errors.label}
          />
          <SelectField
            label="OMC brand"
            name="omcBrand"
            defaultValue={outlet?.omcBrand ?? "IOCL"}
            error={errors.omcBrand}
          >
            {OMC_OPTIONS.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </SelectField>
        </div>

        <TextField
          label="Street address"
          name="address"
          defaultValue={outlet?.address}
          placeholder="Plot, highway or road name"
          error={errors.address}
        />

        <div className="duo" style={{ gap: 14 }}>
          <TextField label="City" name="city" defaultValue={outlet?.city} error={errors.city} />
          <TextField label="State" name="state" defaultValue={outlet?.state} placeholder="e.g. Maharashtra" error={errors.state} />
        </div>

        <div className="duo" style={{ gap: 14 }}>
          <TextField
            label="Pincode"
            name="pincode"
            inputMode="numeric"
            maxLength={6}
            defaultValue={outlet?.pincode}
            placeholder="6-digit pincode"
            error={errors.pincode}
          />
          <TextField
            label="Opening hours"
            name="hours"
            defaultValue={outlet?.hours}
            placeholder="Open · 24 hours"
          />
        </div>

        <div className="duo" style={{ gap: 14 }}>
          <TextField
            label="Latitude (optional)"
            name="latitude"
            inputMode="decimal"
            defaultValue={outlet?.latitude != null ? String(outlet.latitude) : ""}
            placeholder="e.g. 28.4421"
            error={errors.latitude}
          />
          <TextField
            label="Longitude (optional)"
            name="longitude"
            inputMode="decimal"
            defaultValue={outlet?.longitude != null ? String(outlet.longitude) : ""}
            placeholder="e.g. 77.0185"
            error={errors.longitude}
          />
        </div>

        <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack g8">
          <legend className="label" style={{ marginBottom: 8 }}>
            Fuel types
          </legend>
          <div className="wrap g8">
            {FUELS.map((fuel) => (
              <button
                key={fuel}
                type="button"
                className="seg"
                aria-pressed={fuels.includes(fuel)}
                data-state={fuels.includes(fuel) ? "available" : undefined}
                onClick={() =>
                  setFuels((p) => (p.includes(fuel) ? p.filter((x) => x !== fuel) : [...p, fuel]))
                }
              >
                {FUEL_NAMES[fuel]}
              </button>
            ))}
          </div>
          {errors.fuels ? (
            <span className="errtext" role="alert">
              {errors.fuels}
            </span>
          ) : null}
        </fieldset>

        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="stack" style={{ gap: 2 }}>
            <span style={{ fontWeight: 600, fontSize: 14 }}>Outlet is open</span>
            <span className="meta">Shown on Saarthi when live</span>
          </span>
          <Switch on={isOpen} label="Outlet is open" onChange={setIsOpen} />
        </div>

        <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" busy={busy}>
            {outlet ? "Save changes" : "Add outlet"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
