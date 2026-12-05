export function Progress({ pct, tone = "var(--ok)" }: { pct: number; tone?: string }) {
  return (
    <span className="progress" role="presentation">
      <span style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: tone }} />
    </span>
  );
}
