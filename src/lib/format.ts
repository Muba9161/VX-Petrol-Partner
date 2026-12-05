/** Money is stored in paise (integers). Rupees use en-IN grouping; paise only when non-zero. */
export function inr(paise: number): string {
  const hasPaise = paise % 100 !== 0;
  return (
    "₹" +
    (paise / 100).toLocaleString("en-IN", {
      minimumFractionDigits: hasPaise ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}

export const PRICE_PER_OUTLET_PAISE = 149900;
export const FOUNDING_DISCOUNT_PAISE = 74950;
/** GST rate shown on invoices. ASSUMED 18% (standard rate for software services); confirm with Sir. */
export const GST_RATE = 0.18;

export function monthlyTotalPaise(outlets: number, founding: boolean): number {
  if (outlets <= 0) return 0;
  const first = founding ? FOUNDING_DISCOUNT_PAISE : PRICE_PER_OUTLET_PAISE;
  return first + (outlets - 1) * PRICE_PER_OUTLET_PAISE;
}

export type FreshTone = "ok" | "warn" | "bad" | "unk";

/** Full wording from the design system, section 14. */
export function freshness(minutes: number | null): { text: string; tone: FreshTone } {
  if (minutes === null) return { text: "Unknown · no recent update", tone: "unk" };
  if (minutes <= 15)
    return {
      text: (minutes === 0 ? "Updated just now" : `Updated ${minutes} min ago`) + " · fresh",
      tone: "ok",
    };
  if (minutes <= 60) return { text: `Reported ${minutes} min ago · may have changed`, tone: "warn" };
  return { text: `Unconfirmed · last report ${minutes} min ago`, tone: "bad" };
}

/** Short wording for the attendant app. */
export function freshnessShort(minutes: number | null): { text: string; tone: FreshTone } {
  if (minutes === null) return { text: "No update yet", tone: "unk" };
  if (minutes === 0) return { text: "Just now", tone: "ok" };
  if (minutes <= 15) return { text: `${minutes} min ago`, tone: "ok" };
  if (minutes <= 60) return { text: `${minutes} min · may have changed`, tone: "warn" };
  return { text: `${minutes} min · unconfirmed`, tone: "bad" };
}

export const TONE_VAR: Record<FreshTone, string> = {
  ok: "var(--ok)",
  warn: "var(--warn)",
  bad: "var(--bad)",
  unk: "var(--unk)",
};

export function initials(name: string): string {
  return name
    .replace(/\./g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function avatarTone(i: number): string {
  return `p${(i % 3) + 1}`;
}

export function greeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Indian mobile: 10 digits starting 6-9. */
export const MOBILE_RE = /^[6-9]\d{9}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
