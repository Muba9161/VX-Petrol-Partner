"use client";

import { IconButton } from "./Button";

export function Stepper({ value, onChange, min = 1, max = 99, labelMinus, labelPlus }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; labelMinus: string; labelPlus: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <IconButton icon="minus" label={labelMinus} onClick={() => onChange(Math.max(min, value - 1))} />
      <output aria-live="polite" className="figure min-w-7 text-center text-fig">{value}</output>
      <IconButton icon="plus" label={labelPlus} onClick={() => onChange(Math.min(max, value + 1))} />
    </div>
  );
}
