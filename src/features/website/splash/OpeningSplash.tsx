"use client";

import { useEffect, useRef, useState } from "react";
import { FuelSplash } from "@/components/ui/fuel-splash/FuelSplash";

/**
 * Opens the website. A tap or a key ends it early, and the page stays at its
 * top until it is over: a refresh must not bring back the last place on it.
 */
export function OpeningSplash() {
  const splash = useRef<HTMLDivElement>(null);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    const element = splash.current;
    if (!element) return;

    const skip = () => {
      element.parentElement?.style.setProperty("--splash-time", "0s");
      setSkipped(true);
    };
    const hold = (event: Event) => event.preventDefault();
    element.addEventListener("click", skip);
    window.addEventListener("keydown", skip, { once: true });
    element.addEventListener("wheel", hold, { passive: false });
    element.addEventListener("touchmove", hold, { passive: false });

    const { scrollRestoration } = window.history;
    window.history.scrollRestoration = "manual";
    window.scrollTo({ top: 0, behavior: "instant" });

    // Sent here to sign in: the dialog is what they came for.
    const arrivedToSignIn = new URLSearchParams(window.location.search).has("auth");
    const timer = arrivedToSignIn ? setTimeout(skip, 0) : undefined;

    return () => {
      clearTimeout(timer);
      element.removeEventListener("click", skip);
      window.removeEventListener("keydown", skip);
      element.removeEventListener("wheel", hold);
      element.removeEventListener("touchmove", hold);
      window.history.scrollRestoration = scrollRestoration;
    };
  }, []);

  return <FuelSplash ref={splash} skipped={skipped} />;
}
