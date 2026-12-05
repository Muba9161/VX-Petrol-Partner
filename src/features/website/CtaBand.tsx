import { ButtonLink } from "@/components/ui/Button";
import { AuthButton } from "./WebsiteButtons";

export function CtaBand() {
  return (
    <section className="pt-10 pb-22">
      <div className="glass relative flex flex-col gap-5 overflow-hidden rounded-panel p-[clamp(28px,5vw,64px)]">
        <div className="orb -top-40 -right-30 size-[420px] bg-orb1 opacity-[.22]" aria-hidden="true" />
        <h2 className="title-cta relative max-w-[760px]">Bring your first outlet online.</h2>
        <p className="lead relative max-w-[560px] text-lead">Register, add your outlets and start your document checklist. A reviewer guides anything that needs a closer look.</p>
        <div className="relative flex flex-wrap gap-3">
          <AuthButton mode="signup" variant="primary">Join the founding 100</AuthButton>
          <ButtonLink href="/portal">See the owner portal</ButtonLink>
        </div>
      </div>
    </section>
  );
}
