import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Avatar, Chip, EmptyState, Row } from "@/components/ui";
import { LEAVE_STATUS } from "@/features/attendant/leave-labels";
import { useStaffLeaves } from "../hooks/useStaffing";
import { leaveDates, leaveTitle, pendingCount } from "../staffing-model";
import { LeaveDecisionSheet } from "./LeaveDecisionSheet";
import { PanelGate } from "./PanelGate";

/** The web page's Leave tab: the outlet's leave requests, to approve or decline. */
export function LeavePanel({ outletId }: { outletId: string }) {
  const leaves = useStaffLeaves(outletId, true);
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <PanelGate query={leaves} failMessage="Could not load leave requests.">
      {(list) => {
        const pending = pendingCount(list);
        // Read from the latest list so a decision made elsewhere shows straight away.
        const open = list.find((l) => l.id === openId) ?? null;
        return list.length === 0 ? (
          <EmptyState title="No leave requests" message="Nobody at this outlet has asked for leave." />
        ) : (
          <View style={styles.list} accessibilityLabel="Leave requests">
            <AppText variant="meta">
              {pending === 0 ? "No requests waiting for a decision." : `${pending} waiting for a decision.`}
            </AppText>
            {list.map((leave, index) => {
              const status = LEAVE_STATUS[leave.status];
              return (
                <Row
                  key={leave.id}
                  title={leaveTitle(leave)}
                  meta={`${leaveDates(leave)} · ${leave.reason}`}
                  leading={<Avatar name={leave.userName} index={index} />}
                  trailing={<Chip label={status.label} tone={status.tone} />}
                  onPress={() => setOpenId(leave.id)}
                />
              );
            })}
            <LeaveDecisionSheet outletId={outletId} leave={open} onClose={() => setOpenId(null)} />
          </View>
        );
      }}
    </PanelGate>
  );
}

const styles = StyleSheet.create({ list: { gap: 10 } });
