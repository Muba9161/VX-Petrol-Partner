import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { ChoiceChips } from "@/components/ui";
import { MEMBERSHIP_ROLES } from "@/features/auth/roles";
import type { Outlet } from "@/features/outlets/schemas";
import type { TeamMember } from "../schemas";
import { ALL, ORG_WIDE, type TeamFilters } from "../team-model";

interface TeamFilterChipsProps {
  members: readonly TeamMember[];
  outlets: readonly Outlet[];
  filters: TeamFilters;
  onChange: (filters: TeamFilters) => void;
}

/** The web Team page's outlet and role filters, shown only when there is more than one choice. */
export function TeamFilterChips({ members, outlets, filters, onChange }: TeamFilterChipsProps) {
  const outletOptions = useMemo(() => {
    const options = outlets.map((o) => ({ value: o.id, label: o.label }));
    if (members.some((m) => m.outletId === null)) options.unshift({ value: ORG_WIDE, label: "Org-wide" });
    return options;
  }, [members, outlets]);

  const roleOptions = useMemo(() => {
    const present = new Set(members.map((m) => m.role));
    return MEMBERSHIP_ROLES.filter((r) => present.has(r)).map((value) => ({ value, label: value }));
  }, [members]);

  return (
    <View style={styles.stack}>
      {outletOptions.length > 1 ? (
        <ChoiceChips
          label="Outlet"
          options={[{ value: ALL, label: "All outlets" }, ...outletOptions]}
          selected={[filters.outlet]}
          onToggle={(outlet) => onChange({ ...filters, outlet })}
        />
      ) : null}
      {roleOptions.length > 1 ? (
        <ChoiceChips
          label="Role"
          options={[{ value: ALL, label: "All roles" }, ...roleOptions]}
          selected={[filters.role]}
          onToggle={(role) => onChange({ ...filters, role })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: 14 } });
