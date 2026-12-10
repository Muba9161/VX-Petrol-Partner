import type { MetadataRoute } from "next";
import { getAppUrl } from "@/server/config/env";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getAppUrl().replace(/\/+$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/portal", "/attendant", "/admin", "/invite", "/api"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
