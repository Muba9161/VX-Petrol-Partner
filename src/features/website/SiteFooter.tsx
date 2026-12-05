import Link from "next/link";
import { ReplayIntroButton } from "./WebsiteButtons";

export function SiteFooter() {
  return (
    <footer className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-line pt-6 pb-10 text-small text-subtle">
      <span>© 2026 VorldX · Made for India&apos;s fuel stations</span>
      <span>Map, discovery and navigation are provided by Saarthi.</span>
      <nav aria-label="Footer" className="flex flex-wrap gap-5">
        <Link className="flink" href="/privacy">Privacy</Link>
        <Link className="flink" href="/terms">Terms</Link>
        <Link className="flink" href="/contact">Contact</Link>
        <ReplayIntroButton />
      </nav>
    </footer>
  );
}
