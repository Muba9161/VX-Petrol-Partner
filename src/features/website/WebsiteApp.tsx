"use client";

import { useState } from "react";
import { Orbs } from "@/components/ui/Orbs";
import { Splash } from "@/components/ui/Splash";
import { AuthDialog, type AuthMode } from "./AuthDialog";
import { SiteHeader } from "./SiteHeader";
import { Hero } from "./Hero";
import { ProductBento } from "./ProductBento";
import { HowItWorks, Pricing, CtaBand, SiteFooter } from "./HowPricingFooter";

export function WebsiteApp() {
  const [auth, setAuth] = useState<AuthMode | null>(null);
  const [replay, setReplay] = useState(0);
  const open = (m: AuthMode) => () => setAuth(m);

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
      {auth ? <AuthDialog initialMode={auth} onClose={() => setAuth(null)} /> : null}
      <Splash key={replay} replayKey={replay} allowSkip tagline="Onboarding and outlet management for India's fuel stations" />
    </div>
  );
}
