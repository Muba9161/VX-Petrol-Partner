import Link from "next/link";
import { Icon } from "./Icon";

export function BrandMark({ large }: { large?: boolean }) {
  return (
    <span className={`grid flex-none place-items-center bg-accent text-on-accent ${large ? "size-[46px] rounded-2xl" : "size-[38px] rounded-icon"}`}>
      <Icon name="pump" size={large ? 24 : 20} />
    </span>
  );
}

/** Brand mark plus "Petrol Partner" and a small caption, linking home. `site` is the website header size. */
export function Brand({ sub, href, site }: { sub: string; href: string; site?: boolean }) {
  return (
    <Link href={href} className={`brand${site ? "" : " px-1.5 py-1"}`}>
      <BrandMark />
      <span className="flex flex-col gap-[3px]">
        <span className={`brand-name${site ? " text-lead tracking-[-.01em]" : ""}`}>Petrol Partner</span>
        <span className="brand-sub">{sub}</span>
      </span>
    </Link>
  );
}
