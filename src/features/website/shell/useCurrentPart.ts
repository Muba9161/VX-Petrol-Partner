"use client";

import { useEffect, useState } from "react";
import { PAGE_LINKS } from "../shared/links";

/** The link of the part of the page being read, or null between parts. */
export function useCurrentPart(): string | null {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const href = `#${target.id}`;
          setCurrent((previous) => (isIntersecting ? href : previous === href ? null : previous));
        }
      },
      { rootMargin: "-40% 0px -55%" },
    );
    for (const { href } of PAGE_LINKS) {
      const part = document.getElementById(href.slice(1));
      if (part) observer.observe(part);
    }
    return () => observer.disconnect();
  }, []);

  return current;
}
