import { avatarTone, initials } from "@/lib/format";

export function Avatar({ name, index = 0, stacked, size }: { name: string; index?: number; stacked?: boolean; size?: number }) {
  const t = avatarTone(index);
  return (
    <span
      className={`avatar${stacked ? " stacked" : ""}`}
      style={{ background: `var(--${t}-bg)`, color: `var(--${t}-t)`, ...(size ? { width: size, height: size } : null) }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
