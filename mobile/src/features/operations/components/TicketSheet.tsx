import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Button, Chip, ChoiceChips, Modal, Row, useToast } from "@/components/ui";
import { errorMessage } from "@/lib/api/errors";
import { formatDate } from "@/lib/format";
import { fonts } from "@/theme/tokens";
import { useSetTicketStatus } from "../hooks/useOperations";
import { PRIORITY_LABEL, TICKET_STATUS } from "../operations-model";
import { TICKET_STATUSES, type Ticket, type TicketStatus } from "../schemas";

const STATUS_OPTIONS = TICKET_STATUSES.map((value) => ({ value, label: TICKET_STATUS[value].label }));

interface TicketSheetProps {
  outletId: string;
  /** The ticket to show, or null when the sheet is closed. */
  ticket: Ticket | null;
  canUpdate: boolean;
  onClose: () => void;
}

/** One maintenance ticket: its details, and moving it along where the person may. */
export function TicketSheet({ outletId, ticket, canUpdate, onClose }: TicketSheetProps) {
  // Keep showing the last ticket while the sheet slides closed.
  const [shown, setShown] = useState(ticket);
  if (ticket !== null && ticket !== shown) setShown(ticket);

  return (
    <Modal visible={ticket !== null} title={canUpdate ? "Update ticket" : "Maintenance ticket"} onClose={onClose}>
      {shown ? (
        <TicketDetails key={shown.id} outletId={outletId} ticket={shown} canUpdate={canUpdate} onDone={onClose} />
      ) : null}
    </Modal>
  );
}

function TicketDetails({
  outletId,
  ticket,
  canUpdate,
  onDone,
}: {
  outletId: string;
  ticket: Ticket;
  canUpdate: boolean;
  onDone: () => void;
}) {
  const toast = useToast();
  const setStatus = useSetTicketStatus(outletId);
  const status = TICKET_STATUS[ticket.status];

  function change(next: TicketStatus) {
    if (next === ticket.status || setStatus.isPending) return;
    setStatus.mutate(
      { id: ticket.id, status: next },
      {
        onSuccess: () => toast.show("Ticket updated", `${ticket.title} · ${TICKET_STATUS[next].label.toLowerCase()}`),
        onError: (problem) => toast.show("Update failed", errorMessage(problem, "Could not update ticket."), "error"),
      },
    );
  }

  return (
    <View style={styles.stack}>
      <View style={styles.head}>
        <AppText variant="heading" style={styles.title}>
          {ticket.title}
        </AppText>
        {ticket.description ? <AppText variant="lead">{ticket.description}</AppText> : null}
      </View>

      <View style={styles.details}>
        <Row title={PRIORITY_LABEL[ticket.priority]} meta="Priority" />
        <Row title={ticket.equipmentName ?? "General outlet"} meta="Equipment" />
        <Row title={ticket.reporterName} meta="Reported by" />
        <Row title={formatDate(new Date(ticket.createdAt))} meta="Opened" />
      </View>

      {canUpdate ? (
        <ChoiceChips label="Status" options={STATUS_OPTIONS} selected={[ticket.status]} onToggle={change} />
      ) : (
        <Row title="Status" trailing={<Chip label={status.label} tone={status.tone} />} />
      )}

      <Button label="Close" variant="ghost" onPress={onDone} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  head: { gap: 6 },
  title: { fontFamily: fonts.display },
  details: { gap: 10 },
});
