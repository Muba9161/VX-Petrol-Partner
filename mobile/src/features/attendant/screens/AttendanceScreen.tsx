import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  AppText,
  Button,
  Chip,
  ErrorState,
  Glass,
  Skeleton,
  useToast,
} from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useCan } from "@/features/auth/permissions";
import { canClockIn } from "@/features/auth/screen-access";
import type { Outlet } from "@/features/outlets/api";
import { errorMessage } from "@/lib/api/errors";
import { fonts } from "@/theme/tokens";
import { LeaveRequests, RecentShifts } from "../components/AttendanceHistory";
import { LeaveSheet, type LeaveRequest } from "../components/LeaveSheet";
import { AttendantLayout } from "../components/AttendantLayout";
import { OutletGate } from "../components/OutletGate";
import { useAttendance, useClockIn, useClockOut, useLeaves, useRequestLeave } from "../hooks/useAttendance";

export function AttendanceScreen() {
  const { session } = useAuth();
  return (
    <AttendantLayout
      title="Attendance"
      lead="Clock in when your shift starts and out when it ends."
      leadWithOutlet={false}
    >
      <OutletGate permission="attendance:self" allowed={canClockIn(session)}>
        {(outlet) => <AttendanceBody outlet={outlet} />}
      </OutletGate>
    </AttendantLayout>
  );
}

function AttendanceBody({ outlet }: { outlet: Outlet }) {
  const toast = useToast();
  const canRequestLeave = useCan("leave:request_self");
  const attendance = useAttendance(outlet.id);
  const leaves = useLeaves(outlet.id);
  const clockIn = useClockIn(outlet.id);
  const clockOut = useClockOut(outlet.id);
  const requestLeave = useRequestLeave(outlet.id);
  const [leaveOpen, setLeaveOpen] = useState(false);

  if (attendance.isPending) {
    return (
      <View style={styles.list}>
        <Skeleton height={140} />
        <Skeleton height={52} />
      </View>
    );
  }
  if (attendance.isError) {
    return <ErrorState message={errorMessage(attendance.error, "Could not load attendance.")} onRetry={() => attendance.refetch()} />;
  }

  const { activeLog, logs } = attendance.data;
  const onShift = activeLog !== null;
  const busy = clockIn.isPending || clockOut.isPending;

  async function toggleClock() {
    try {
      if (activeLog) {
        const result = await clockOut.mutateAsync();
        toast.show("Clocked out", `${result.durationLabel} · visible to your manager`);
      } else {
        const result = await clockIn.mutateAsync();
        toast.show("Clocked in", `${result.clockInLabel} · ${outlet.label}`);
      }
    } catch (error) {
      toast.show("Attendance update failed", errorMessage(error, "Please try again."), "error");
    }
  }

  async function sendLeave(request: LeaveRequest) {
    await requestLeave.mutateAsync(request);
    toast.show("Leave requested", "Sent to your outlet manager.");
  }

  return (
    <View style={styles.list}>
      <Glass radius={22}>
        <View style={styles.shift}>
          <View style={styles.shiftTop}>
            <AppText variant="kicker">Current shift</AppText>
            <Chip label={onShift ? "On shift" : "Off shift"} tone={onShift ? "success" : "neutral"} />
          </View>
          <AppText variant="title" style={styles.shiftTime}>
            {activeLog ? `In at ${activeLog.clockInLabel}` : "Not clocked in"}
          </AppText>
          <AppText variant="meta">
            {outlet.label} · {outlet.hours}
          </AppText>
        </View>
      </Glass>

      <Button label={onShift ? "Clock out" : "Clock in"} icon="clock" onPress={toggleClock} loading={busy} />
      {canRequestLeave ? (
        <Button label="Request leave" variant="ghost" onPress={() => setLeaveOpen(true)} />
      ) : null}

      <RecentShifts logs={logs} />
      <LeaveRequests leaves={leaves.data ?? []} />

      <LeaveSheet visible={leaveOpen} onClose={() => setLeaveOpen(false)} onSubmit={sendLeave} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 16 },
  shift: { gap: 12 },
  shiftTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  shiftTime: { fontFamily: fonts.display, fontSize: 34, lineHeight: 36, letterSpacing: -1 },
});
