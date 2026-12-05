import { ICONS, type IconName } from "./icons";

type IconProps = { name: IconName; size?: number; className?: string; label?: string };

/** Stroke icon. Decorative unless `label` is given. */
export function Icon({ name, size = 18, className = "", label }: IconProps) {
  return (
    <svg
      className={`ic ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      {ICONS[name].split(" M").map((d, i) => (
        <path key={i} d={i === 0 ? d : `M${d}`} />
      ))}
    </svg>
  );
}
