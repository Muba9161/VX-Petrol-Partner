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
      <div className="layer wrapper flex min-h-screen flex-col gap-10 pt-6 pb-16">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Brand sub="by VorldX" href="/" />
          <div className="flex flex-wrap gap-2"><ThemeToggle /><ButtonLink href="/" icon="back">Back to website</ButtonLink></div>
        </header>
        <main className="glass tile-lg m-auto w-full max-w-[720px] rounded-panel">
          <span className="kicker">{kicker}</span>
          <h1 className="title-info">{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}
