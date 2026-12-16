import { StyleSheet, View } from "react-native";
import { AppText, EmptyState, Glass, Row } from "@/components/ui";
import { logAge, logMeta, logTitle } from "../availability-model";
import type { AvailabilityLog } from "../schemas";

/** The web page's "Recent updates": who changed which fuel, from where, and when. */
export function AvailabilityHistory({ logs }: { logs: AvailabilityLog[] }) {
  const now = new Date();
  return (
    <Glass>
      <View style={styles.stack}>
        <View style={styles.heading}>
          <AppText variant="kicker">History</AppText>
          <AppText variant="heading" accessibilityRole="header">
            Recent updates
          </AppText>
        </View>
        {logs.length === 0 ? (
          <EmptyState title="No updates yet" message="Updates from you and your team will appear here." />
        ) : (
          <View style={styles.list} accessibilityLabel="Recent updates">
            {logs.map((log) => (
              <Row
                key={log.id}
                title={logTitle(log)}
                meta={`${logMeta(log)}\n${logAge(log.createdAt, now)}`}
              />
            ))}
          </View>
        )}
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  heading: { gap: 4 },
  list: { gap: 8 },
});
