import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { FadeIn, Tabs } from "@/components/ui";
import { AttendantLayout } from "@/features/attendant/components/AttendantLayout";
import { OutletGate } from "@/features/attendant/components/OutletGate";
import { useAuth } from "@/features/auth/AuthProvider";
import { EquipmentPanel } from "../components/EquipmentPanel";
import { LeavePanel } from "../components/LeavePanel";
import { MaintenancePanel } from "../components/MaintenancePanel";
import { ShiftsPanel } from "../components/ShiftsPanel";
import { operationsSections, sectionsSummary, type OperationsSection } from "../operations-model";

/** The most section tabs that share one row; more scroll sideways. */
const FIXED_TABS = 3;

/** The web portal's Operations page ("Run the outlet"), opened from More. */
export function OperationsScreen() {
  const { session } = useAuth();
  const sections = operationsSections(session);

  return (
    <AttendantLayout
      kicker="Operations"
      title="Run the outlet"
      lead={sections.length > 0 ? `${sectionsSummary(sections)} in one place.` : "Run your outlet in one place."}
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
      {sections.length > 1 ? (
        <Tabs options={sections} value={section} onChange={setSection} scrollable={sections.length > FIXED_TABS} />
      ) : null}
      <FadeIn key={section}>
        <SectionPanel section={section} outletId={outletId} />
      </FadeIn>
    </View>
  );
}

function SectionPanel({ section, outletId }: { section: OperationsSection; outletId: string }) {
  switch (section) {
    case "maintenance":
      return <MaintenancePanel outletId={outletId} />;
    case "equipment":
      return <EquipmentPanel outletId={outletId} />;
    case "shifts":
      return <ShiftsPanel outletId={outletId} />;
    case "leave":
      return <LeavePanel outletId={outletId} />;
  }
}

const styles = StyleSheet.create({ stack: { gap: 16 } });
