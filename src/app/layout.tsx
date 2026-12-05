import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { AppStoreProvider } from "@/state/AppStore";
import { Toaster } from "@/components/ui/Toaster";
import "./globals.css";

const body = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-body-loaded", display: "swap" });
const display = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-display-loaded", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Petrol Partner by VorldX", template: "%s · Petrol Partner" },
  description: "Onboarding and outlet management for India's fuel stations. Verify documents, run your team and keep fuel availability current.",
};
/* Browser UI colour follows the theme: --bg in tokens.css (dark #070A0F, light #F4F3EF). */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#070A0F" },
    { media: "(prefers-color-scheme: light)", color: "#F4F3EF" },
  ],
  width: "device-width",
  initialScale: 1,
};

const THEME_SCRIPT = `try{var t=localStorage.getItem('pp-theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`} data-theme="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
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
