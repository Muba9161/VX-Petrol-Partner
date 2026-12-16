import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Avatar, Button, Chip, EmptyState, ErrorState, Row, Skeleton } from "@/components/ui";
import { useAttendance } from "@/features/attendant/hooks/useAttendance";
import { useCan } from "@/features/auth/permissions";
import { useTeam } from "@/features/team/hooks/useTeam";
import { errorMessage } from "@/lib/api/errors";
import { useShifts } from "../hooks/useStaffing";
import { schedulableMembers, SHIFT_STATUS, shiftMeta } from "../staffing-model";
import { PanelGate } from "./PanelGate";
import { ScheduleShiftSheet } from "./ScheduleShiftSheet";

/** The web page's "Shifts & attendance" tab: scheduled shifts and recent clock-ins. */
export function ShiftsPanel({ outletId }: { outletId: string }) {
  // Scheduling picks from the team, which supervisors cannot read; the web hides it for them too.
  const canWriteShifts = useCan("shifts:write");
  const canReadTeam = useCan("team:read");
  const canSchedule = canWriteShifts && canReadTeam;
  const shifts = useShifts(outletId, true);
  const team = useTeam(canSchedule);
  const members = schedulableMembers(team.data?.members ?? [], outletId);
  const [scheduling, setScheduling] = useState(false);

  return (
    <PanelGate query={shifts} failMessage="Could not load shifts.">
      {(list) => (
        <View style={styles.stack}>
          {canSchedule && members.length > 0 ? (
            <Button label="Schedule shift" icon="plus" onPress={() => setScheduling(true)} />
          ) : null}

          <View style={styles.list} accessibilityLabel="Shifts">
            <AppText variant="kicker">Shifts</AppText>
            {list.length === 0 ? (
              <EmptyState title="No shifts" message="No shifts scheduled yet for this outlet." />
            ) : (
              list.map((shift, index) => {
                const status = SHIFT_STATUS[shift.status];
                return (
                  <Row
                    key={shift.id}
                    title={shift.userName}
                    meta={shiftMeta(shift)}
                    leading={<Avatar name={shift.userName} index={index} />}
                    trailing={<Chip label={status.label} tone={status.tone} />}
                  />
                );
              })
            )}
          </View>

          <ClockIns outletId={outletId} />

          {canSchedule ? (
            <ScheduleShiftSheet
              visible={scheduling}
              outletId={outletId}
              members={members}
              onClose={() => setScheduling(false)}
            />
          ) : null}
        </View>
      )}
    </PanelGate>
  );
}

/** Everyone's clock-ins at the outlet, newest first. */
function ClockIns({ outletId }: { outletId: string }) {
  const attendance = useAttendance(outletId);

  return (
    <View style={styles.list} accessibilityLabel="Recent clock-ins">
      <AppText variant="kicker">Recent clock-ins</AppText>
      {attendance.isPending ? (
        <Skeleton height={64} />
      ) : attendance.isError ? (
        <ErrorState
          message={errorMessage(attendance.error, "Could not load clock-ins.")}
          onRetry={() => void attendance.refetch()}
        />
      ) : attendance.data.logs.length === 0 ? (
        <AppText variant="meta">No attendance logs recorded yet.</AppText>
      ) : (
        attendance.data.logs.map((log) => (
          <Row
            key={log.id}
            title={log.userName}
            meta={`${log.dayLabel} · ${log.clockInLabel} – ${log.clockOutLabel ?? "On shift"}`}
            trailing={<Chip label={log.durationLabel} tone={log.clockOutAt ? "neutral" : "success"} />}
          />
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  list: { gap: 10 },
});
