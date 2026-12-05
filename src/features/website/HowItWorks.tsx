"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

const STEPS = [
  { n: "01", title: "Register and add outlets", text: "Create your owner account, add your business entity and each outlet with its address and location." },
  { n: "02", title: "Upload and get verified", text: "Follow a checklist made for your business and track every document from upload to approval." },
  { n: "03", title: "Run it and go live", text: "Invite staff, keep availability current and switch on your Saarthi listing once you are eligible." },
];
const STEP_MS = 1400;

/** Three steps that play through on their own; picking a step stops the cycle there. */
export function HowItWorks() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    if (reduced || pinned) return;
    const id = setInterval(() => setActive((a) => (a + 1) % STEPS.length), STEP_MS);
    return () => clearInterval(id);
  }, [reduced, pinned]);

  return (
    <section id="how" className="scroll-mt-[110px] pt-20 pb-10">
      <div className="mb-9 flex flex-col gap-2.5">
        <span className="kicker">How it works</span>
        <h2 className="title-section">From registration to live, in three steps.</h2>
      </div>
      <div className="relative">
        <div className="track absolute top-7 right-6 left-6 h-0.5 bg-track" aria-hidden="true">
          <div className="h-full bg-accent [transition:width_.8s_var(--ease)]" style={{ width: `${(active / (STEPS.length - 1)) * 100}%` }} />
        </div>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.n}>
              <button
                type="button"
                className="stepbtn"
                aria-current={i === active ? "step" : undefined}
                data-done={i <= active}
                onClick={() => { setPinned(true); setActive(i); }}
              >
                <span className="num">{s.n}</span>
                <span className="step-title">{s.title}</span>
                <span className="lead text-body-lg">{s.text}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
