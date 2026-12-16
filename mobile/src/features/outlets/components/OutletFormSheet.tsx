import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  AppText,
  Banner,
  Button,
  ChoiceChips,
  Input,
  Modal,
  Skeleton,
  Switch,
  useToast,
} from "@/components/ui";
import { useCan } from "@/features/auth/permissions";
import { ApiClientError, errorMessage } from "@/lib/api/errors";
import { fonts } from "@/theme/tokens";
import { FUEL_CODES, FUEL_NAMES, type FuelCode } from "../fuels";
import { useEntities, useSaveOutlet } from "../hooks/useOutlets";
import {
  checkOutletForm,
  initialValues,
  OMC_BRANDS,
  type FormErrors,
  type OutletFormValues,
} from "../outlet-form";
import type { Outlet } from "../schemas";
import { EntityFields } from "./EntityFields";

const FUEL_OPTIONS = FUEL_CODES.map((value) => ({ value, label: FUEL_NAMES[value] }));
const OMC_OPTIONS = OMC_BRANDS.map((value) => ({ value, label: value }));
/** The fields this form shows, to place the server's field messages. */
const FORM_FIELDS = initialValues(null, null);

/** Which sheet is open: adding an outlet, editing one, or none. */
export type OutletSheetState = { mode: "add" } | { mode: "edit"; outlet: Outlet } | null;

interface OutletFormSheetProps {
  state: OutletSheetState;
  /** Every outlet the person can see, to keep short names unique. */
  outlets: readonly Outlet[];
  onClose: () => void;
}

/** The web app's outlet form, as a sheet: add a new outlet or edit one. */
export function OutletFormSheet({ state, outlets, onClose }: OutletFormSheetProps) {
  // Keep showing the last form while the sheet slides closed.
  const [shown, setShown] = useState(state);
  if (state !== null && state !== shown) setShown(state);
  const editing = shown?.mode === "edit" ? shown.outlet : null;

  return (
    <Modal visible={state !== null} title={editing ? "Edit outlet" : "Add outlet"} onClose={onClose}>
      {shown ? <FormLoader key={editing?.id ?? "new"} outlet={editing} outlets={outlets} onDone={onClose} /> : null}
    </Modal>
  );
}

/** Loads the business entities the form needs, for roles that can see them. */
function FormLoader({ outlet, outlets, onDone }: { outlet: Outlet | null; outlets: readonly Outlet[]; onDone: () => void }) {
  const canReadEntities = useCan("entities:read");
  const entities = useEntities(canReadEntities);

  if (canReadEntities && entities.isPending) {
    return (
      <View style={styles.stack}>
        <Skeleton height={56} />
        <Skeleton height={56} />
      </View>
    );
  }
  if (canReadEntities && entities.isError) {
    return (
      <View style={styles.stack}>
        <Banner tone="error" message={errorMessage(entities.error, "Could not load your business entities.")} />
        <Button label="Try again" variant="ghost" size="sm" icon="refresh" onPress={() => entities.refetch()} />
      </View>
    );
  }
  return <OutletForm outlet={outlet} outlets={outlets} entities={entities.data ?? []} onDone={onDone} />;
}

function OutletForm({
  outlet,
  outlets,
  entities,
  onDone,
}: {
  outlet: Outlet | null;
  outlets: readonly Outlet[];
  entities: NonNullable<ReturnType<typeof useEntities>["data"]>;
  onDone: () => void;
}) {
  const toast = useToast();
  const save = useSaveOutlet();
  const canReadEntities = useCan("entities:read");
  const canAddEntity = useCan("entities:write");
  const [values, setValues] = useState<OutletFormValues>(() => initialValues(outlet, entities[0]?.id ?? null));
  const [errors, setErrors] = useState<FormErrors>({});

  function set<K extends keyof OutletFormValues>(field: K, value: OutletFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function toggleFuel(fuel: FuelCode) {
    set("fuels", values.fuels.includes(fuel) ? values.fuels.filter((f) => f !== fuel) : [...values.fuels, fuel]);
  }

  function submit() {
    const otherLabels = outlets.filter((o) => o.id !== outlet?.id).map((o) => o.label);
    const checked = checkOutletForm(values, otherLabels);
    if ("errors" in checked) return setErrors(checked.errors);
    setErrors({});

    save.mutate(
      {
        form: checked,
        entityId: values.entityId,
        outletId: outlet?.id ?? null,
        onEntityCreated: (entityId) => set("entityId", entityId),
      },
      {
        onSuccess: (saved) => {
          if (outlet) toast.show("Outlet updated", saved.name);
          else toast.show("Outlet added", "Start its document checklist next.");
          onDone();
        },
        onError: (problem) => setErrors(serverErrors(problem)),
      },
    );
  }

  const busy = save.isPending;
  return (
    <View style={styles.stack}>
      {errors.form ? <Banner tone="error" message={errors.form} /> : null}

      {canReadEntities ? (
        <EntityFields entities={entities} values={values} errors={errors} set={set} canAdd={canAddEntity} />
      ) : null}

      <Input
        label="Outlet name"
        placeholder="e.g. Ring Road Outlet · Nagpur"
        value={values.name}
        onChangeText={(text) => set("name", text)}
        error={errors.name}
      />
      <Input
        label="Short name"
        placeholder="e.g. Ring Road"
        value={values.label}
        onChangeText={(text) => set("label", text)}
        error={errors.label}
      />
      <AppText variant="meta">Shown in the outlet switcher.</AppText>
      <ChoiceChips
        label="OMC brand"
        options={OMC_OPTIONS}
        selected={[values.omcBrand]}
        onToggle={(value) => set("omcBrand", value)}
        error={errors.omcBrand}
      />
      <Input
        label="Street address"
        placeholder="Plot, highway or road name"
        value={values.address}
        onChangeText={(text) => set("address", text)}
        error={errors.address}
      />
      <View style={styles.pair}>
        <View style={styles.half}>
          <Input label="City" value={values.city} onChangeText={(text) => set("city", text)} error={errors.city} />
        </View>
        <View style={styles.half}>
          <Input
            label="State"
            placeholder="e.g. Maharashtra"
            value={values.state}
            onChangeText={(text) => set("state", text)}
            error={errors.state}
          />
        </View>
      </View>
      <View style={styles.pair}>
        <View style={styles.half}>
          <Input
            label="Pincode"
            placeholder="6-digit pincode"
            keyboardType="number-pad"
            maxLength={6}
            value={values.pincode}
            onChangeText={(text) => set("pincode", text)}
            error={errors.pincode}
          />
        </View>
        <View style={styles.half}>
          <Input
            label="Opening hours"
            placeholder="Open · 24 hours"
            value={values.hours}
            onChangeText={(text) => set("hours", text)}
          />
        </View>
      </View>
      <View style={styles.pair}>
        <View style={styles.half}>
          <Input
            label="Latitude (optional)"
            placeholder="e.g. 28.4421"
            keyboardType="numbers-and-punctuation"
            value={values.latitude}
            onChangeText={(text) => set("latitude", text)}
            error={errors.latitude}
          />
        </View>
        <View style={styles.half}>
          <Input
            label="Longitude (optional)"
            placeholder="e.g. 77.0185"
            keyboardType="numbers-and-punctuation"
            value={values.longitude}
            onChangeText={(text) => set("longitude", text)}
            error={errors.longitude}
          />
        </View>
      </View>
      <ChoiceChips
        label="Fuel types"
        options={FUEL_OPTIONS}
        selected={values.fuels}
        onToggle={toggleFuel}
        multiple
        error={errors.fuels}
      />
      <View style={styles.openRow}>
        <View style={styles.openText}>
          <AppText variant="body" style={styles.strong}>
            Outlet is open
          </AppText>
          <AppText variant="meta">Shown on Saarthi when live</AppText>
        </View>
        <Switch value={values.isOpen} onValueChange={(on) => set("isOpen", on)} label="Outlet is open" />
      </View>

      <Button
        label={busy ? "Saving…" : outlet ? "Save changes" : "Add outlet"}
        icon={outlet ? "check" : "plus"}
        loading={busy}
        onPress={submit}
      />
      <Button label="Cancel" variant="ghost" disabled={busy} onPress={onDone} />
    </View>
  );
}

/**
 * The server's messages under the fields they belong to. A message for a field this form does not
 * show, or no field messages at all, becomes one message for the whole form.
 */
function serverErrors(problem: unknown): FormErrors {
  const fallback = errorMessage(problem, "Unable to save outlet. Please try again.");
  const fields = problem instanceof ApiClientError ? (problem.fieldErrors ?? {}) : {};
  const errors: FormErrors = {};
  let unplaced = false;
  for (const [field, message] of Object.entries(fields)) {
    if (field in FORM_FIELDS) errors[field as keyof OutletFormValues] = message;
    else unplaced = true;
  }
  if (unplaced || Object.keys(errors).length === 0) errors.form = fallback;
  return errors;
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  pair: { flexDirection: "row", gap: 12 },
  half: { flex: 1, minWidth: 0 },
  openRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  openText: { flex: 1, gap: 2 },
  strong: { fontFamily: fonts.bodySemiBold },
});
