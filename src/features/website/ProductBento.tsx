import Image from "next/image";
import { Avatar } from "@/components/ui/Avatar";
import { Tag } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { ROLES } from "@/types/domain";
import { AvailabilityTile } from "./AvailabilityTile";
import { VerificationTile } from "./VerificationTile";

const DEMO_TEAM = ["Ravi K.", "Suresh P.", "Anita M.", "Neha S."];
const SHARED = ["Location", "Fuel types", "Opening hours", "Time-stamped availability"];
const CHECKS = ["Outlet verified", "Regulatory clearance", "Subscription active", "Owner account active", "Visibility switched on", "Outlet open"];

function TeamTile() {
  return (
    <article className="glass lift tile span-2">
      <span className="kicker">Team &amp; operations</span>
      <h3 className="h2">Every role, scoped to the right outlet.</h3>
      <div className="flex items-center">
        {DEMO_TEAM.map((n, i) => <Avatar key={n} name={n} index={i} stacked />)}
        <span className="avatar stacked bg-chip text-chip-t">+4</span>
      </div>
      <ul aria-label="Built-in roles" className="flex flex-wrap gap-2">
        {ROLES.map((r) => <Tag key={r}>{r}</Tag>)}
      </ul>
      <ul className="list text-ui text-muted">
        <li className="flex items-center gap-2.5"><Icon name="clock" size={16} />Shifts, attendance and leave</li>
        <li className="flex items-center gap-2.5"><Icon name="wrench" size={16} />Equipment and maintenance log</li>
      </ul>
    </article>
  );
}

function SaarthiTile() {
  return (
    <article id="saarthi" className="glass lift span-6 relative scroll-mt-[110px] overflow-hidden rounded-tile">
      <Image src="/assets/india-highway-night.jpg" alt="Traffic light trails on a highway in Gurugram at night" fill sizes="100vw" className="photo" />
      <div className="fade-side" />
      <div className="relative flex flex-wrap items-center justify-between gap-8 p-[clamp(22px,3vw,40px)]">
        <div className="flex max-w-[560px] flex-[1_1_340px] flex-col gap-3.5">
          <span className="kicker text-muted">Saarthi listing</span>
          <h3 className="h3">Verified outlets go live where drivers already are.</h3>
          <p className="lead max-w-[520px] text-body-lg">When your outlet is verified, subscribed and switched on, its public profile is shared with Saarthi. Saarthi takes care of the map, nearby search and navigation.</p>
          <ul aria-label="Shared with Saarthi" className="mt-1 flex flex-wrap gap-2">
            {SHARED.map((t) => <li key={t} className="tchip"><Icon name="check" size={14} />{t}</li>)}
          </ul>
          <p className="meta flex items-center gap-2 text-muted"><Icon name="lock" size={14} />Never shared: documents, staff records, PAN or KYC.</p>
        </div>
        <div className="glass2 flex max-w-[420px] flex-[1_1_320px] flex-col gap-4 rounded-header p-5.5">
          <div className="flex items-center gap-3.5">
            <span className="flex flex-col gap-[3px]"><span className="text-ui font-semibold">Petrol Partner</span><span className="meta">Your outlet</span></span>
            <span aria-hidden="true" className="relative flex-1 border-t-2 border-dashed border-ok opacity-80"><span className="travel" /></span>
            <span className="flex flex-col gap-[3px] rounded-nav border border-[var(--t-b)] bg-t-bg px-3 py-2">
              <span className="text-ui font-semibold text-t-text">Saarthi</span>
              <span className="meta">Drivers nearby</span>
            </span>
          </div>
          <ul aria-label="Eligibility checks" className="list text-ui">
            {CHECKS.map((c) => (
              <li key={c} className="flex items-center gap-2.5"><span className="text-ok"><Icon name="check" size={16} /></span>{c}</li>
            ))}
          </ul>
          <div className="flex items-center gap-2.5 text-ui">
            <span className="dot pulse bg-ok" /><span className="font-semibold">Eligible</span><span className="meta">· synced 2 min ago</span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProductBento() {
  return (
    <section id="product" className="scroll-mt-[110px] pt-12 pb-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div className="flex flex-col gap-2.5">
          <span className="kicker">Product</span>
          <h2 className="title-section max-w-[640px]">The work behind every pump, in one calm place.</h2>
        </div>
        <p className="lead max-w-[400px] text-lead-sm">Onboarding, staff, availability and your Saarthi listing — built around how an outlet actually runs.</p>
      </div>
      <div className="bento">
        <VerificationTile />
        <AvailabilityTile />
        <TeamTile />
        <SaarthiTile />
      </div>
    </section>
  );
}
