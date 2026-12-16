import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Button, Chip, EmptyState, Row } from "@/components/ui";
import { useCan } from "@/features/auth/permissions";
import { useEquipment } from "../hooks/useOperations";
import { assetCount, EQUIPMENT_STATUS, equipmentMeta } from "../operations-model";
import { AddEquipmentSheet } from "./AddEquipmentSheet";
import { EquipmentSheet } from "./EquipmentSheet";
import { PanelGate } from "./PanelGate";

/** The web page's Equipment tab: the outlet's equipment register and each item's condition. */
export function EquipmentPanel({ outletId }: { outletId: string }) {
  const canWrite = useCan("equipment:write");
  const equipment = useEquipment(outletId, true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <PanelGate query={equipment} failMessage="Could not load equipment.">
      {(items) => {
        // Read from the latest list so the sheet shows a status change straight away.
        const open = items.find((item) => item.id === openId) ?? null;
        return (
          <View style={styles.stack}>
            {canWrite ? <Button label="Add equipment" icon="plus" onPress={() => setAdding(true)} /> : null}

            {items.length === 0 ? (
              <EmptyState
                title="No equipment logged"
                message="Add dispensers, tanks, generators, and safety equipment for this outlet."
                {...(canWrite ? { actionLabel: "Add equipment", onAction: () => setAdding(true) } : {})}
              />
            ) : (
              <View style={styles.list} accessibilityLabel="Outlet equipment">
                <AppText variant="meta">{assetCount(items.length)}</AppText>
                {items.map((item) => {
                  const status = EQUIPMENT_STATUS[item.status];
                  return (
                    <Row
                      key={item.id}
                      icon="pump"
                      title={item.name}
                      meta={equipmentMeta(item)}
                      trailing={<Chip label={status.label} tone={status.tone} />}
                      onPress={() => setOpenId(item.id)}
                    />
                  );
                })}
              </View>
            )}

            <EquipmentSheet outletId={outletId} item={open} canUpdate={canWrite} onClose={() => setOpenId(null)} />
            {canWrite ? (
              <AddEquipmentSheet visible={adding} outletId={outletId} onClose={() => setAdding(false)} />
            ) : null}
          </View>
        );
      }}
    </PanelGate>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  list: { gap: 10 },
});
