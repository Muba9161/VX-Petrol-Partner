"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { DocStatusChip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";
import { Tabs } from "@/components/ui/Tabs";
import { VerificationRing } from "@/components/ui/VerificationRing";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { DOC_STAGES, type DocStatus, type OutletDocument } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { UploadDialog } from "../shared/UploadDialog";

type Filter = "all" | "attention" | "verified";
const needsUpload = (s: DocStatus) => s === "missing" || s === "resubmit" || s === "rejected" || s === "expired";

export default function DocumentsPage() {
  const { outlet, counts } = useActiveOutlet();
  const [filter, setFilter] = useState<Filter>("all");
  const [upload, setUpload] = useState<OutletDocument | null>(null);
  const list = counts.docs.filter((d) => (filter === "all" ? true : filter === "verified" ? d.status === "verified" : d.status !== "verified"));
  const attention = counts.docs.filter((d) => d.status !== "verified").length;

  return (
    <PortalPage kicker="Documents" title="Verification checklist" summary={`${outlet.name}. Every document goes from upload to approval, with a reviewer on records that need one.`}>
      <div className="bento">
        <article className="glass tile span-2">
          <span className="kicker">Progress</span>
          <div style={{ display: "grid", placeItems: "center", padding: "6px 0" }}><VerificationRing verified={counts.verified} total={counts.total} /></div>
          <p className="lead lead-sm" style={{ textAlign: "center" }}>{attention === 0 ? "All documents verified." : `${attention} ${attention === 1 ? "document" : "documents"} still to finish.`}</p>
        </article>
        <article className="glass tile span-4">
          <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <h2 className="h2">Documents</h2>
            <Tabs label="Filter documents" value={filter} onChange={setFilter} tabs={[{ id: "all", label: `All ${counts.total}` }, { id: "attention", label: `Needs attention ${attention}` }, { id: "verified", label: `Verified ${counts.verified}` }]} />
          </div>
          {list.length === 0 ? (
            <EmptyState icon="doc" kicker="Nothing in this view" text={filter === "attention" ? "No documents need attention. Well done." : "No documents match this filter."} action={<Button onClick={() => setFilter("all")}>Show all documents</Button>} />
          ) : (
            <ul className="list">
              {list.map((d) => (
                <li key={d.id} className="row row-hover" style={{ alignItems: "flex-start" }}>
                  <span className="ibox"><Icon name="doc" size={19} /></span>
                  <span className="stack" style={{ flex: "1 1 220px", minWidth: 0, gap: 4 }}>
                    <span style={{ fontWeight: 600, fontSize: 14.5 }}>{d.name}</span>
                    <span className="meta">{d.meta}{d.note ? ` — ${d.note}` : ""}</span>
                    {d.status === "processing" ? (
                      <ol aria-label={`${d.name} verification stages`} className="wrap g6" style={{ listStyle: "none", margin: "6px 0 0", padding: 0 }}>
                        {DOC_STAGES.map((s, i) => <li key={s} className="stage" style={{ padding: "5px 10px", fontSize: 12 }} data-state={i < d.stage ? "done" : i === d.stage ? "current" : "next"}>{s}</li>)}
                      </ol>
                    ) : null}
                    {d.expiresInDays !== null && d.status === "verified" ? <span className="meta">Expires in {d.expiresInDays} days</span> : null}
                  </span>
                  <DocStatusChip status={d.status} />
                  {needsUpload(d.status) ? <Button small icon="upload" onClick={() => setUpload(d)}>{d.status === "missing" ? "Upload" : "Upload again"}</Button> : null}
                </li>
              ))}
            </ul>
          )}
          <p className="meta" style={{ margin: 0 }}>OMC, PESO and Legal Metrology records are never approved on OCR alone.</p>
        </article>
      </div>
      {upload ? <UploadDialog doc={upload} onClose={() => setUpload(null)} /> : null}
    </PortalPage>
  );
}
