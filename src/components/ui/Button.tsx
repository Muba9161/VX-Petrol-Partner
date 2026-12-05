import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon } from "./Icon";
import type { IconName } from "./icons";

type Variant = "primary" | "ghost" | "danger";
const cls = (v: Variant, small?: boolean, extra = "") =>
  `btn btn-${v}${small ? " btn-sm" : ""} ${extra}`.trim();

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant; small?: boolean; icon?: IconName; busy?: boolean; children?: ReactNode;
}

export function Button({ variant = "ghost", small, icon, busy, children, className = "", type = "button", disabled, ...rest }: BtnProps) {
  return (
    <button type={type} className={cls(variant, small, className)} disabled={disabled || busy} {...rest}>
      {busy ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} size={small ? 16 : 18} /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({ href, variant = "ghost", small, icon, children, className = "" }: {
  href: string; variant?: Variant; small?: boolean; icon?: IconName; children: ReactNode; className?: string;
}) {
  return (
    <Link href={href} className={cls(variant, small, className)}>
      {icon ? <Icon name={icon} size={small ? 16 : 18} /> : null}
      {children}
    </Link>
  );
}

export function IconButton({ icon, label, onClick, disabled, className = "", children }: {
  icon: IconName; label: string; onClick?: () => void; disabled?: boolean; className?: string; children?: ReactNode;
}) {
  return (
    <button type="button" className={`iconbtn ${className}`.trim()} aria-label={label} onClick={onClick} disabled={disabled}>
      <Icon name={icon} size={18} />
      {children}
    </button>
  );
}
