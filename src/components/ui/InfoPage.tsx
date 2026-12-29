import type { ReactNode } from "react";
import { Orbs } from "./Orbs";
import { Brand } from "./BrandMark";
import { ButtonLink } from "./Button";
import { ThemeToggle } from "./ThemeToggle";

/** Simple centred glass page: legal pages, 404 and error screens. */
export function InfoPage({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  return (
    <div className="pp">
      <Orbs />
      <div className="layer container" style={{ padding: "24px clamp(16px, 4vw, 40px) 64px", minHeight: "100vh", display: "flex", flexDirection: "column", gap: 40 }}>
        <header className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Brand sub="A VorldX Saarthi product" href="/" />
          <div className="wrap g8"><ThemeToggle /><ButtonLink href="/" icon="back">Back to website</ButtonLink></div>
        </header>
        <main className="glass tile-lg" style={{ maxWidth: 720, width: "100%", margin: "auto", borderRadius: "var(--r-tile)" }}>
          <span className="kicker">{kicker}</span>
          <h1 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 44px)", letterSpacing: "-.03em", lineHeight: 1.08, fontWeight: 600 }}>{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}
