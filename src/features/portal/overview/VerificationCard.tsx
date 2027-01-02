"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { DocStatusChip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/States";
import { VerificationRing } from "@/components/ui/VerificationRing";
import type { ApiDocumentDto } from "@/lib/api/portal.api";
import { describeFile, mandatoryProgress, needsUpload } from "../documents/document-status";
import { UploadDialog } from "../shared/UploadDialog";
import { nextRenewals } from "./renewals";
import { Unavailable } from "./Unavailable";
import type { OverviewData } from "./useOverview";

export function VerificationCard({ data, onUploaded }: { data: OverviewData | null; onUploaded: () => void }) {
  return (
    <article className="glass lift tile span-3 rise" style={{ animationDelay: ".05s" }}>
      <div className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <span className="kicker">Verification</span>
        <Link href="/portal/documents" className="textbtn" style={{ display: "inline-flex", alignItems: "center" }}>
          Open checklist
        </Link>
      </div>
      {!data ? (
        <Skeleton rows={4} height={68} />
      ) : data.documents ? (
        <Progress documents={data.documents} onUploaded={onUploaded} />
      ) : (
        <Unavailable />
      )}
    </article>
  );
}

function Progress({ documents, onUploaded }: { documents: ApiDocumentDto[]; onUploaded: () => void }) {
  const [upload, setUpload] = useState<ApiDocumentDto | null>(null);
  const { verified, total } = mandatoryProgress(documents);
  const needing = documents.filter((d) => d.status !== "verified" && d.requirementLevel !== "optional");
  const [nextRenewal] = nextRenewals(documents);

  return (
    <>
      <div className="wrap" style={{ alignItems: "center", gap: 22 }}>
        <VerificationRing verified={verified} total={total} />
        <div className="stack g6" style={{ flex: "1 1 200px", minWidth: 0 }}>
          <h2 className="h2">
            {needing.length === 0
              ? "All documents verified"
              : `${needing.length} ${needing.length === 1 ? "document needs" : "documents need"} attention`}
          </h2>
          <p className="lead lead-sm">
            {needing.length === 0
              ? "Nothing needs you right now."
              : "A reviewer is checking some records. Others may need a clearer copy from you."}
          </p>
        </div>
      </div>
      {needing.length > 0 ? (
        <ul className="list">
          {needing.slice(0, 3).map((d) => (
            <li key={d.id} className="row">
              <span className="stack" style={{ flex: "1 1 200px", minWidth: 0, gap: 3 }}>
                <span style={{ fontWeight: 600, fontSize: 14.5 }}>{d.title}</span>
                <span className="meta">{describeFile(d)}</span>
              </span>
              <DocStatusChip status={d.status} />
              {needsUpload(d.status) ? (
                <Button small onClick={() => setUpload(d)}>
                  Upload
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : nextRenewal ? (
        <div className="banner banner-t">
          <Icon name="check" size={18} />
          Next renewal: {nextRenewal.name} in {nextRenewal.days} days.
        </div>
      ) : null}
      {upload ? <UploadDialog doc={upload} onClose={() => setUpload(null)} onUploaded={onUploaded} /> : null}
    </>
  );
}
