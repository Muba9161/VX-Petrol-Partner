import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Avatar, Button, Chip, Modal, Row, useToast } from "@/components/ui";
import { LEAVE_STATUS, LEAVE_TYPE_LABEL } from "@/features/attendant/leave-labels";
import { errorMessage } from "@/lib/api/errors";
import { fonts } from "@/theme/tokens";
import { useDecideLeave } from "../hooks/useStaffing";
import type { LeaveDecision, StaffLeave } from "../schemas";
import { leaveDates } from "../staffing-model";

interface LeaveDecisionSheetProps {
  outletId: string;
  /** The request to show, or null when the sheet is closed. */
  leave: StaffLeave | null;
  onClose: () => void;
}

/** One leave request: its details, and approving or declining it while it is pending. */
export function LeaveDecisionSheet({ outletId, leave, onClose }: LeaveDecisionSheetProps) {
  // Keep showing the last request while the sheet slides closed.
  const [shown, setShown] = useState(leave);
  if (leave !== null && leave !== shown) setShown(leave);

  return (
    <Modal visible={leave !== null} title="Leave request" onClose={onClose}>
      {shown ? <LeaveDetails key={shown.id} outletId={outletId} leave={shown} onDone={onClose} /> : null}
    </Modal>
  );
}

function LeaveDetails({ outletId, leave, onDone }: { outletId: string; leave: StaffLeave; onDone: () => void }) {
  const toast = useToast();
  const decide = useDecideLeave(outletId);
  const [choice, setChoice] = useState<LeaveDecision | null>(null);
  const status = LEAVE_STATUS[leave.status];

  function send(decision: LeaveDecision) {
    setChoice(decision);
    decide.mutate(
      { leaveId: leave.id, decision },
      {
        onSuccess: () => {
          toast.show(decision === "approved" ? "Leave approved" : "Leave declined", leave.userName);
          onDone();
        },
        onError: (problem) =>
          toast.show("Decision failed", errorMessage(problem, "Could not update leave request."), "error"),
      },
    );
  }

  return (
    <View style={styles.stack}>
      <View style={styles.head}>
        <Avatar name={leave.userName} size={56} />
        <View style={styles.headText}>
          <AppText variant="heading" style={styles.name}>
            {leave.userName}
          </AppText>
          <Chip label={status.label} tone={status.tone} />
        </View>
      </View>

      <View style={styles.details}>
        <Row title={LEAVE_TYPE_LABEL[leave.leaveType]} meta="Leave type" />
        <Row title={leaveDates(leave)} meta="Dates" />
        <Row title={leave.reason} meta="Reason" />
      </View>

      {leave.status === "pending" ? (
        <>
          <Button
            label="Approve"
            icon="check"
            loading={decide.isPending && choice === "approved"}
            disabled={decide.isPending}
            onPress={() => send("approved")}
          />
          <Button
            label="Decline"
            variant="danger"
            loading={decide.isPending && choice === "declined"}
            disabled={decide.isPending}
            onPress={() => send("declined")}
          />
        </>
      ) : null}
      <Button label="Close" variant="ghost" disabled={decide.isPending} onPress={onDone} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  head: { flexDirection: "row", alignItems: "center", gap: 14 },
  headText: { flex: 1, gap: 6 },
  name: { fontFamily: fonts.display },
  details: { gap: 10 },
});
