import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Chip, FadeIn, ProgressBar, Surface, Tabs } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { TICKET_STATUS } from "@/features/operations/operations-model";
import type { Ticket } from "@/features/operations/schemas";
import { daysLabel, type Renewal } from "../overview-model";
import { OverviewCard, QueryBody, type QueryLike } from "./OverviewCard";

type ListId = "renewals" | "maintenance";

interface ComingUpCardProps {
  /** Null when the role cannot read documents. */
  renewals: QueryLike<Renewal[]> | null;
  /** Null when the role cannot read maintenance tickets. */
  tickets: QueryLike<Ticket[]> | null;
}

const TITLES: Record<ListId, string> = { renewals: "Document renewals", maintenance: "Maintenance tickets" };

/** Upcoming document renewals and the latest maintenance tickets, one list at a time. */
export function ComingUpCard({ renewals, tickets }: ComingUpCardProps) {
  const options = [
    ...(renewals ? [{ value: "renewals" as const, label: "Renewals" }] : []),
    ...(tickets ? [{ value: "maintenance" as const, label: "Maintenance" }] : []),
  ];
  const [picked, setPicked] = useState<ListId>(options[0]?.value ?? "renewals");
  if (options.length === 0) return null;
  const list = options.some((o) => o.value === picked) ? picked : options[0]!.value;

  return (
    <OverviewCard kicker="Coming up">
      <AppText variant="heading">{TITLES[list]}</AppText>
      {options.length > 1 ? <Tabs options={options} value={list} onChange={setPicked} /> : null}
      <FadeIn key={list}>
        {list === "renewals" && renewals ? (
          <QueryBody query={renewals} failure="Could not load renewals.">
            {(items) => <RenewalList items={items} />}
          </QueryBody>
        ) : null}
        {list === "maintenance" && tickets ? (
          <QueryBody query={tickets} failure="Could not load maintenance tickets.">
            {(items) => <TicketList items={items.slice(0, 3)} />}
          </QueryBody>
        ) : null}
      </FadeIn>
    </OverviewCard>
  );
}

function RenewalList({ items }: { items: Renewal[] }) {
  const { colors } = useTheme();
  if (items.length === 0) return <Empty text="No documents at this outlet have an expiry date yet." />;
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <Surface key={item.id}>
          <View style={styles.cellTop}>
            <AppText variant="body" style={styles.title}>
              {item.title}
            </AppText>
            <AppText
              variant="meta"
              style={[styles.days, { color: item.soon ? colors.attention.text : colors.success.text }]}
            >
              {daysLabel(item.days)}
            </AppText>
          </View>
          <AppText variant="meta">
            {item.soon ? "Reminder sent to you and the outlet manager" : "Upload the renewed copy when ready"}
          </AppText>
          <ProgressBar
            percent={Math.max(6, Math.round((item.days / 365) * 100))}
            complete={!item.soon}
            label={`${item.title}: ${daysLabel(item.days)} until it expires`}
          />
        </Surface>
      ))}
    </View>
  );
}

function TicketList({ items }: { items: Ticket[] }) {
  if (items.length === 0) return <Empty text="No maintenance tickets for this outlet." />;
  return (
    <View style={styles.list}>
      {items.map((ticket) => {
        const chip = TICKET_STATUS[ticket.status];
        return (
          <Surface key={ticket.id}>
            <View style={styles.cellTop}>
              <AppText variant="body" style={styles.title}>
                {ticket.title}
              </AppText>
              <Chip label={chip.label} tone={chip.tone} />
            </View>
            <AppText variant="meta">
              {ticket.equipmentName ? `${ticket.equipmentName} · ` : ""}
              {`Reported by ${ticket.reporterName}`}
            </AppText>
          </Surface>
        );
      })}
    </View>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <Surface>
      <AppText variant="lead">{text}</AppText>
    </Surface>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  cellTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  title: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 14.5 },
  days: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
});
