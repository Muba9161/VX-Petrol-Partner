import { router } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, EmptyState, ErrorState, Input, PermissionState, Skeleton, useToast } from "@/components/ui";
import { AttendantLayout } from "@/features/attendant/components/AttendantLayout";
import { useAuth } from "@/features/auth/AuthProvider";
import { can } from "@/features/auth/permissions";
import { canSeeOutlets } from "@/features/auth/screen-access";
import { useTeam } from "@/features/overview/hooks/useOverview";
import { errorMessage } from "@/lib/api/errors";
import { useActiveOutlet } from "../ActiveOutletProvider";
import { OutletCard, type OutletCardAccess } from "../components/OutletCard";
import { OutletFormSheet, type OutletSheetState } from "../components/OutletFormSheet";
import { useEntities, useSetOutletOpen } from "../hooks/useOutlets";
import { filterOutlets } from "../outlet-form";
import type { Outlet } from "../schemas";

/** The web portal's Outlets page: every outlet on the account, with add, edit and open/closed. */
export function OutletsScreen() {
  const { session } = useAuth();
  const { outlets, loading } = useActiveOutlet();
  const count = outlets.length;

  return (
    <AttendantLayout
      kicker="Outlets"
      title="Your outlets"
      lead={
        loading
          ? "Each has its own documents, team and availability."
          : `${count} ${count === 1 ? "outlet" : "outlets"} on your account. Each has its own documents, team and availability.`
      }
      leadWithOutlet={false}
      outletSwitcher={false}
      back={{ label: "More", onPress: () => router.navigate("/more") }}
    >
      {canSeeOutlets(session) ? <OutletsBody /> : <PermissionState askWho="the outlet owner" />}
    </AttendantLayout>
  );
}

function OutletsBody() {
  const { session } = useAuth();
  const toast = useToast();
  const { outlets, loading, error, reload, select } = useActiveOutlet();
  const canReadEntities = can(session, "entities:read");
  const canReadTeam = can(session, "team:read");
  const access: OutletCardAccess = {
    documents: can(session, "documents:read"),
    availability: can(session, "availability:update"),
    write: can(session, "outlets:write"),
  };
  // Adding an outlet may need a new business entity, which only these roles can create.
  const canAdd = access.write && can(session, "entities:write");

  const entities = useEntities(canReadEntities);
  const team = useTeam(canReadTeam);
  const setOpen = useSetOutletOpen();
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState<OutletSheetState>(null);

  const staffByOutlet = useMemo(() => {
    const counts = new Map<string, number>();
    for (const member of team.data?.members ?? []) {
      if (member.outletId) counts.set(member.outletId, (counts.get(member.outletId) ?? 0) + 1);
    }
    return counts;
  }, [team.data]);

  if (loading) {
    return (
      <View style={styles.stack}>
        <Skeleton height={260} />
        <Skeleton height={260} />
      </View>
    );
  }
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const list = filterOutlets(outlets, query);

  function toggleOpen(outlet: Outlet, isOpen: boolean) {
    setOpen.mutate(
      { outletId: outlet.id, isOpen },
      {
        onSuccess: () => toast.show(isOpen ? "Outlet marked open" : "Outlet marked closed", outlet.label),
        onError: (problem) =>
          toast.show("Update failed", errorMessage(problem, "Could not update outlet status."), "error"),
      },
    );
  }

  function openFor(outlet: Outlet, path: "/documents" | "/availability") {
    select(outlet.id);
    router.navigate(path);
  }

  return (
    <View style={styles.stack}>
      {outlets.length > 0 ? (
        <Input
          label="Search outlets"
          placeholder="Search by name, city, state or OMC"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          returnKeyType="search"
        />
      ) : null}

      {list.length === 0 ? (
        query ? (
          <EmptyState
            title="No outlets found"
            message={`No outlet matches “${query.trim()}”.`}
            actionLabel="Clear search"
            onAction={() => setQuery("")}
          />
        ) : (
          <EmptyState
            title="No outlets found"
            message="Add your first outlet to start its document checklist."
            {...(canAdd ? { actionLabel: "Add outlet", onAction: () => setSheet({ mode: "add" }) } : {})}
          />
        )
      ) : (
        list.map((outlet) => (
          <OutletCard
            key={outlet.id}
            outlet={outlet}
            entity={entities.data?.find((e) => e.id === outlet.businessEntityId) ?? null}
            staff={canReadTeam && team.data ? (staffByOutlet.get(outlet.id) ?? 0) : null}
            access={access}
            onToggleOpen={(isOpen) => toggleOpen(outlet, isOpen)}
            onEdit={() => setSheet({ mode: "edit", outlet })}
            onOpenDocuments={() => openFor(outlet, "/documents")}
            onOpenAvailability={() => openFor(outlet, "/availability")}
            onMakeActive={() => {
              select(outlet.id);
              toast.show("Outlet selected", outlet.label);
            }}
          />
        ))
      )}

      {canAdd && outlets.length > 0 ? (
        <Button label="Add outlet" icon="plus" onPress={() => setSheet({ mode: "add" })} />
      ) : null}

      <OutletFormSheet state={sheet} outlets={outlets} onClose={() => setSheet(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
});
