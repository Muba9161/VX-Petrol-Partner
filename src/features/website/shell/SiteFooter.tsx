import { LEGAL_LINKS, PAGE_LINKS, SOCIAL_LINKS, type PageLink } from "../shared/links";
import { FamilyCards } from "./FamilyCards";
import { FooterWord } from "./FooterWord";
import { Lockup } from "./Lockup";
import styles from "./footer.module.css";

function LinkColumn({ title, links, external = false }: { title: string; links: readonly PageLink[]; external?: boolean }) {
  return (
    <div>
      <h4>{title}</h4>
      <ul>
        {links.map(({ href, label }) => (
          <li key={href}>
            <a href={href} {...(external ? { target: "_blank", rel: "noopener" } : {})}>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.main}>
        <h2>Every outlet, open and in order</h2>
        <FamilyCards here="eendhan" />
        <div className={styles.columns}>
          <div>
            <Lockup />
            <p>
              Fuel status is reported by the outlet itself and always shows its time. After an hour without an update it is
              shown as unconfirmed.
            </p>
          </div>
          <LinkColumn title="On this page" links={PAGE_LINKS} />
          <LinkColumn title="Legal" links={LEGAL_LINKS} external />
          <LinkColumn title="Follow" links={SOCIAL_LINKS} external />
        </div>
      </div>
      <FooterWord word="eendhan" />
      <div className={styles.bar}>
        <span>© {new Date().getFullYear()} VorldX. Made in India for Indian roads.</span>
        <span>A VorldX Saarthi product</span>
        <a href="#top">Back to top</a>
      </div>
    </footer>
  );
}
