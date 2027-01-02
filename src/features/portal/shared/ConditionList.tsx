import { Icon } from "@/components/ui/Icon";
import type { SaarthiConditionDto } from "@/lib/api/availability.api";

export function ConditionList({ conditions }: { conditions: SaarthiConditionDto[] }) {
  return (
    <ul className="duo" aria-label="Eligibility conditions" style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {conditions.map((c) => (
        <li key={c.label} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <span style={{ display: "grid", placeItems: "center", width: 24, height: 24, borderRadius: "50%", flex: "none", marginTop: 1, background: c.ok ? "var(--t-bg)" : "var(--a-bg)", color: c.ok ? "var(--ok)" : "var(--warn)" }}>
            <Icon name={c.ok ? "check" : "clock"} size={14} />
          </span>
          <span className="stack" style={{ gap: 2, minWidth: 0 }}>
            <span style={{ fontSize: 14, fontWeight: 500 }}>{c.label}<span className="sr-only">{c.ok ? " met" : " pending"}</span></span>
            <span className="meta">{c.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
