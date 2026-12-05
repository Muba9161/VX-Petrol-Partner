import { Brand } from "@/components/ui/BrandMark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { AuthButton } from "./WebsiteButtons";

const NAV = [["#product", "Product"], ["#how", "How it works"], ["#saarthi", "Saarthi"], ["#pricing", "Pricing"]] as const;

export function SiteHeader() {
  return (
    <header className="glass sticky top-4 z-20 mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-header py-2.5 pr-3.5 pl-4.5">
      <Brand sub="by VorldX" href="#top" site />
      <nav aria-label="Primary" className="flex flex-wrap gap-0.5">
        {NAV.map(([href, label]) => <a key={href} className="navlink" href={href}>{label}</a>)}
      </nav>
      <div className="flex flex-wrap items-center gap-2">
        <ThemeToggle />
        <AuthButton mode="signin">Sign in</AuthButton>
        <AuthButton mode="signup" variant="primary">Join the founding 100</AuthButton>
      </div>
    </header>
  );
}
