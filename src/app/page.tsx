import type { Metadata } from "next";
import { SITE } from "@/features/website/shared/site";
import { WebsiteApp } from "@/features/website/WebsiteApp";
import { getAppUrl } from "@/server/config/env";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Only what the page itself says. */
const structuredData = () => ({
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE.name,
  description: SITE.description,
  url: getAppUrl(),
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  publisher: { "@type": "Organization", name: "VorldX Saarthi" },
});

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData()) }} />
      <WebsiteApp />
    </>
  );
}
