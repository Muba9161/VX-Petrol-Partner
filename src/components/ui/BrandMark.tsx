import Link from "next/link";
import { Icon } from "./Icon";

export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <span style={{ display: "grid", placeItems: "center", width: size, height: size, borderRadius: size > 40 ? 16 : 12, background: "var(--accent)", color: "var(--on-accent)", flex: "none" }}>
      <Icon name="pump" size={Math.round(size * 0.52)} />
    </span>
  );
}

export function Brand({ sub, href }: { sub: string; href: string }) {
  return (
    <Link href={href} style={{ display: "flex", alignItems: "center", gap: 12, padding: "4px 6px", textDecoration: "none", color: "var(--text)", minHeight: 44 }}>
      <BrandMark />
      <span className="stack" style={{ gap: 3 }}>
        <span style={{ font: "600 16px/1 var(--font-display)" }}>Petrol Partner</span>
        <span style={{ fontSize: 11, lineHeight: 1, color: "var(--subtle)", letterSpacing: ".12em", textTransform: "uppercase" }}>{sub}</span>
      </span>
    </Link>
  );
}
