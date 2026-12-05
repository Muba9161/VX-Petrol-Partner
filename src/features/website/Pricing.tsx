import { PlanCalculator } from "@/components/domain/PlanCalculator";
import { inr } from "@/lib/format";
import { PRICE_PER_OUTLET_PAISE } from "@/lib/pricing";
import { AuthButton } from "./WebsiteButtons";

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-[110px] pt-20 pb-10">
      <div className="glass flex flex-wrap items-stretch gap-9 rounded-panel p-[clamp(22px,3vw,40px)]">
        <div className="flex flex-[1_1_340px] flex-col gap-5">
          <span className="kicker">Pricing</span>
          <h2 className="title-panel">One simple price per outlet.</h2>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="price">{inr(PRICE_PER_OUTLET_PAISE)}</span>
            <span className="text-lead-sm text-muted">per outlet / month</span>
          </div>
          <p className="lead max-w-[440px]">Plus GST, always shown before you pay. Every additional outlet is billed at the same standard rate.</p>
          <div className="flex flex-col gap-2 rounded-inner border border-[var(--a-b)] bg-a-bg p-5">
            <span className="kicker text-a-text">Founding 100</span>
            <span className="figure text-fig-sm leading-[1.3]">50% off your first outlet for 12 consecutive months.</span>
            <span className="meta text-muted">For the first 100 eligible owner accounts. One founding place per owner.</span>
          </div>
        </div>
        <div className="flex-[1_1_380px]">
          <PlanCalculator initialOutlets={2} cta={<AuthButton mode="signup" variant="primary">Join the founding 100</AuthButton>} />
        </div>
      </div>
    </section>
  );
}
