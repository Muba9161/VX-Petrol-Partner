import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Banner, Button, ChoiceChips, Input, Modal, useToast } from "@/components/ui";
import { placeFieldErrors } from "@/lib/api/errors";
import { useAddEquipment } from "../hooks/useOperations";
import { CATEGORY_LABEL, checkEquipment, type EquipmentErrors, type EquipmentValues } from "../operations-model";
import { EQUIPMENT_CATEGORIES } from "../schemas";

const CATEGORY_OPTIONS = EQUIPMENT_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABEL[value] }));
/** Fields that show the server's own messages beneath them. */
const FIELDS = ["name", "serialOrCode", "warrantyUntil"] as const;

interface AddEquipmentSheetProps {
  visible: boolean;
  outletId: string;
  onClose: () => void;
}

/** The web page's "Add outlet equipment" dialog, as a sheet. */
export function AddEquipmentSheet({ visible, outletId, onClose }: AddEquipmentSheetProps) {
  return (
    <Modal visible={visible} title="Add outlet equipment" onClose={onClose}>
      {/* Mounted only while open, so every item starts from a clean form. */}
      {visible ? <EquipmentForm outletId={outletId} onClose={onClose} /> : null}
    </Modal>
  );
}

function EquipmentForm({ outletId, onClose }: Omit<AddEquipmentSheetProps, "visible">) {
  const toast = useToast();
  const add = useAddEquipment(outletId);
  const [values, setValues] = useState<EquipmentValues>({
    name: "",
    category: "dispenser",
    serialOrCode: "",
    warrantyUntil: "",
  });
  const [errors, setErrors] = useState<EquipmentErrors>({});

  function set<K extends keyof EquipmentValues>(field: K, value: EquipmentValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function submit() {
    const checked = checkEquipment(values);
    if ("errors" in checked) return setErrors(checked.errors);
    setErrors({});
    add.mutate(checked.input, {
      onSuccess: () => {
        toast.show("Equipment added", checked.input.name);
        onClose();
      },
      onError: (problem) => setErrors(placeFieldErrors(problem, FIELDS, "Could not add equipment.")),
    });
  }

  const busy = add.isPending;
  return (
    <View style={styles.stack}>
      {errors.form ? <Banner tone="error" message={errors.form} /> : null}
      <Input
        label="Equipment name"
        placeholder="e.g. Dispenser 1 · MS/HSD"
        value={values.name}
        onChangeText={(text) => set("name", text)}
        maxLength={160}
        error={errors.name}
      />
      <ChoiceChips
        label="Category"
        options={CATEGORY_OPTIONS}
        selected={[values.category]}
        onToggle={(category) => set("category", category)}
      />
      <Input
        label="Serial or asset code"
        placeholder="e.g. MPD-01"
        value={values.serialOrCode}
        onChangeText={(text) => set("serialOrCode", text)}
        autoCapitalize="characters"
        maxLength={80}
        error={errors.serialOrCode}
      />
      <Input
        label="Warranty until (optional)"
        placeholder="DD/MM/YYYY"
        value={values.warrantyUntil}
        onChangeText={(text) => set("warrantyUntil", text)}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        error={errors.warrantyUntil}
      />
      <Button label={busy ? "Saving equipment…" : "Save equipment"} icon="plus" loading={busy} onPress={submit} />
      <Button label="Cancel" variant="ghost" disabled={busy} onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: 14 } });
