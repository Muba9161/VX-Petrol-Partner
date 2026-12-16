import { StyleSheet, View } from "react-native";
import { AppText, Chip, EmptyState, Glass, Row } from "@/components/ui";
import { SYNC_STATUS, syncTime, syncTitle } from "../saarthi-model";
import type { SaarthiSyncLog } from "../schemas";

/** The web page's "Sync activity": recent public snapshots and whether each reached Saarthi. */
export function SyncActivityCard({ logs }: { logs: SaarthiSyncLog[] }) {
  return (
    <Glass>
      <View style={styles.stack}>
        <View style={styles.heading}>
          <AppText variant="kicker">Sync activity</AppText>
          <AppText variant="heading" accessibilityRole="header">
            Recent Saarthi payload snapshots
          </AppText>
        </View>
        {logs.length === 0 ? (
          <EmptyState
            title="No sync events yet"
            message="Eligibility transitions and fuel updates automatically log sanitized Saarthi snapshots here."
          />
        ) : (
          <View style={styles.list} accessibilityLabel="Sync activity">
            {logs.map((log) => {
              const status = SYNC_STATUS[log.status];
              return (
                <Row
                  key={log.id}
                  title={syncTitle(log)}
                  meta={syncTime(log.createdAt)}
                  trailing={<Chip label={status.label} tone={status.tone} />}
                />
              );
            })}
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
