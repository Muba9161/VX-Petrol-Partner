"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip, DocStatusChip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, Skeleton } from "@/components/ui/States";
import { ApiClientError } from "@/lib/api/client";
import {
  getDocumentDownloadUrlApi,
  getOutletDocumentDetailApi,
  type ApiDocumentDetailDto,
} from "@/lib/api/portal.api";
import { useApp } from "@/state/AppStore";

export function DocumentHistoryModal({
  outletId,
  docId,
  title,
  onClose,
}: {
  outletId: string;
  docId: string;
  title: string;
  onClose: () => void;
}) {
  const { toast } = useApp();
  const [detail, setDetail] = useState<ApiDocumentDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openingVersionId, setOpeningVersionId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getOutletDocumentDetailApi(outletId, docId)
      .then((res) => {
        if (active) {
          setDetail(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Could not load document history.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [outletId, docId]);

  const openSignedFile = async (versionId: string) => {
    setOpeningVersionId(versionId);
    try {
      const { downloadUrl } = await getDocumentDownloadUrlApi(docId, versionId);
      window.open(downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast(
        "Download failed",
        err instanceof ApiClientError ? err.message : "Could not open signed file.",
        "bad",
      );
    } finally {
      setOpeningVersionId(null);
    }
  };

  return (
    <Modal title={title} onClose={onClose} max={620}>
      {loading ? (
        <Skeleton rows={3} height={56} />
      ) : error || !detail ? (
        <ErrorState text={error ?? "Document details unavailable."} />
      ) : (
        <div className="stack g16">
          <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div className="wrap g8">
              <span className="tag">{detail.document.requirementLevel}</span>
              {detail.document.needsReviewer ? <Chip tone="a">Reviewer sign-off required</Chip> : null}
            </div>
            <DocStatusChip status={detail.document.status} />
          </div>

          {detail.document.rejectionReason ? (
            <div className="banner banner-r" role="alert">
              <Icon name="alert" size={18} />
              <span>{detail.document.rejectionReason}</span>
            </div>
          ) : null}

          <div className="stack g8">
            <span className="kicker">Uploaded versions (immutable)</span>
            {detail.versions.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>No file uploaded yet.</p>
            ) : (
              <ul className="list">
                {detail.versions.map((v) => (
                  <li key={v.id} className="cell">
                    <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                      <span className="stack" style={{ gap: 2 }}>
                        <b style={{ fontSize: 14 }}>
                          v{v.versionNumber} · {v.originalFilename}
                        </b>
                        <span className="meta">
                          {(v.byteSize / 1024).toFixed(0)} KB · SHA-256 {v.sha256Checksum.slice(0, 12)}… ·{" "}
                          {new Date(v.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </span>
                      </span>
                      <Button
                        small
                        icon="download"
                        busy={openingVersionId === v.id}
                        onClick={() => openSignedFile(v.id)}
                      >
                        View file
                      </Button>
                    </div>
                    {v.mismatchFlags.length > 0 ? (
                      <div className="stack g6">
                        {v.mismatchFlags.map((flag, idx) => (
                          <div
                            key={`${v.id}-flag-${idx}`}
                            className={flag.severity === "critical" ? "banner banner-r" : "banner banner-a"}
                            style={{ padding: "8px 12px", fontSize: 13 }}
                          >
                            <Icon name="alert" size={16} />
                            <span>
                              <b>{flag.field}:</b> {flag.message} ({flag.expectedMasked} vs {flag.extractedMasked})
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {detail.reviews.length > 0 ? (
            <div className="stack g8">
              <span className="kicker">Reviewer log</span>
              <ul className="list">
                {detail.reviews.map((r) => (
                  <li key={r.id} className="row" style={{ justifyContent: "space-between" }}>
                    <span className="stack" style={{ gap: 2 }}>
                      <b style={{ fontSize: 13.5 }}>
                        {r.decision.replace(/_/g, " ")} · by {r.reviewerName}
                      </b>
                      {r.notes ? <span className="meta">{r.notes}</span> : null}
                    </span>
                    <span className="meta">
                      {new Date(r.createdAt).toLocaleDateString("en-IN")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
