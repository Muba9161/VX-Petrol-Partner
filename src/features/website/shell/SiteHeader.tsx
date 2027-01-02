"use client";

import { useEffect, useState } from "react";
import { AuthLink } from "../auth/AuthLink";
import { PAGE_LINKS } from "../shared/links";
import { Lockup } from "./Lockup";
import styles from "./header.module.css";
import { useCurrentPart } from "./useCurrentPart";

function AccountLinks() {
  return (
    <>
      <AuthLink mode="signin" className={styles.outline}>
        Log in
      </AuthLink>
      <AuthLink mode="signup" className={styles.solid}>
        Sign up
      </AuthLink>
    </>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const current = useCurrentPart();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={styles.header} data-open={open}>
      <Lockup />
      <nav id="site-menu" aria-label="Main" onClick={() => setOpen(false)}>
        {PAGE_LINKS.map(({ href, label }) => (
          <a key={href} href={href} aria-current={current === href ? "location" : undefined}>
            {label}
          </a>
        ))}
        <div className={styles.menuActions}>
          <AccountLinks />
        </div>
      </nav>
      <div className={styles.actions}>
        <AccountLinks />
      </div>
      <button
        type="button"
        className={styles.menuButton}
        aria-expanded={open}
        aria-controls="site-menu"
        aria-label="Menu"
        onClick={() => setOpen((value) => !value)}
      >
        <i />
        <i />
      </button>
    </header>
  );
}
