"use client";

import { useEffect, useState } from "react";
import { Orbs } from "@/components/ui/Orbs";
import { Splash } from "@/components/ui/Splash";
import { AuthDialog, type AuthMode } from "./AuthDialog";
import { SiteHeader } from "./SiteHeader";
import { Hero } from "./Hero";
import { ProductBento } from "./ProductBento";
import { HowItWorks, Pricing, CtaBand, SiteFooter } from "./HowPricingFooter";

export function WebsiteApp() {
  const [auth, setAuth] = useState<AuthMode | null>(null);
  const [nextPath, setNextPath] = useState<string | null>(null);
  const [replay, setReplay] = useState(0);
  const open = (m: AuthMode) => () => {
    setNextPath(null);
    setAuth(m);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("auth");
    if (mode === "signin" || mode === "signup") {
      const next = params.get("next");
      const timer = setTimeout(() => {
        setNextPath(next);
        setAuth(mode);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, []);

  return (
    <div id="top" className="pp site">
      <Orbs />
      <div className="layer container">
        <SiteHeader onSignin={open("signin")} onSignup={open("signup")} />
        <main>
          <Hero onSignup={open("signup")} />
          <ProductBento />
          <HowItWorks />
          <Pricing onSignup={open("signup")} />
          <CtaBand onSignup={open("signup")} />
        </main>
        <SiteFooter onReplay={() => setReplay((r) => r + 1)} />
      </div>
      {auth ? <AuthDialog initialMode={auth} nextPath={nextPath} onClose={() => setAuth(null)} /> : null}
      <Splash key={replay} replayKey={replay} allowSkip tagline="Onboarding and outlet management for India's fuel stations" />
    </div>
  );
}
