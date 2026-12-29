"use client";

import { useRef, useState, type MouseEvent } from "react";
import { Arrow } from "../shared/Arrow";
import { FAMILY, type FamilySite } from "../shared/links";
import { OpensSoon } from "./OpensSoon";
import styles from "./family-cards.module.css";

/** The websites of the family. One that is not open yet says so instead of leading nowhere. */
export function FamilyCards({ here }: { here: FamilySite["id"] }) {
  const [soon, setSoon] = useState<FamilySite | null>(null);
  const openedFrom = useRef<HTMLElement | null>(null);

  const announce = (site: FamilySite) => (event: MouseEvent<HTMLElement>) => {
    event.preventDefault();
    openedFrom.current = event.currentTarget;
    setSoon(site);
  };
  const close = () => {
    setSoon(null);
    openedFrom.current?.focus();
  };

  return (
    <>
      <ul className={styles.cards}>
        {FAMILY.map((site) => {
          const current = site.id === here;
          return (
            <li key={site.id} data-product={site.id} aria-current={current || undefined}>
              <a href={current ? "#top" : `https://${site.host}/`} onClick={site.live ? undefined : announce(site)}>
                <small>VorldX</small>
                <b>{site.name}</b>
                <span>{site.tagline}</span>
                <em>
                  {current ? "You are here" : site.live ? site.host : "Coming soon"}
                  {current ? null : <Arrow />}
                </em>
              </a>
            </li>
          );
        })}
      </ul>
      {soon ? <OpensSoon site={soon} onClose={close} /> : null}
    </>
  );
}
