import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Banner, Button, ChoiceChips, Input, Modal, useToast } from "@/components/ui";
import { errorMessage } from "@/lib/api/errors";
import { useCreateTicket } from "../hooks/useOperations";
import { checkTicket, PRIORITY_LABEL, type TicketValues } from "../operations-model";
import { TICKET_PRIORITIES, type Equipment } from "../schemas";

const PRIORITY_OPTIONS = TICKET_PRIORITIES.map((value) => ({ value, label: PRIORITY_LABEL[value] }));
/** The equipment choice for a ticket about the outlet as a whole. */
const GENERAL = "general";

interface NewTicketSheetProps {
  visible: boolean;
  outletId: string;
  equipment: readonly Equipment[];
  onClose: () => void;
}

/** The web page's "New maintenance ticket" dialog, as a sheet. */
export function NewTicketSheet({ visible, outletId, equipment, onClose }: NewTicketSheetProps) {
  return (
    <Modal visible={visible} title="New maintenance ticket" onClose={onClose}>
      {/* Mounted only while open, so every ticket starts from a clean form. */}
      {visible ? <TicketForm outletId={outletId} equipment={equipment} onClose={onClose} /> : null}
    </Modal>
  );
}

function TicketForm({ outletId, equipment, onClose }: Omit<NewTicketSheetProps, "visible">) {
  const toast = useToast();
  const create = useCreateTicket(outletId);
  const [values, setValues] = useState<TicketValues>({
    title: "",
    description: "",
    priority: "medium",
    equipmentId: null,
  });
  const [titleError, setTitleError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);

  const equipmentOptions = [
    { value: GENERAL, label: "General outlet" },
    ...equipment.map((item) => ({ value: item.id, label: item.name })),
  ];

  function set<K extends keyof TicketValues>(field: K, value: TicketValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function submit() {
    const checked = checkTicket(values);
    if ("errors" in checked) return setTitleError(checked.errors.title);
    setTitleError(undefined);
    setFormError(null);
    create.mutate(checked.input, {
      onSuccess: () => {
        toast.show("Ticket opened", checked.input.title);
        onClose();
      },
      onError: (problem) => setFormError(errorMessage(problem, "Could not open ticket.")),
    });
  }

  const busy = create.isPending;
  return (
    <View style={styles.stack}>
      {formError ? <Banner tone="error" message={formError} /> : null}
      <Input
        label="What needs attention?"
        placeholder="e.g. Dispenser 3 · hose crack"
        value={values.title}
        onChangeText={(text) => set("title", text)}
        maxLength={180}
        error={titleError}
      />
      <ChoiceChips
        label="Priority"
        options={PRIORITY_OPTIONS}
        selected={[values.priority]}
        onToggle={(priority) => set("priority", priority)}
      />
      <ChoiceChips
        label="Equipment (optional)"
        options={equipmentOptions}
        selected={[values.equipmentId ?? GENERAL]}
        onToggle={(id) => set("equipmentId", id === GENERAL ? null : id)}
      />
      <Input
        label="Details"
        placeholder="Notes for technician or manager"
        value={values.description}
        onChangeText={(text) => set("description", text)}
        multiline
        maxLength={1000}
      />
      <Button label={busy ? "Opening ticket…" : "Open ticket"} icon="plus" loading={busy} onPress={submit} />
      <Button label="Cancel" variant="ghost" disabled={busy} onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: 14 } });
