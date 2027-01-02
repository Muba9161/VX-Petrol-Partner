"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState, ErrorState, PermissionState, Skeleton } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { ApiClientError } from "@/lib/api/client";
import {
  listTeamApi,
  updateTeamMembershipApi,
  type PendingInviteDto,
  type TeamMemberDto,
} from "@/lib/api/team.api";
import { useApp } from "@/state/AppStore";
import { ROLES, type Role } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { InviteDialog } from "./InviteDialog";

export default function TeamPage() {
  const { state, toast } = useApp();
  const params = useSearchParams();
  const [inviting, setInviting] = useState(params.get("invite") === "1");
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | Role>("all");
  const [outletFilter, setOutletFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [members, setMembers] = useState<TeamMemberDto[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PendingInviteDto[]>([]);
  const [invitableRoles, setInvitableRoles] = useState<Role[]>([]);
  const [toggling, setToggling] = useState<TeamMemberDto | null>(null);

  const loadTeam = useCallback(async () => {
    const res = await listTeamApi();
    setMembers(res.members);
    setPendingInvites(res.pendingInvites);
    setInvitableRoles(res.invitableRoles);
  }, []);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      setForbidden(false);
      loadTeam()
        .catch((err) => {
          if (!active) return;
          if (err instanceof ApiClientError && err.status === 403) {
            setForbidden(true);
          } else {
            setError(err instanceof ApiClientError ? err.message : "Could not load team.");
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [loadTeam]);

  const refresh = () => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    loadTeam()
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 403) {
          setForbidden(true);
        } else {
          setError(err instanceof ApiClientError ? err.message : "Could not load team.");
        }
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const handleRoleChange = async (member: TeamMemberDto, nextRole: Role) => {
    try {
      await updateTeamMembershipApi(member.id, { role: nextRole });
      setMembers((prev) => prev.map((m) => (m.id === member.id ? { ...m, role: nextRole } : m)));
      toast("Role updated", `${member.name} is now ${nextRole}.`);
    } catch (err) {
      toast(
        "Role update failed",
        err instanceof ApiClientError ? err.message : "Could not update role.",
        "bad",
      );
    }
  };

  const handleToggleStatus = async (member: TeamMemberDto) => {
    const nextStatus = member.status === "deactivated" ? "active" : "deactivated";
    try {
      await updateTeamMembershipApi(member.id, { status: nextStatus });
      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, status: nextStatus } : m)),
      );
      toast(
        nextStatus === "deactivated" ? "Access deactivated" : "Access restored",
        member.name,
      );
      setToggling(null);
    } catch (err) {
      toast(
        "Action failed",
        err instanceof ApiClientError ? err.message : "Could not update member access.",
        "bad",
      );
    }
  };

  const list = members.filter(
    (m) =>
      (roleFilter === "all" || m.role === roleFilter) &&
      (outletFilter === "all" || (m.outletId ?? "org") === outletFilter) &&
      `${m.name} ${m.mobile}`.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <PortalPage
      kicker="Team"
      title="Your team"
      outlets={false}
      summary={`${members.length} team ${members.length === 1 ? "member" : "members"} · ${pendingInvites.length} pending ${pendingInvites.length === 1 ? "invite" : "invites"}.`}
      onRetry={refresh}
    >
      {forbidden ? (
        <section className="glass tile">
          <PermissionState who="your outlet owner or HR" />
        </section>
      ) : loading ? (
        <Skeleton rows={4} height={58} />
      ) : error ? (
        <ErrorState text={error} onRetry={refresh} />
      ) : (
        <>
          <div className="toolbar">
            <div className="search grow">
              <Icon name="search" size={18} />
              <input
                className="input"
                type="search"
                placeholder="Search by name or mobile"
                aria-label="Search team"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <select
              className="input select"
              style={{ width: "auto" }}
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as Role | "all")}
            >
              <option value="all">All roles</option>
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <select
              className="input select"
              style={{ width: "auto" }}
              aria-label="Filter by outlet"
              value={outletFilter}
              onChange={(e) => setOutletFilter(e.target.value)}
            >
              <option value="all">All outlets</option>
              <option value="org">Org-wide</option>
              {state.outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            {invitableRoles.length > 0 ? (
              <Button variant="primary" icon="plus" onClick={() => setInviting(true)}>
                Invite staff
              </Button>
            ) : null}
          </div>

          <section className="glass tile" aria-label="Team members">
            {list.length === 0 ? (
              <EmptyState
                icon="users"
                kicker="No one found"
                text={
                  q || roleFilter !== "all" || outletFilter !== "all"
                    ? "No team member matches these filters."
                    : "Invite your managers, supervisors, and fuel attendants."
                }
                action={
                  q || roleFilter !== "all" || outletFilter !== "all" ? (
                    <Button
                      onClick={() => {
                        setQ("");
                        setRoleFilter("all");
                        setOutletFilter("all");
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : invitableRoles.length > 0 ? (
                    <Button variant="primary" icon="plus" onClick={() => setInviting(true)}>
                      Invite staff
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Role</th>
                      <th>Outlet</th>
                      <th>Status</th>
                      <th>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((m, i) => (
                      <tr key={m.id}>
                        <td>
                          <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <Avatar name={m.name} index={i} />
                            <span className="stack" style={{ gap: 2 }}>
                              <b style={{ fontSize: 14.5 }}>{m.name}</b>
                              <span className="meta">{m.mobile}</span>
                            </span>
                          </span>
                        </td>
                        <td>
                          <select
                            className="input select"
                            style={{ height: 40, minWidth: 160 }}
                            aria-label={`Role for ${m.name}`}
                            value={m.role}
                            onChange={(e) => handleRoleChange(m, e.target.value as Role)}
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>{m.outletLabel}</td>
                        <td>
                          <Chip
                            tone={m.status === "active" ? "t" : m.status === "invited" ? "a" : "r"}
                            dot={m.status === "active"}
                          >
                            {m.status === "active"
                              ? "Active"
                              : m.status === "invited"
                                ? "Invited"
                                : "Deactivated"}
                          </Chip>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <Button
                            small
                            variant={m.status === "deactivated" ? undefined : "danger"}
                            onClick={() => setToggling(m)}
                          >
                            {m.status === "deactivated" ? "Reactivate" : "Deactivate"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {pendingInvites.length > 0 ? (
            <section className="glass tile" aria-label="Pending invites">
              <div className="stack g6">
                <span className="kicker">Pending invites</span>
                <h2 className="h2">Awaiting password setup</h2>
              </div>
              <ul className="list">
                {pendingInvites.map((inv) => (
                  <li key={inv.id} className="row" style={{ justifyContent: "space-between" }}>
                    <span className="stack" style={{ gap: 2 }}>
                      <b style={{ fontSize: 14.5 }}>
                        {inv.name} · {inv.role}
                      </b>
                      <span className="meta">
                        {inv.mobile} · {inv.outletLabel} · expires{" "}
                        {new Date(inv.expiresAt).toLocaleDateString("en-IN")}
                      </span>
                    </span>
                    <Chip tone="a">Invite pending</Chip>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}

      {inviting && invitableRoles.length > 0 ? (
        <InviteDialog
          defaultOutlet={state.activeOutlet}
          invitableRoles={invitableRoles}
          onClose={() => setInviting(false)}
          onInvited={refresh}
        />
      ) : null}

      {toggling ? (
        <Modal
          title={
            toggling.status === "deactivated"
              ? `Restore ${toggling.name}?`
              : `Deactivate ${toggling.name}?`
          }
          onClose={() => setToggling(null)}
        >
          <p className="lead lead-sm">
            {toggling.status === "deactivated"
              ? `${toggling.name} will regain access to ${toggling.outletLabel}.`
              : `They will lose access to ${toggling.outletLabel} straight away. Their past attendance and logs stay on record.`}
          </p>
          <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
            <Button onClick={() => setToggling(null)}>Cancel</Button>
            <Button
              variant={toggling.status === "deactivated" ? "primary" : "danger"}
              onClick={() => handleToggleStatus(toggling)}
            >
              {toggling.status === "deactivated" ? "Reactivate" : "Deactivate"}
            </Button>
          </div>
        </Modal>
      ) : null}
    </PortalPage>
  );
}
