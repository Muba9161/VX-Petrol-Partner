import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Button, Chip, ChoiceChips, Modal, Row, useToast } from "@/components/ui";
import { errorMessage } from "@/lib/api/errors";
import { formatDate, formatIsoDate } from "@/lib/format";
import { fonts } from "@/theme/tokens";
import { useSetEquipmentStatus } from "../hooks/useOperations";
import { CATEGORY_LABEL, EQUIPMENT_STATUS } from "../operations-model";
import { EQUIPMENT_STATUSES, type Equipment, type EquipmentStatus } from "../schemas";

const STATUS_OPTIONS = EQUIPMENT_STATUSES.map((value) => ({ value, label: EQUIPMENT_STATUS[value].label }));

interface EquipmentSheetProps {
  outletId: string;
  /** The equipment to show, or null when the sheet is closed. */
  item: Equipment | null;
  canUpdate: boolean;
  onClose: () => void;
}

/** One piece of outlet equipment: its details, and its condition where the person may change it. */
export function EquipmentSheet({ outletId, item, canUpdate, onClose }: EquipmentSheetProps) {
  // Keep showing the last item while the sheet slides closed.
  const [shown, setShown] = useState(item);
  if (item !== null && item !== shown) setShown(item);

  return (
    <Modal visible={item !== null} title={canUpdate ? "Update equipment" : "Equipment"} onClose={onClose}>
      {shown ? (
        <EquipmentDetails key={shown.id} outletId={outletId} item={shown} canUpdate={canUpdate} onDone={onClose} />
      ) : null}
    </Modal>
  );
}

function EquipmentDetails({
  outletId,
  item,
  canUpdate,
  onDone,
}: {
  outletId: string;
  item: Equipment;
  canUpdate: boolean;
  onDone: () => void;
}) {
  const toast = useToast();
  const setStatus = useSetEquipmentStatus(outletId);
  const status = EQUIPMENT_STATUS[item.status];

  function change(next: EquipmentStatus) {
    if (next === item.status || setStatus.isPending) return;
    setStatus.mutate(
      { id: item.id, status: next },
      {
        onSuccess: () => toast.show("Equipment updated", item.name),
        onError: (problem) => toast.show("Update failed", errorMessage(problem, "Could not update equipment."), "error"),
      },
    );
  }

  return (
    <View style={styles.stack}>
      <AppText variant="heading" style={styles.title}>
        {item.name}
      </AppText>

      <View style={styles.details}>
        <Row title={CATEGORY_LABEL[item.category]} meta="Category" />
        <Row title={item.serialOrCode} meta="Serial or asset code" />
        <Row title={item.warrantyUntil ? formatIsoDate(item.warrantyUntil) : "Not recorded"} meta="Warranty until" />
        {item.lastServicedAt ? <Row title={formatDate(new Date(item.lastServicedAt))} meta="Last serviced" /> : null}
      </View>

      {canUpdate ? (
        <ChoiceChips label="Condition" options={STATUS_OPTIONS} selected={[item.status]} onToggle={change} />
      ) : (
        <Row title="Condition" trailing={<Chip label={status.label} tone={status.tone} />} />
      )}

      <Button label="Close" variant="ghost" onPress={onDone} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  title: { fontFamily: fonts.display },
  details: { gap: 10 },
});
