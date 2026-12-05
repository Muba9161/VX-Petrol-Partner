/** Display formatting for India: money and names. Dates and times live in `datetime.ts`. */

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

export function initials(name: string): string {
  return name
    .replace(/\./g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}
