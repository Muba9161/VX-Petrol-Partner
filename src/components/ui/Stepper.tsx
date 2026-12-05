"use client";

import { IconButton } from "./Button";

export function Stepper({ value, onChange, min = 1, max = 99, labelMinus, labelPlus }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; labelMinus: string; labelPlus: string;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <IconButton icon="minus" label={labelMinus} onClick={() => onChange(Math.max(min, value - 1))} />
      <output aria-live="polite" style={{ minWidth: 28, textAlign: "center", font: "600 22px/1 var(--font-display)", color: "var(--strong)" }}>{value}</output>
      <IconButton icon="plus" label={labelPlus} onClick={() => onChange(Math.min(max, value + 1))} />
    </div>
  );
}
