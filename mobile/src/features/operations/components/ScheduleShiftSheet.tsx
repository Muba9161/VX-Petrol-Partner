import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Banner, Button, ChoiceChips, DateStepper, Input, Modal, useToast } from "@/components/ui";
import type { TeamMember } from "@/features/team/schemas";
import { placeFieldErrors } from "@/lib/api/errors";
import { todayIst } from "@/lib/format";
import { useScheduleShift } from "../hooks/useStaffing";
import { checkShift, type ShiftErrors, type ShiftValues } from "../staffing-model";

/** Fields that show the server's own messages beneath them. */
const FIELDS = ["userId", "startTime", "endTime", "roleLabel"] as const;

interface ScheduleShiftSheetProps {
  visible: boolean;
  outletId: string;
  /** The people who can work at this outlet. */
  members: readonly TeamMember[];
  onClose: () => void;
}

/** The web page's "Schedule shift" dialog, as a sheet. */
export function ScheduleShiftSheet({ visible, outletId, members, onClose }: ScheduleShiftSheetProps) {
  return (
    <Modal visible={visible} title="Schedule shift" onClose={onClose}>
      {/* Mounted only while open, so every shift starts from a clean form. */}
      {visible ? <ShiftForm outletId={outletId} members={members} onClose={onClose} /> : null}
    </Modal>
  );
}

function ShiftForm({ outletId, members, onClose }: Omit<ScheduleShiftSheetProps, "visible">) {
  const toast = useToast();
  const schedule = useScheduleShift(outletId);
  const [today] = useState(() => todayIst());
  const [values, setValues] = useState<ShiftValues>(() => ({
    userId: members[0]?.userId ?? null,
    shiftDate: today,
    // The web dialog's starting times.
    startTime: "6:00 am",
    endTime: "2:00 pm",
    roleLabel: members[0]?.role ?? "",
  }));
  const [errors, setErrors] = useState<ShiftErrors>({});

  function set<K extends keyof ShiftValues>(field: K, value: ShiftValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  /** Picking someone also fills in their role, which can then be changed. */
  function pickMember(userId: string) {
    const member = members.find((m) => m.userId === userId);
    setValues((current) => ({ ...current, userId, roleLabel: member?.role ?? current.roleLabel }));
  }

  function submit() {
    const checked = checkShift(values);
    if ("errors" in checked) return setErrors(checked.errors);
    setErrors({});
    const name = members.find((m) => m.userId === checked.input.userId)?.name ?? "";
    schedule.mutate(checked.input, {
      onSuccess: () => {
        toast.show("Shift scheduled", name);
        onClose();
      },
      onError: (problem) => setErrors(placeFieldErrors(problem, FIELDS, "Could not schedule shift.")),
    });
  }

  const busy = schedule.isPending;
  return (
    <View style={styles.stack}>
      {errors.form ? <Banner tone="error" message={errors.form} /> : null}
      <ChoiceChips
        label="Staff member"
        options={members.map((m) => ({ value: m.userId, label: `${m.name} (${m.role})` }))}
        selected={values.userId ? [values.userId] : []}
        onToggle={pickMember}
        error={errors.userId}
      />
      <DateStepper label="Date" value={values.shiftDate} min={today} onChange={(date) => set("shiftDate", date)} />
      <View style={styles.pair}>
        <View style={styles.half}>
          <Input
            label="Start time"
            placeholder="6:00 am"
            value={values.startTime}
            onChangeText={(text) => set("startTime", text)}
            maxLength={16}
            error={errors.startTime}
          />
        </View>
        <View style={styles.half}>
          <Input
            label="End time"
            placeholder="2:00 pm"
            value={values.endTime}
            onChangeText={(text) => set("endTime", text)}
            maxLength={16}
            error={errors.endTime}
          />
        </View>
      </View>
      <Input
        label="Role label"
        placeholder="e.g. Fuel attendant"
        value={values.roleLabel}
        onChangeText={(text) => set("roleLabel", text)}
        maxLength={80}
        error={errors.roleLabel}
      />
      <Button label={busy ? "Saving shift…" : "Save shift"} icon="plus" loading={busy} onPress={submit} />
      <Button label="Cancel" variant="ghost" disabled={busy} onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  pair: { flexDirection: "row", gap: 12 },
  half: { flex: 1, minWidth: 0 },
});
