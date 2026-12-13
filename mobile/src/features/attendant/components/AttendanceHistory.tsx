import { StyleSheet, View } from "react-native";
import { AppText, Chip, Row } from "@/components/ui";
import { formatIsoDate } from "@/lib/format";
import type { AttendanceLog, Leave } from "../schemas";

const LEAVE_TYPE_LABEL: Record<Leave["leaveType"], string> = {
  casual: "Casual",
  sick: "Sick",
  emergency: "Emergency",
  unpaid: "Unpaid",
};

const LEAVE_STATUS: Record<Leave["status"], { label: string; tone: "success" | "error" | "attention" }> = {
  approved: { label: "Approved", tone: "success" },
  declined: { label: "Declined", tone: "error" },
  pending: { label: "Pending", tone: "attention" },
};

export function RecentShifts({ logs }: { logs: AttendanceLog[] }) {
  return (
    <View style={styles.section}>
      <AppText variant="kicker">Recent shifts</AppText>
      {logs.length === 0 ? (
        <AppText variant="meta">No clock-ins recorded yet.</AppText>
      ) : (
        logs.slice(0, 7).map((log) => (
          <Row
            key={log.id}
            title={log.dayLabel}
            meta={`${log.clockInLabel} – ${log.clockOutLabel ?? "Active"}`}
            trailing={<Chip label={log.durationLabel} tone={log.clockOutAt ? "neutral" : "success"} />}
          />
        ))
      )}
    </View>
  );
}

export function LeaveRequests({ leaves }: { leaves: Leave[] }) {
  if (leaves.length === 0) return null;
  return (
    <View style={styles.section}>
      <AppText variant="kicker">Leave requests</AppText>
      {leaves.slice(0, 4).map((leave) => {
        const status = LEAVE_STATUS[leave.status];
        return (
          <Row
            key={leave.id}
            title={LEAVE_TYPE_LABEL[leave.leaveType]}
            meta={`${formatIsoDate(leave.startDate)} to ${formatIsoDate(leave.endDate)}`}
            trailing={<Chip label={status.label} tone={status.tone} />}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: 10 } });
