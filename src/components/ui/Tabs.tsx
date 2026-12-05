"use client";

/** Pill group on --chip (or on glass). Active pill uses --active. */
export function Tabs<T extends string>({ label, tabs, value, onChange, glass }: {
  label: string; tabs: { id: T; label: string }[]; value: T; onChange: (id: T) => void; glass?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={`pills${glass ? " glass" : ""}`}>
      {tabs.map((t) => (
        <button key={t.id} type="button" className="pill" aria-pressed={value === t.id} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
