import { AuthDialogHost } from "./auth/AuthDialogHost";
import { Audiences } from "./audiences/Audiences";
import { Closing } from "./closing/Closing";
import { Features } from "./features/Features";
import { Hero } from "./hero/Hero";
import { HowItWorks } from "./how-it-works/HowItWorks";
import { Introduction } from "./introduction/Introduction";
import { Price } from "./price/Price";
import { PublicListing } from "./public-listing/PublicListing";
import { Questions } from "./questions/Questions";
import { SiteFooter } from "./shell/SiteFooter";
import { SiteHeader } from "./shell/SiteHeader";
import { OpeningSplash } from "./splash/OpeningSplash";
import styles from "./website.module.css";

/** The public home of VorldX Eendhan. Only the parts that react to somebody run in the browser. */
export function WebsiteApp() {
  return (
    <AuthDialogHost>
      <div className={styles.site}>
        <OpeningSplash />
        <SiteHeader />
        <main id="top">
          <Hero />
          <Introduction />
          <Features />
          <Audiences />
          <HowItWorks />
          <PublicListing />
          <Price />
          <Questions />
          <Closing />
        </main>
        <SiteFooter />
      </div>
    </AuthDialogHost>
  );
}
