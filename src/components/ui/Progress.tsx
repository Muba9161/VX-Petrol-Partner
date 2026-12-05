export type ProgressTone = "ok" | "warn" | "accent" | "gradient";

const FILL: Record<ProgressTone, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  accent: "bg-accent",
  gradient: "bg-linear-to-r/srgb from-ok to-accent",
};

export function Progress({ pct, tone = "ok", className = "" }: { pct: number; tone?: ProgressTone; className?: string }) {
  return (
    <span className={`progress ${className}`} role="presentation">
      <span className={FILL[tone]} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </span>
  );
}
