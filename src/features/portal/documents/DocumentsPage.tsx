"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { DocStatusChip } from "@/components/ui/Chip";
import { EmptyState, ErrorState, PermissionState, Skeleton } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";
import { Tabs } from "@/components/ui/Tabs";
import { VerificationRing } from "@/components/ui/VerificationRing";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { ApiClientError } from "@/lib/api/client";
import { listOutletDocumentsApi, type ApiDocumentDto } from "@/lib/api/portal.api";
import type { DocStatus } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { UploadDialog } from "../shared/UploadDialog";
import { DocumentHistoryModal } from "./DocumentHistoryModal";

type Filter = "all" | "attention" | "verified";

const needsUpload = (s: DocStatus) =>
  s === "missing" || s === "resubmit" || s === "rejected" || s === "expired";

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const diff = new Date(iso).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export default function DocumentsPage() {
  const { hasOutlet, outlet } = useActiveOutlet();
  const [docs, setDocs] = useState<ApiDocumentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [uploadDoc, setUploadDoc] = useState<ApiDocumentDto | null>(null);
  const [historyDoc, setHistoryDoc] = useState<ApiDocumentDto | null>(null);

  const loadDocuments = useCallback(async (targetOutletId: string) => {
    const rows = await listOutletDocumentsApi(targetOutletId);
    setDocs(rows);
  }, []);

  useEffect(() => {
    if (!hasOutlet || !outlet.id) return;
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      setForbidden(false);
      loadDocuments(outlet.id)
        .catch((err) => {
          if (!active) return;
          if (err instanceof ApiClientError && err.status === 403) {
            setForbidden(true);
          } else {
            setError(err instanceof ApiClientError ? err.message : "Could not load documents.");
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [hasOutlet, outlet.id, loadDocuments]);

  const refresh = () => {
    if (!outlet.id) return;
    setLoading(true);
    setError(null);
    setForbidden(false);
    loadDocuments(outlet.id)
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 403) {
          setForbidden(true);
        } else {
          setError(err instanceof ApiClientError ? err.message : "Could not load documents.");
        }
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const mandatoryDocs = docs.filter((d) => d.requirementLevel === "mandatory");
  const verifiedMandatory = mandatoryDocs.filter((d) => d.status === "verified").length;
  const verifiedTotal = docs.filter((d) => d.status === "verified").length;
  const attention = docs.filter((d) => d.status !== "verified" && d.requirementLevel !== "optional").length;
  const list = docs.filter((d) =>
    filter === "all"
      ? true
      : filter === "verified"
        ? d.status === "verified"
        : d.status !== "verified",
  );

  return (
    <PortalPage
      kicker="Documents"
      title="Verification checklist"
      summary={`${outlet.name}. Every document goes from upload to approval, with a reviewer on regulatory and OMC records.`}
      onRetry={refresh}
    >
      {forbidden ? (
        <section className="glass tile">
          <PermissionState who="your outlet owner" />
        </section>
      ) : loading ? (
        <Skeleton rows={5} height={68} />
      ) : error ? (
        <ErrorState text={error} onRetry={refresh} />
      ) : (
        <div className="bento">
          <article className="glass tile span-2">
            <span className="kicker">Mandatory progress</span>
            <div style={{ display: "grid", placeItems: "center", padding: "6px 0" }}>
              <VerificationRing verified={verifiedMandatory} total={mandatoryDocs.length} />
            </div>
            <p className="lead lead-sm" style={{ textAlign: "center" }}>
              {mandatoryDocs.length > 0 && verifiedMandatory === mandatoryDocs.length
                ? "All mandatory documents verified."
                : `${mandatoryDocs.length - verifiedMandatory} mandatory ${
                    mandatoryDocs.length - verifiedMandatory === 1 ? "document" : "documents"
                  } still to finish.`}
            </p>
          </article>

          <article className="glass tile span-4">
            <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <h2 className="h2">Documents</h2>
              <Tabs
                label="Filter documents"
                value={filter}
                onChange={setFilter}
                tabs={[
                  { id: "all", label: `All ${docs.length}` },
                  { id: "attention", label: `Needs attention ${attention}` },
                  { id: "verified", label: `Verified ${verifiedTotal}` },
                ]}
              />
            </div>

            {list.length === 0 ? (
              <EmptyState
                icon="doc"
                kicker="Nothing in this view"
                text={
                  filter === "attention"
                    ? "No required documents need attention."
                    : "No documents match this filter."
                }
                action={<Button onClick={() => setFilter("all")}>Show all documents</Button>}
              />
            ) : (
              <ul className="list">
                {list.map((d) => {
                  const expiresIn = daysUntil(d.expiresAt);
                  const hasMismatch = (d.activeVersion?.mismatchFlags?.length ?? 0) > 0;
                  return (
                    <li key={d.id} className="row row-hover" style={{ alignItems: "flex-start" }}>
                      <span className="ibox">
                        <Icon name="doc" size={19} />
                      </span>
                      <span className="stack" style={{ flex: "1 1 220px", minWidth: 0, gap: 4 }}>
                        <span className="wrap g8" style={{ alignItems: "center" }}>
                          <span style={{ fontWeight: 600, fontSize: 14.5 }}>{d.title}</span>
                          <span className="tag" style={{ fontSize: 11.5, padding: "3px 9px" }}>
                            {d.requirementLevel}
                          </span>
                        </span>
                        <span className="meta">
                          {d.activeVersion
                            ? `v${d.activeVersion.versionNumber} · ${d.activeVersion.originalFilename}`
                            : "Not uploaded yet"}
                          {d.rejectionReason ? ` — ${d.rejectionReason}` : ""}
                        </span>
                        {hasMismatch ? (
                          <span className="meta" style={{ color: "var(--a-text)" }}>
                            Cross-document mismatch flagged for reviewer
                          </span>
                        ) : null}
                        {expiresIn !== null ? (
                          <span className="meta">
                            {expiresIn <= 0 ? "Expired" : `Expires in ${expiresIn} days`}
                          </span>
                        ) : null}
                      </span>

                      <div className="wrap g8" style={{ alignItems: "center" }}>
                        <DocStatusChip status={d.status} />
                        {d.versionCount > 0 ? (
                          <Button small onClick={() => setHistoryDoc(d)}>
                            History ({d.versionCount})
                          </Button>
                        ) : null}
                        <Button
                          small
                          variant={needsUpload(d.status) ? "primary" : undefined}
                          icon="upload"
                          onClick={() => setUploadDoc(d)}
                        >
                          {d.status === "missing"
                            ? "Upload"
                            : d.status === "verified"
                              ? "Renew"
                              : "Upload again"}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="meta" style={{ margin: 0 }}>
              OMC, PESO, Legal Metrology, Fire NOC and PCB records are never approved on OCR alone.
            </p>
          </article>
        </div>
      )}

      {uploadDoc ? (
        <UploadDialog
          doc={uploadDoc}
          onClose={() => setUploadDoc(null)}
          onUploaded={refresh}
        />
      ) : null}
      {historyDoc ? (
        <DocumentHistoryModal
          outletId={outlet.id}
          docId={historyDoc.id}
          title={historyDoc.title}
          onClose={() => setHistoryDoc(null)}
        />
      ) : null}
    </PortalPage>
  );
}
