import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Tabs } from "@/components/ui";
import { AttendantLayout } from "@/features/attendant/components/AttendantLayout";
import { OutletGate } from "@/features/attendant/components/OutletGate";
import { useAuth } from "@/features/auth/AuthProvider";
import { EquipmentPanel } from "../components/EquipmentPanel";
import { MaintenancePanel } from "../components/MaintenancePanel";
import { operationsSections, type OperationsSection } from "../operations-model";

/** The web portal's Operations page ("Run the outlet"), opened from More. */
export function OperationsScreen() {
  const { session } = useAuth();
  const sections = operationsSections(session);

  return (
    <AttendantLayout
      kicker="Operations"
      title="Run the outlet"
      lead="Equipment and maintenance in one place."
      back={{ label: "More", onPress: () => router.navigate("/more") }}
    >
      <OutletGate permission="outlets:read" allowed={sections.length > 0}>
        {(outlet) => <OperationsBody key={outlet.id} outletId={outlet.id} sections={sections} />}
      </OutletGate>
    </AttendantLayout>
  );
}

function OperationsBody({
  outletId,
  sections,
}: {
  outletId: string;
  sections: { value: OperationsSection; label: string }[];
}) {
  const [section, setSection] = useState<OperationsSection>(sections[0]!.value);

  return (
    <View style={styles.stack}>
      {sections.length > 1 ? <Tabs options={sections} value={section} onChange={setSection} /> : null}
      {section === "maintenance" ? <MaintenancePanel outletId={outletId} /> : <EquipmentPanel outletId={outletId} />}
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: 16 } });
