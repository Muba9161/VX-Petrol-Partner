import { initials } from "@/lib/format";

/** Avatar palettes from the design system (p1 amber, p2 teal, p3 slate), rotated by position. */
const TONES = ["p1", "p2", "p3"] as const;
const TONE_CLASS: Record<(typeof TONES)[number], string> = {
  p1: "bg-p1 text-p1-t",
  p2: "bg-p2 text-p2-t",
  p3: "bg-p3 text-p3-t",
};

export function Avatar({ name, index = 0, stacked, large }: { name: string; index?: number; stacked?: boolean; large?: boolean }) {
  const tone = TONES[index % TONES.length]!;
  return (
    <span className={`avatar ${TONE_CLASS[tone]}${stacked ? " stacked" : ""}${large ? " size-[42px]" : ""}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
