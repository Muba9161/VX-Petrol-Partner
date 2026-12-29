/** The VorldX Saarthi websites, in the order every footer of the family lists them. */
export type SiteId = "saarthi" | "vahak" | "eendhan" | "yatra";

export interface FamilySite {
  id: SiteId;
  name: string;
  tagline: string;
  host: string;
  /** A website that is not open yet shows a short message instead of being opened. */
  live: boolean;
}

export const FAMILY: readonly FamilySite[] = [
  { id: "saarthi", name: "Saarthi", tagline: "The department for vehicles and the roadside", host: "vorldxsaarthi.com", live: true },
  { id: "vahak", name: "Vahak", tagline: "Runs your vehicles", host: "vahak.vorldxsaarthi.com", live: true },
  { id: "eendhan", name: "Eendhan", tagline: "Runs your petrol pump", host: "eendhan.vorldxsaarthi.com", live: true },
  { id: "yatra", name: "Yatra", tagline: "Software for tours and travels", host: "yatra.vorldxsaarthi.com", live: false },
];

export interface PageLink {
  href: string;
  label: string;
}

/** The parts of the page, for the menu and the footer. */
export const PAGE_LINKS: readonly PageLink[] = [
  { href: "#does", label: "What it does" },
  { href: "#who", label: "Who it is for" },
  { href: "#how", label: "How it works" },
  { href: "#cost", label: "Price" },
  { href: "#faq", label: "Questions" },
];

export const LEGAL_LINKS: readonly PageLink[] = [
  { href: "https://vahak.vorldxsaarthi.com/terms", label: "Terms of Service" },
  { href: "https://vahak.vorldxsaarthi.com/privacy", label: "Privacy Policy" },
  { href: "https://vahak.vorldxsaarthi.com/privacy#grievance", label: "Grievance redressal" },
];

export const SOCIAL_LINKS: readonly PageLink[] = [
  { href: "https://www.instagram.com/vorldxsaarthi/", label: "Instagram" },
  { href: "https://www.youtube.com/@vorldxsaarthi", label: "YouTube" },
];
