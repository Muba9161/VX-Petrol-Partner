"use client";

import { useEffect, useState } from "react";
import { DocStatusChip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { Progress } from "@/components/ui/Progress";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DOC_STAGES } from "@/types/domain";

const DEMO_DOCS = [
  { name: "PAN card", meta: "Registry matched · reviewer approved", status: "verified" },
  { name: "GST certificate", meta: "GSTIN and legal name match PAN", status: "verified" },
  { name: "PESO licence", meta: "No registry check available", status: "manual" },
  { name: "Trade licence", meta: "Reading the file", status: "processing" },
] as const;
const STAGE_MS = 1400;

/** Website demo of the verification stages. Cycles until a stage is picked; static for reduced motion. */
export function VerificationTile() {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState(2);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    if (reduced || pinned) return;
    const id = setInterval(() => setStage((s) => (s + 1) % DOC_STAGES.length), STAGE_MS);
    return () => clearInterval(id);
  }, [reduced, pinned]);

  return (
    <article className="glass lift tile-lg span-4 span-rows-2">
      <div className="flex flex-col gap-2.5">
        <span className="kicker">Onboarding &amp; verification</span>
        <h3 className="h3">A checklist that knows your paperwork.</h3>
        <p className="lead max-w-[560px] text-body-lg">
          Built for your entity type, OMC and licences. Smart OCR reads each file, registries confirm the details and a reviewer signs off. OMC, PESO and Legal Metrology records are never approved on OCR alone.
        </p>
      </div>
      <div className="glass2 flex flex-col gap-4 rounded-inner p-4.5">
        <ol aria-label="Verification stages" className="flex flex-wrap gap-2">
          {DOC_STAGES.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                className="stage"
                data-state={i < stage ? "done" : i === stage ? "current" : "next"}
                aria-current={i === stage ? "step" : undefined}
                onClick={() => { setPinned(true); setStage(i); }}
              >
                {label}
              </button>
            </li>
          ))}
        </ol>
        <Progress pct={(stage / (DOC_STAGES.length - 1)) * 100} tone="gradient" className="h-1.5" />
        <ul className="list">
          {DEMO_DOCS.map((d) => (
            <li key={d.name} className="row">
              <span className="ibox"><Icon name="doc" size={19} /></span>
              <span className="flex min-w-0 flex-[1_1_180px] flex-col gap-[3px]">
                <span className="text-row font-semibold">{d.name}</span>
                <span className="meta">{d.meta}</span>
              </span>
              <DocStatusChip status={d.status} />
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
