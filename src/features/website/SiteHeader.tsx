"use client";

import Link from "next/link";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const NAV = [["#product", "Product"], ["#how", "How it works"], ["#saarthi", "Saarthi"], ["#pricing", "Pricing"]] as const;

export function SiteHeader({ onSignin, onSignup }: { onSignin: () => void; onSignup: () => void }) {
  return (
    <header className="glass" style={{ position: "sticky", top: 16, zIndex: 20, borderRadius: 24, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px 16px", padding: "10px 14px 10px 18px", marginTop: 16 }}>
      <Link href="#top" style={{ display: "flex", alignItems: "center", gap: 12, textDecoration: "none", color: "var(--text)", minHeight: 44 }}>
        <BrandMark />
        <span className="stack" style={{ gap: 3 }}>
          <span style={{ font: "600 17px/1 var(--font-display)" }}>Petrol Partner</span>
          <span style={{ fontSize: 11, lineHeight: 1, color: "var(--subtle)", letterSpacing: ".12em", textTransform: "uppercase" }}>by VorldX</span>
        </span>
      </Link>
      <nav aria-label="Primary" className="wrap" style={{ gap: 2 }}>
        {NAV.map(([href, label]) => <a key={href} className="navlink" href={href}>{label}</a>)}
      </nav>
      <div className="wrap" style={{ alignItems: "center", gap: 8 }}>
        <ThemeToggle />
        <Button onClick={onSignin}>Sign in</Button>
        <Button variant="primary" onClick={onSignup}>Join the founding 100</Button>
      </div>
    </header>
  );
}
