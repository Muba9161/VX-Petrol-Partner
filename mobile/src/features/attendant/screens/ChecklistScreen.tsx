import { StyleSheet, View } from "react-native";
import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  Glass,
  ProgressBar,
  Skeleton,
  useToast,
} from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { canUseChecklist } from "@/features/auth/screen-access";
import type { Outlet } from "@/features/outlets/api";
import { fonts } from "@/theme/tokens";
import { errorMessage } from "@/lib/api/errors";
import { ChecklistItemRow } from "../components/ChecklistItemRow";
import { AttendantLayout } from "../components/AttendantLayout";
import { OutletGate } from "../components/OutletGate";
import { useChecklist, useSubmitChecklist, useToggleChecklistItem } from "../hooks/useChecklist";

export function ChecklistScreen() {
  const { session } = useAuth();
  return (
    <AttendantLayout
      title="Shift checklist"
      lead="check each item as you finish it."
    >
      <OutletGate permission="checklists:read" allowed={canUseChecklist(session)}>
        {(outlet) => <ChecklistBody outlet={outlet} />}
      </OutletGate>
    </AttendantLayout>
  );
}

function ChecklistBody({ outlet }: { outlet: Outlet }) {
  const toast = useToast();
  const checklist = useChecklist(outlet.id);
  const toggle = useToggleChecklistItem(outlet.id);
  const submit = useSubmitChecklist(outlet.id);

  if (checklist.isPending) {
    return (
      <View style={styles.list}>
        <Skeleton height={72} />
        <Skeleton height={72} />
        <Skeleton height={72} />
      </View>
    );
  }
  if (checklist.isError) {
    return <ErrorState message={errorMessage(checklist.error, "Could not load the checklist.")} onRetry={() => checklist.refetch()} />;
  }

  const { items, submittedAt } = checklist.data;
  if (items.length === 0) {
    return <EmptyState title="No checklist today" message="Your manager hasn't set up a checklist for this outlet yet." />;
  }

  const done = items.filter((item) => item.checked).length;
  const total = items.length;
  const complete = done === total;
  const locked = submittedAt !== null;

  async function toggleItem(itemId: string) {
    try {
      await toggle.mutateAsync(itemId);
    } catch (error) {
      toast.show("Save failed", errorMessage(error, "Could not save the checklist item."), "error");
    }
  }

  async function submitChecklist() {
    try {
      await submit.mutateAsync();
      toast.show("Checklist submitted", "Saved just now · visible to your manager");
    } catch (error) {
      toast.show("Submit failed", errorMessage(error, "Could not submit the checklist."), "error");
    }
  }

  const buttonLabel = locked
    ? "Checklist submitted for today"
    : complete
      ? "Submit checklist"
      : `Finish ${total - done} more to submit`;

  return (
    <View style={styles.list}>
      <Glass radius={22}>
        <View style={styles.summary}>
          <View style={styles.summaryTop}>
            <AppText variant="body" style={styles.bold}>
              {done} of {total} done
            </AppText>
            <AppText variant="meta">
              {locked ? "Submitted today" : complete ? "Ready to submit" : `${total - done} to go`}
            </AppText>
          </View>
          <ProgressBar percent={(done / total) * 100} complete={complete} label="Checklist progress" />
        </View>
      </Glass>

      {items.map((item) => (
        <ChecklistItemRow
          key={item.id}
          item={item}
          locked={locked}
          onToggle={() => toggleItem(item.id)}
        />
      ))}

      <Button
        label={buttonLabel}
        icon="check"
        onPress={submitChecklist}
        loading={submit.isPending}
        disabled={!complete || locked}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  summary: { gap: 10 },
  summaryTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  bold: { fontFamily: fonts.bodySemiBold },
});
