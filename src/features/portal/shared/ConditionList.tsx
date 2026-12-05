import { Icon } from "@/components/ui/Icon";
import type { Condition } from "@/state/selectors";

export function ConditionList({ conditions }: { conditions: Condition[] }) {
  return (
    <ul className="duo" aria-label="Eligibility conditions">
      {conditions.map((c) => (
        <li key={c.label} className="flex items-start gap-2.5">
          <span className={`status-ic mt-px size-6 ${c.ok ? "bg-t-bg text-ok" : "bg-a-bg text-warn"}`}>
            <Icon name={c.ok ? "check" : "clock"} size={14} />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-ui font-medium">{c.label}<span className="sr-only">{c.ok ? " met" : " pending"}</span></span>
            <span className="meta">{c.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
