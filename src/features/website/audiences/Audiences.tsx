"use client";

import Image from "next/image";
import { useRef, useState, type KeyboardEvent } from "react";
import blocks from "../shared/blocks.module.css";
import { AUDIENCES } from "./audiences.data";
import styles from "./audiences.module.css";

const STEP: Partial<Record<string, number>> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

export function Audiences() {
  const [selected, setSelected] = useState(0);
  /** The other pictures are fetched once somebody reaches for the tabs, so none appears late. */
  const [fetchAll, setFetchAll] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEP[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (selected + step + AUDIENCES.length) % AUDIENCES.length;
    setSelected(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className={`${blocks.section} ${styles.section}`} id="who">
      <div className={`${blocks.wrap} ${styles.layout}`}>
        <div>
          <h2 className={`${blocks.heading} ${blocks.reveal}`}>Who uses Eendhan</h2>
          <div
            className={styles.tabs}
            role="tablist"
            aria-label="Who uses Eendhan"
            onKeyDown={onKeyDown}
            onPointerOver={() => setFetchAll(true)}
            onFocus={() => setFetchAll(true)}
          >
            {AUDIENCES.map(({ id, name }, index) => (
              <button
                key={id}
                ref={(element) => {
                  tabs.current[index] = element;
                }}
                type="button"
                role="tab"
                id={`${id}-tab`}
                aria-controls={`${id}-panel`}
                aria-selected={index === selected}
                tabIndex={index === selected ? 0 : -1}
                onClick={() => setSelected(index)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.panels}>
          {AUDIENCES.map(({ id, name, text, points, image, imageAlt }, index) => (
            <div key={id} role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab`} hidden={index !== selected}>
              <Image src={image} alt={imageAlt} width={1200} height={800} sizes="(max-width: 960px) 94vw, 660px" loading={fetchAll ? "eager" : "lazy"} />
              <div>
                <h3>{name}</h3>
                <p>{text}</p>
                <ul>
                  {points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
