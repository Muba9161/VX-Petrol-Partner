"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { FuelSplash } from "./fuel-splash/FuelSplash";

const SEEN_KEY = "pp-splash-seen-attendant";
const FLOOD_AFTER = "2.15s";
/** The flood has left the screen by now. */
const GONE_AFTER_MS = 2900;

const markSeen = () => {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    /* private browsing: it simply plays again */
  }
};

const wasSeen = () => {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
};

/** Opens the attendant app once in a session. A tap ends it, and reduced motion leaves it out. */
export function Splash() {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || wasSeen()) return;
    const start = setTimeout(() => setPlaying(true), 0);
    const end = setTimeout(() => {
      markSeen();
      setPlaying(false);
    }, GONE_AFTER_MS);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, []);

  if (!playing) return null;
  const skip = () => {
    markSeen();
    setPlaying(false);
  };
  return (
    <div style={{ "--splash-time": FLOOD_AFTER } as CSSProperties} onClick={skip}>
      <FuelSplash />
    </div>
  );
}
