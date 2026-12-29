import type { Metadata, Viewport } from "next";
import { Albert_Sans, Barlow, Geist } from "next/font/google";
import type { ReactNode } from "react";
import { AppStoreProvider } from "@/state/AppStore";
import { Toaster } from "@/components/ui/Toaster";
import { SITE } from "@/features/website/shared/site";
import { getAppUrl } from "@/server/config/env";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const barlow = Barlow({ subsets: ["latin"], weight: ["300", "400"], variable: "--font-barlow", display: "swap" });
/** Only the logo place and the family cards, so the page does not wait for it. */
const albertSans = Albert_Sans({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-albert-sans", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(getAppUrl()),
  title: { default: SITE.title, template: "%s · VorldX Eendhan" },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: { type: "website", siteName: SITE.name, locale: "en_IN", title: SITE.title, description: SITE.description, images: [SITE.preview] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#141312", width: "device-width", initialScale: 1 };

const THEME_SCRIPT = `try{var t=localStorage.getItem('pp-theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${barlow.variable} ${albertSans.variable}`} data-theme="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <AppStoreProvider>
          {children}
          <Toaster />
        </AppStoreProvider>
      </body>
    </html>
  );
}
