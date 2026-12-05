"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { useApp } from "@/state/AppStore";
import { ROLES, type Role, type TeamMember } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { InviteDialog } from "./InviteDialog";

const MEMBER_CHIP: Record<TeamMember["state"], { tone: "t" | "a" | "s"; label: string }> = {
  "on-shift": { tone: "t", label: "On shift" },
  invited: { tone: "a", label: "Invited" },
  "off-shift": { tone: "s", label: "Off shift" },
};

export function TeamPage() {
  const { state, dispatch, toast } = useApp();
  const params = useSearchParams();
  const [inviting, setInviting] = useState(params.get("invite") === "1");
  const [q, setQ] = useState("");
  const [role, setRole] = useState<"all" | Role>("all");
  const [outletId, setOutletId] = useState("all");
  const [removing, setRemoving] = useState<TeamMember | null>(null);

  const query = q.trim().toLowerCase();
  const list = state.team.filter((m) => (role === "all" || m.role === role) && (outletId === "all" || m.outletId === outletId) && m.name.toLowerCase().includes(query));
  const outletName = (id: string) => state.outlets.find((o) => o.id === id)?.label ?? "—";
  const onShift = state.team.filter((m) => m.state === "on-shift").length;
  const clearFilters = () => { setQ(""); setRole("all"); setOutletId("all"); };

  return (
    <PortalPage kicker="Team" title="Your team" outlets={false} summary={`${state.team.length} people across ${state.outlets.length} outlets. ${onShift} on shift right now.`}>
      <div className="toolbar">
        <div className="search grow"><Icon name="search" size={18} /><input className="input" type="search" placeholder="Search by name" aria-label="Search team" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input select w-auto" aria-label="Filter by role" value={role} onChange={(e) => setRole(e.target.value as Role | "all")}>
          <option value="all">All roles</option>{ROLES.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select className="input select w-auto" aria-label="Filter by outlet" value={outletId} onChange={(e) => setOutletId(e.target.value)}>
          <option value="all">All outlets</option>{state.outlets.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        <Button variant="primary" icon="plus" onClick={() => setInviting(true)}>Invite staff</Button>
      </div>
      <section className="glass tile" aria-label="Team members">
        {list.length === 0 ? (
          <EmptyState icon="users" kicker="No one found" text="No team member matches these filters." action={<Button onClick={clearFilters}>Clear filters</Button>} />
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Name</th><th>Role</th><th>Outlet</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {list.map((m, i) => {
                  const chip = MEMBER_CHIP[m.state];
                  return (
                    <tr key={m.id}>
                      <td><span className="flex items-center gap-3"><Avatar name={m.name} index={i} /><span className="flex flex-col gap-0.5"><b className="text-row">{m.name}</b><span className="meta">+91 {m.mobile}</span></span></span></td>
                      <td>
                        <select
                          className="input select h-10 min-w-[150px]"
                          aria-label={`Role for ${m.name}`}
                          value={m.role}
                          onChange={(e) => { dispatch({ type: "setRole", id: m.id, role: e.target.value as Role }); toast("Role updated", `${m.name} is now ${e.target.value}.`); }}
                        >
                          {ROLES.map((r) => <option key={r}>{r}</option>)}
                        </select>
                      </td>
                      <td>{outletName(m.outletId)}</td>
                      <td><Chip tone={chip.tone} dot={m.state === "on-shift"}>{chip.label}</Chip><div className="meta mt-1">{m.since}</div></td>
                      <td className="text-right"><Button small variant="danger" icon="trash" aria-label={`Remove ${m.name}`} onClick={() => setRemoving(m)}>Remove</Button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {inviting ? <InviteDialog defaultOutlet={state.activeOutlet} onClose={() => setInviting(false)} /> : null}
      {removing ? (
        <Modal title={`Remove ${removing.name}?`} onClose={() => setRemoving(null)}>
          {({ close }) => (
            <>
              <p className="lead lead-sm">They will lose access to {outletName(removing.outletId)} straight away. Their past attendance and updates stay on record.</p>
              <div className="flex flex-wrap justify-end gap-2.5">
                <Button onClick={close}>Keep on team</Button>
                <Button variant="danger" icon="trash" onClick={() => { dispatch({ type: "removeMember", id: removing.id }); toast("Team member removed", removing.name); close(); }}>Remove</Button>
              </div>
            </>
          )}
        </Modal>
      ) : null}
    </PortalPage>
  );
}
