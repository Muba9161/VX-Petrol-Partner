import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Chip, EmptyState, FadeIn, Row, Tabs } from "@/components/ui";
import { useCan } from "@/features/auth/permissions";
import { useEquipment, useTickets } from "../hooks/useOperations";
import { filterTickets, TICKET_STATUS, ticketMeta, type TicketFilter } from "../operations-model";
import { TICKET_STATUSES } from "../schemas";
import { NewTicketSheet } from "./NewTicketSheet";
import { PanelGate } from "./PanelGate";
import { TicketSheet } from "./TicketSheet";

const FILTERS: { value: TicketFilter; label: string }[] = [
  { value: "all", label: "All" },
  ...TICKET_STATUSES.map((value) => ({ value, label: TICKET_STATUS[value].label })),
];

/** The web page's Maintenance tab: the outlet's tickets, a status filter and new tickets. */
export function MaintenancePanel({ outletId }: { outletId: string }) {
  const canCreate = useCan("tickets:create");
  const canUpdate = useCan("tickets:update");
  const tickets = useTickets(outletId, true);
  // Only to offer equipment on a new ticket; the form still works without it.
  const equipment = useEquipment(outletId, canCreate);
  const [filter, setFilter] = useState<TicketFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <PanelGate query={tickets} failMessage="Could not load tickets.">
      {(all) => {
        const list = filterTickets(all, filter);
        // Read from the latest list so the sheet shows a status change straight away.
        const open = all.find((t) => t.id === openId) ?? null;
        return (
          <View style={styles.stack}>
            {canCreate ? <Button label="New ticket" icon="plus" onPress={() => setCreating(true)} /> : null}
            <Tabs options={FILTERS} value={filter} onChange={setFilter} />

            <FadeIn key={filter}>
              {list.length === 0 ? (
                <EmptyState
                  title="No tickets"
                  message="No maintenance tickets match this view."
                  {...(filter !== "all"
                    ? { actionLabel: "Show all tickets", onAction: () => setFilter("all") }
                    : canCreate
                      ? { actionLabel: "New ticket", onAction: () => setCreating(true) }
                      : {})}
                />
              ) : (
                <View style={styles.list} accessibilityLabel="Maintenance tickets">
                  {list.map((ticket) => {
                    const status = TICKET_STATUS[ticket.status];
                    return (
                      <Row
                        key={ticket.id}
                        icon="wrench"
                        title={ticket.title}
                        meta={ticketMeta(ticket)}
                        trailing={<Chip label={status.label} tone={status.tone} />}
                        onPress={() => setOpenId(ticket.id)}
                      />
                    );
                  })}
                </View>
              )}
            </FadeIn>

            <TicketSheet outletId={outletId} ticket={open} canUpdate={canUpdate} onClose={() => setOpenId(null)} />
            {canCreate ? (
              <NewTicketSheet
                visible={creating}
                outletId={outletId}
                equipment={equipment.data ?? []}
                onClose={() => setCreating(false)}
              />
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
