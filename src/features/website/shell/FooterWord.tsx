"use client";

import type { PointerEvent } from "react";
import styles from "./footer.module.css";

/** The name along the bottom edge, lit in yellow around the pointer. */
export function FooterWord({ word }: { word: string }) {
  const onPointerMove = ({ currentTarget, clientX, clientY }: PointerEvent<HTMLDivElement>) => {
    const { left, top } = currentTarget.getBoundingClientRect();
    currentTarget.style.setProperty("--x", `${clientX - left}px`);
    currentTarget.style.setProperty("--y", `${clientY - top}px`);
  };
  return (
    <div className={styles.word} aria-hidden="true" onPointerMove={onPointerMove}>
      {word}
      <span>{word}</span>
    </div>
  );
}
