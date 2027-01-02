"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip, DocStatusChip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { listAdminReviewsApi, type AdminReviewRow } from "@/lib/api/admin.api";
import { ApiClientError } from "@/lib/api/client";
import { ReviewDetailModal } from "./ReviewDetailModal";

const STATUS_OPTIONS = [
  { value: "manual_review", label: "Manual review" },
  { value: "processing", label: "Processing" },
  { value: "rejected", label: "Rejected" },
  { value: "verified", label: "Verified" },
  { value: "all", label: "All uploaded" },
] as const;

export function ReviewQueue() {
  const [statusFilter, setStatusFilter] = useState<string>("manual_review");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{ items: AdminReviewRow[]; total: number; limit: number }>({
    items: [],
    total: 0,
    limit: 20,
  });
  const [selected, setSelected] = useState<AdminReviewRow | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchQueue = useCallback(async () => {
    const res = await listAdminReviewsApi({
      q: query,
      status: statusFilter,
      page,
      limit: 20,
    });
    setData({ items: res.items, total: res.total, limit: res.limit });
  }, [query, statusFilter, page]);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      fetchQueue()
        .catch((err) => {
          if (active) {
            setError(err instanceof ApiClientError ? err.message : "Could not load review queue.");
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
  }, [fetchQueue]);

  const refresh = () => {
    setLoading(true);
    setError(null);
    fetchQueue()
      .catch((err) => {
        setError(err instanceof ApiClientError ? err.message : "Could not load review queue.");
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const totalPages = Math.max(1, Math.ceil(data.total / data.limit));

  return (
    <div className="stack g14">
      <div className="toolbar">
        <div className="search grow" style={{ maxWidth: 420 }}>
          <Icon name="search" size={18} />
          <input
            className="input"
            type="search"
            placeholder="Search document, outlet, city or organization"
            aria-label="Search review queue"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <select
          className="input select"
          style={{ width: "auto" }}
          aria-label="Filter review status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <Skeleton rows={4} height={54} />
      ) : error ? (
        <ErrorState text={error} onRetry={refresh} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon="shield"
          kicker="Queue clear"
          text={
            query
              ? `No documents match “${query}”.`
              : "No documents currently need compliance review in this filter."
          }
        />
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Document</th>
                <th>Outlet & organization</th>
                <th>Entity PAN</th>
                <th>Flags</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => {
                const flags = item.activeVersion?.mismatchFlags.length ?? 0;
                return (
                  <tr key={item.documentId}>
                    <td>
                      <span className="stack" style={{ gap: 2 }}>
                        <b>{item.title}</b>
                        <span className="meta">
                          {item.docCode}
                          {item.activeVersion ? ` · v${item.activeVersion.versionNumber}` : ""}
                        </span>
                      </span>
                    </td>
                    <td>
                      <span className="stack" style={{ gap: 2 }}>
                        <span>{item.outletName}</span>
                        <span className="meta">
                          {item.organizationName} · {item.outletCity}
                        </span>
                      </span>
                    </td>
                    <td>
                      <span className="stack" style={{ gap: 2 }}>
                        <span>{item.entityLegalName}</span>
                        <span className="meta">{item.entityPanMasked}</span>
                      </span>
                    </td>
                    <td>
                      {flags > 0 ? (
                        <Chip tone="r">{flags} mismatch{flags === 1 ? "" : "es"}</Chip>
                      ) : (
                        <Chip tone="t">Clean</Chip>
                      )}
                    </td>
                    <td>
                      <DocStatusChip status={item.status} />
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <Button small variant="primary" onClick={() => setSelected(item)}>
                        Review
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 ? (
        <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <span className="meta">
            Page {page} of {totalPages} · {data.total} total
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

      {selected ? (
        <ReviewDetailModal
          item={selected}
          onClose={() => setSelected(null)}
          onDecided={refresh}
        />
      ) : null}
    </div>
  );
}
