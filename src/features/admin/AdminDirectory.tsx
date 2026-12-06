"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import {
  listAdminOrganizationsApi,
  listAdminOutletsApi,
  type AdminOrgRow,
  type AdminOutletRow,
} from "@/lib/api/admin.api";
import { ApiClientError } from "@/lib/api/client";
import { ReviewQueue } from "./ReviewQueue";

type DirectoryTab = "organizations" | "outlets" | "reviews";

const VERIFICATION_LABEL: Record<AdminOutletRow["verificationStatus"], { label: string; tone: "t" | "a" | "r" | "s" }> = {
  verified: { label: "Verified", tone: "t" },
  in_review: { label: "Manual review", tone: "a" },
  action_required: { label: "Resubmit", tone: "r" },
  unverified: { label: "Unverified", tone: "s" },
};

export function AdminDirectory() {
  const [tab, setTab] = useState<DirectoryTab>("organizations");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [orgs, setOrgs] = useState<{ items: AdminOrgRow[]; total: number; limit: number }>({
    items: [],
    total: 0,
    limit: 20,
  });
  const [outlets, setOutlets] = useState<{ items: AdminOutletRow[]; total: number; limit: number }>({
    items: [],
    total: 0,
    limit: 20,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchDirectory = useCallback(async () => {
    if (tab === "reviews") return;
    if (tab === "organizations") {
      const res = await listAdminOrganizationsApi({ q: query, page, limit: 20 });
      setOrgs({ items: res.items, total: res.total, limit: res.limit });
    } else {
      const res = await listAdminOutletsApi({ q: query, page, limit: 20 });
      setOutlets({ items: res.items, total: res.total, limit: res.limit });
    }
  }, [tab, query, page]);

  useEffect(() => {
    if (tab === "reviews") return;
    let active = true;
    const start = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      fetchDirectory()
        .catch((err) => {
          if (active) {
            setError(err instanceof ApiClientError ? err.message : "Could not load directory.");
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(start);
    };
  }, [tab, fetchDirectory]);

  const loadData = () => {
    setLoading(true);
    setError(null);
    fetchDirectory()
      .catch((err) => {
        setError(err instanceof ApiClientError ? err.message : "Could not load directory.");
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const currentTotal = tab === "organizations" ? orgs.total : outlets.total;
  const currentLimit = tab === "organizations" ? orgs.limit : outlets.limit;
  const totalPages = Math.max(1, Math.ceil(currentTotal / currentLimit));

  return (
    <section className="glass tile" aria-label="Admin directory">
      <div className="toolbar" style={{ justifyContent: "space-between" }}>
        <Tabs
          label="Directory view"
          value={tab}
          onChange={(next) => {
            setTab(next);
            setPage(1);
          }}
          tabs={[
            { id: "organizations", label: "Organizations" },
            { id: "outlets", label: "Outlets" },
            { id: "reviews", label: "Compliance queue" },
          ]}
        />
        {tab !== "reviews" ? (
          <div className="search grow" style={{ maxWidth: 420 }}>
            <Icon name="search" size={18} />
            <input
              className="input"
              type="search"
              placeholder={
                tab === "organizations"
                  ? "Search organization, owner name, email or mobile"
                  : "Search outlet, city, state, pincode or OMC"
              }
              aria-label="Search directory"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
        ) : null}
      </div>

      {tab === "reviews" ? (
        <ReviewQueue />
      ) : loading ? (
        <Skeleton rows={4} height={52} />
      ) : error ? (
        <ErrorState text={error} onRetry={loadData} />
      ) : tab === "organizations" ? (
        orgs.items.length === 0 ? (
          <EmptyState
            icon="users"
            kicker="No organizations"
            text={query ? `No organization matches “${query}”.` : "No organizations registered yet."}
            action={query ? <Button onClick={() => setSearchInput("")}>Clear search</Button> : undefined}
          />
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Organization</th>
                  <th>Owner</th>
                  <th>Entities</th>
                  <th>Outlets</th>
                  <th>Plan</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orgs.items.map((org) => (
                  <tr key={org.id}>
                    <td>
                      <span className="stack" style={{ gap: 2 }}>
                        <b>{org.name}</b>
                        <span className="meta">{new Date(org.createdAt).toLocaleDateString("en-IN")}</span>
                      </span>
                    </td>
                    <td>
                      <span className="stack" style={{ gap: 2 }}>
                        <span>{org.ownerName}</span>
                        <span className="meta">
                          {org.ownerMobile}
                          {org.ownerEmail ? ` · ${org.ownerEmail}` : ""}
                        </span>
                      </span>
                    </td>
                    <td>{org.entityCount}</td>
                    <td>{org.outletCount}</td>
                    <td>
                      <Chip tone={org.foundingOfferClaimed ? "a" : "s"}>
                        {org.foundingOfferClaimed ? "Founding 100" : "Standard"}
                      </Chip>
                    </td>
                    <td>
                      <Chip tone={org.status === "active" ? "t" : "r"} dot={org.status === "active"}>
                        {org.status === "active" ? "Active" : "Suspended"}
                      </Chip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : outlets.items.length === 0 ? (
        <EmptyState
          icon="outlets"
          kicker="No outlets"
          text={query ? `No outlet matches “${query}”.` : "No outlets added yet."}
          action={query ? <Button onClick={() => setSearchInput("")}>Clear search</Button> : undefined}
        />
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Outlet</th>
                <th>Organization & entity</th>
                <th>OMC</th>
                <th>Location</th>
                <th>Verification</th>
                <th>Saarthi</th>
              </tr>
            </thead>
            <tbody>
              {outlets.items.map((outlet) => {
                const ver = VERIFICATION_LABEL[outlet.verificationStatus];
                return (
                  <tr key={outlet.id}>
                    <td>
                      <span className="stack" style={{ gap: 2 }}>
                        <b>{outlet.name}</b>
                        <span className="meta">{outlet.isOpen ? "Open" : "Closed"}</span>
                      </span>
                    </td>
                    <td>
                      <span className="stack" style={{ gap: 2 }}>
                        <span>{outlet.organizationName}</span>
                        <span className="meta">{outlet.entityLegalName}</span>
                      </span>
                    </td>
                    <td>
                      <span className="tag">{outlet.omcBrand}</span>
                    </td>
                    <td>
                      <span className="stack" style={{ gap: 2 }}>
                        <span>
                          {outlet.city}, {outlet.state}
                        </span>
                        <span className="meta">{outlet.pincode}</span>
                      </span>
                    </td>
                    <td>
                      <Chip tone={ver.tone}>{ver.label}</Chip>
                    </td>
                    <td>
                      <Chip tone={outlet.saarthiVisibilityEnabled ? "t" : "s"} dot={outlet.saarthiVisibilityEnabled}>
                        {outlet.saarthiVisibilityEnabled ? "Visible" : "Hidden"}
                      </Chip>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab !== "reviews" && totalPages > 1 ? (
        <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <span className="meta">
            Page {page} of {totalPages} · {currentTotal} total
          </span>
          <div className="wrap g8">
            <Button small disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Previous
            </Button>
            <Button
              small
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
