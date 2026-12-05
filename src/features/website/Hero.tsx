import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { HeroPhoto } from "./HeroPhoto";
import { AuthButton } from "./WebsiteButtons";

const TRUST = [["lock", "Private, encrypted documents"], ["shield", "Human-reviewed verification"], ["users", "Access scoped per outlet"]] as const;

export function Hero() {
  return (
    <section className="flex flex-wrap items-center gap-14 pt-22 pb-20">
      <div className="flex flex-[1_1_460px] flex-col items-start gap-5">
        <span className="glass rise chip px-3.5 py-2 font-medium text-text">
          <span className="kicker text-accent-text">Founding offer</span>
          50% off your first outlet for 12 months
        </span>
        <h1 className="rise title-hero [animation-delay:.08s]">
          Your outlets, verified <span className="text-accent-text">and live</span> on Saarthi.
        </h1>
        <p className="lead rise max-w-[540px] text-lead-lg [animation-delay:.16s]">
          Petrol Partner is the onboarding and management system for petrol pump owners. Verify your documents, run your team and keep fuel availability current — approved outlets are shared with Saarthi, where drivers find them.
        </p>
        <div className="rise flex flex-wrap gap-3 [animation-delay:.24s]">
          <AuthButton mode="signup" variant="primary">Join the founding 100<Icon name="arrow" size={18} /></AuthButton>
          <ButtonLink href="/portal">See the owner portal</ButtonLink>
        </div>
        <ul className="rise flex flex-wrap gap-x-5.5 gap-y-2.5 [animation-delay:.32s]" aria-label="Trust">
          {TRUST.map(([ic, t]) => (
            <li key={t} className="flex items-center gap-2 text-ui text-muted">
              <span className="text-ok"><Icon name={ic} size={16} /></span>{t}
            </li>
          ))}
        </ul>
      </div>
      <HeroPhoto />
    </section>
  );
}
