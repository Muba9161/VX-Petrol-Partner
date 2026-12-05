import { Orbs } from "@/components/ui/Orbs";
import { CtaBand } from "./CtaBand";
import { Hero } from "./Hero";
import { HowItWorks } from "./HowItWorks";
import { Pricing } from "./Pricing";
import { ProductBento } from "./ProductBento";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { WebsiteProvider } from "./WebsiteProvider";

/** Public website. Server-rendered sections; only the interactive parts are client components. */
export function WebsitePage() {
  return (
    <WebsiteProvider>
      <div id="top" className="pp site">
        <Orbs />
        <div className="layer wrapper">
          <SiteHeader />
          <main>
            <Hero />
            <ProductBento />
            <HowItWorks />
            <Pricing />
            <CtaBand />
          </main>
          <SiteFooter />
        </div>
      </div>
    </WebsiteProvider>
  );
}
