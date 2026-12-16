import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Banner, Button, DateStepper, Input, Modal, Tabs } from "@/components/ui";
import { errorMessage } from "@/lib/api/errors";
import { todayIst } from "@/lib/format";
import { LEAVE_TYPE_LABEL } from "../leave-labels";
import { LEAVE_TYPES, type LeaveType } from "../schemas";

const TYPE_OPTIONS = LEAVE_TYPES.map((value) => ({ value, label: LEAVE_TYPE_LABEL[value] }));

export interface LeaveRequest {
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}

interface LeaveSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (request: LeaveRequest) => Promise<void>;
}

export function LeaveSheet({ visible, onClose, onSubmit }: LeaveSheetProps) {
  return (
    <Modal visible={visible} title="Request leave" onClose={onClose}>
      <LeaveForm onClose={onClose} onSubmit={onSubmit} />
    </Modal>
  );
}

/** Mounted only while the sheet is open, so every request starts from a clean form. */
function LeaveForm({ onClose, onSubmit }: Pick<LeaveSheetProps, "onClose" | "onSubmit">) {
  const [today] = useState(() => todayIst());
  const [leaveType, setLeaveType] = useState<LeaveType>("casual");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function changeStart(next: string) {
    setStartDate(next);
    if (endDate < next) setEndDate(next);
  }

  async function send() {
    if (reason.trim().length < 3) {
      setReasonError("Enter a brief reason.");
      return;
    }
    setReasonError(undefined);
    setFormError(null);
    setBusy(true);
    try {
      await onSubmit({ leaveType, startDate, endDate, reason: reason.trim() });
      onClose();
    } catch (error) {
      setFormError(errorMessage(error, "Could not send your leave request."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.form}>
      <Tabs options={TYPE_OPTIONS} value={leaveType} onChange={setLeaveType} />
      <DateStepper label="From" value={startDate} min={today} onChange={changeStart} />
      <DateStepper label="To" value={endDate} min={startDate} onChange={setEndDate} />
      <Input
        label="Reason"
        placeholder="Brief reason for your manager"
        value={reason}
        onChangeText={setReason}
        error={reasonError}
        multiline
        maxLength={400}
      />
      {formError ? <Banner tone="error" message={formError} /> : null}
      <Button label="Send request" onPress={send} loading={busy} />
      <Button label="Cancel" variant="ghost" onPress={onClose} disabled={busy} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: 14 } });
