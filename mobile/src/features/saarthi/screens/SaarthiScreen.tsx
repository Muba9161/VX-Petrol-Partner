import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { ErrorState, PermissionState, Skeleton } from "@/components/ui";
import { AttendantLayout } from "@/features/attendant/components/AttendantLayout";
import { OutletGate } from "@/features/attendant/components/OutletGate";
import { useAuth } from "@/features/auth/AuthProvider";
import { can } from "@/features/auth/permissions";
import { canSeeOutlets, canSeeSaarthi } from "@/features/auth/screen-access";
import type { Outlet } from "@/features/outlets/api";
import { ApiClientError, errorMessage } from "@/lib/api/errors";
import { DriverPreviewCard } from "../components/DriverPreviewCard";
import { SaarthiStatusCard } from "../components/SaarthiStatusCard";
import { SyncActivityCard } from "../components/SyncActivityCard";
import { useSaarthiStatus, useSaarthiVisibilitySwitch } from "../hooks/useSaarthi";

/** The web portal's Saarthi listing page, opened from More. */
export function SaarthiScreen() {
  const { session } = useAuth();
  return (
    <AttendantLayout
      kicker="Saarthi listing"
      title="Your Saarthi listing"
      lead="verified station records and fresh fuel availability. Only approved public data is shared."
      back={{ label: "More", onPress: () => router.navigate("/more") }}
    >
      <OutletGate permission="outlets:read" allowed={canSeeSaarthi(session)}>
        {(outlet) => <SaarthiBody key={outlet.id} outlet={outlet} />}
      </OutletGate>
    </AttendantLayout>
  );
}

function SaarthiBody({ outlet }: { outlet: Outlet }) {
  const { session } = useAuth();
  const status = useSaarthiStatus(outlet.id);
  const visibility = useSaarthiVisibilitySwitch(outlet);

  if (status.isPending) {
    return (
      <View style={styles.stack}>
        <Skeleton height={260} />
        <Skeleton height={200} />
      </View>
    );
  }
  if (status.isError) {
    if (status.error instanceof ApiClientError && status.error.status === 403) {
      return <PermissionState askWho="your outlet owner" />;
    }
    return (
      <ErrorState
        message={errorMessage(status.error, "Could not load the Saarthi listing.")}
        onRetry={() => void status.refetch()}
      />
    );
  }

  const data = status.data;
  return (
    <View style={styles.stack}>
      <SaarthiStatusCard
        status={data}
        outletLabel={outlet.label}
        onToggleVisible={can(session, "outlets:write") ? visibility.toggle : null}
        saving={visibility.saving}
        links={{ documents: can(session, "documents:read"), outlets: canSeeOutlets(session) }}
      />
      <DriverPreviewCard preview={data.publicPreview} live={data.eligible && data.visible} />
      <SyncActivityCard logs={data.syncLogs} />
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: 16 } });
