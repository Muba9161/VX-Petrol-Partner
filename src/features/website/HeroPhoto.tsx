"use client";

import Image from "next/image";
import { useEffect, useRef, type MouseEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { useReducedMotion } from "@/hooks/useReducedMotion";

function FloatChip({ icon, tone, title, meta, delay, pulse }: {
  icon?: "doc" | "pump"; tone: "t" | "a"; title: string; meta: string; delay: string; pulse?: boolean;
}) {
  return (
    <div className={`glass2 bob flex items-center gap-3 rounded-float px-4 py-3 ${delay}`}>
      <span className={`ibox ${tone === "t" ? "bg-t-bg text-t-text" : "bg-a-bg text-a-text"}`}>
        {pulse ? <span className="dot pulse bg-ok" /> : <Icon name={icon ?? "doc"} size={20} />}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-body font-semibold">{title}</span>
        <span className="meta">{meta}</span>
      </span>
    </div>
  );
}

/** Hero photo with floating status chips and a gentle pointer tilt (off for reduced motion). */
export function HeroPhoto() {
  const reduced = useReducedMotion();
  const tilt = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reduced || raf.current) return;
    const { clientX, clientY } = e;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const el = tilt.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const px = (clientX - r.left) / r.width - 0.5;
      const py = (clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(1000px) rotateX(${(-py * 12).toFixed(2)}deg) rotateY(${(px * 16).toFixed(2)}deg)`;
    });
  };
  const onLeave = () => {
    cancelAnimationFrame(raf.current);
    raf.current = 0;
    if (tilt.current) tilt.current.style.transform = "";
  };

  return (
    <div className="relative flex-[1_1_480px]" onMouseMove={onMove} onMouseLeave={onLeave}>
      {/* The entrance animation and the tilt sit on separate elements: a finished `rise` animation would override the tilt transform. */}
      <div className="rise [animation-delay:.2s]">
        <div ref={tilt} className="relative [transition:transform_.4s_var(--ease)]">
          <div className="glass rounded-panel p-2.5">
            <div className="relative aspect-[4/4.4] overflow-hidden rounded-card">
              <Image src="/assets/hero-nozzles.jpg" alt="Colour-coded fuel nozzles resting on a dispenser" fill priority sizes="(max-width: 980px) 100vw, 520px" className="photo" />
              <div className="fade-bottom" />
            </div>
          </div>
          <div className="absolute top-9 -left-3.5"><FloatChip icon="pump" tone="t" title="Diesel · Available" meta="Updated 3 min ago" delay="[animation-delay:0s]" /></div>
          <div className="absolute top-[42%] -right-2.5"><FloatChip icon="doc" tone="a" title="GST certificate" meta="Verified · reviewer approved" delay="[animation-delay:-2.3s]" /></div>
          <div className="absolute bottom-7.5 left-5.5"><FloatChip tone="t" pulse title="Synced to Saarthi" meta="Public outlet fields only" delay="[animation-delay:-4.6s]" /></div>
        </div>
      </div>
    </div>
  );
}
