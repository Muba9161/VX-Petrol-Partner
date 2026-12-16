import { router } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Banner, useToast } from "@/components/ui";
import { AttendantLayout } from "@/features/attendant/components/AttendantLayout";
import { OutletGate } from "@/features/attendant/components/OutletGate";
import { useAttendance } from "@/features/attendant/hooks/useAttendance";
import { useAvailability } from "@/features/attendant/hooks/useAvailability";
import { useAuth } from "@/features/auth/AuthProvider";
import { can } from "@/features/auth/permissions";
import { UploadSheet } from "@/features/documents/components/UploadSheet";
import { useDocuments } from "@/features/documents/hooks/useDocuments";
import type { OutletDocument } from "@/features/documents/schemas";
import type { Outlet } from "@/features/outlets/api";
import { useTeam } from "@/features/team/hooks/useTeam";
import { errorMessage } from "@/lib/api/errors";
import { greeting } from "@/lib/format";
import { ComingUpCard } from "../components/ComingUpCard";
import { FuelSummaryCard } from "../components/FuelSummaryCard";
import { OnShiftCard } from "../components/OnShiftCard";
import { QueryBody } from "../components/OverviewCard";
import { SaarthiCard } from "../components/SaarthiCard";
import { VerificationCard } from "../components/VerificationCard";
import {
  useBillingSummary,
  useSaarthiStatus,
  useSetSaarthiVisibility,
  useTickets,
} from "../hooks/useOverview";
import { billingNotice, onShiftFrom, staffAtOutlet, summarizeDocuments } from "../overview-model";

/** The web portal's Overview for owners, managers, supervisors, HR and the accountant. */
export function OverviewScreen() {
  const { session } = useAuth();
  const firstName = session?.user.name.split(/\s+/)[0] ?? "";
  return (
    <AttendantLayout
      kicker="Overview"
      title={firstName ? `${greeting(new Date().getHours())}, ${firstName}` : greeting(new Date().getHours())}
      lead="today at a glance."
    >
      <OutletGate permission="outlets:read">{(outlet) => <OverviewBody outlet={outlet} />}</OutletGate>
    </AttendantLayout>
  );
}

function OverviewBody({ outlet }: { outlet: Outlet }) {
  const { session } = useAuth();
  const toast = useToast();
  const allowed = {
    billing: can(session, "billing:read"),
    documents: can(session, "documents:read"),
    upload: can(session, "documents:upload"),
    tickets: can(session, "tickets:read"),
    team: can(session, "team:read"),
    onShift: can(session, "attendance:read_all"),
    visibility: can(session, "outlets:write"),
    updateFuel: can(session, "availability:update"),
  };

  const billing = useBillingSummary(allowed.billing);
  const saarthi = useSaarthiStatus(outlet.id);
  const availability = useAvailability(outlet.id);
  const documents = useDocuments(outlet.id, allowed.documents);
  const tickets = useTickets(outlet.id, allowed.tickets);
  const attendance = useAttendance(allowed.onShift ? outlet.id : undefined);
  const team = useTeam(allowed.team);
  const visibility = useSetSaarthiVisibility(outlet.id);
  const [uploading, setUploading] = useState<OutletDocument | null>(null);

  const summary = useMemo(
    () => (documents.data ? summarizeDocuments(documents.data, new Date()) : undefined),
    [documents.data],
  );
  const notice = billing.data ? billingNotice(billing.data) : null;

  function toggleVisible(visible: boolean) {
    visibility.mutate(visible, {
      onSuccess: () => toast.show(visible ? "Visibility switched on" : "Visibility switched off", outlet.label),
      onError: (error) =>
        toast.show("Could not update visibility", errorMessage(error, "Please try again."), "error"),
    });
  }

  return (
    <View style={styles.stack}>
      {notice ? <Banner tone="attention" message={notice} /> : null}

      {allowed.documents ? (
        <QueryBody query={{ ...documents, data: summary }} failure="Could not load documents." skeletonHeight={180}>
          {(data) => (
            <VerificationCard
              summary={data}
              onOpenChecklist={() => router.navigate("/documents")}
              onUpload={allowed.upload ? setUploading : null}
            />
          )}
        </QueryBody>
      ) : null}

      <QueryBody query={saarthi} failure="Could not load the Saarthi listing." skeletonHeight={200}>
        {(status) => (
          <SaarthiCard
            status={status}
            onToggleVisible={allowed.visibility ? toggleVisible : null}
            saving={visibility.isPending}
          />
        )}
      </QueryBody>

      <QueryBody query={availability} failure="Could not load fuel availability." skeletonHeight={180}>
        {(data) => (
          <FuelSummaryCard
            availability={data}
            onUpdate={allowed.updateFuel ? () => router.navigate("/availability") : null}
          />
        )}
      </QueryBody>

      {allowed.onShift ? (
        <QueryBody query={attendance} failure="Could not load who is on shift." skeletonHeight={140}>
          {(data) => (
            <OnShiftCard
              people={onShiftFrom(data.logs)}
              staffCount={team.data ? staffAtOutlet(team.data.members, outlet.id) : null}
            />
          )}
        </QueryBody>
      ) : null}

      <ComingUpCard
        renewals={allowed.documents ? { ...documents, data: summary?.renewals } : null}
        tickets={allowed.tickets ? tickets : null}
      />

      <UploadSheet outletId={outlet.id} doc={uploading} onClose={() => setUploading(null)} />
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: 16 } });
