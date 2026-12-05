/** Times and dates in the design system's Indian formats: "6:02 am" and "3 December 2026". */

export function formatTime(d: Date): string {
  return d
    .toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })
    .replace(/\s/g, " ")
    .toLowerCase();
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

/** Reads a "1:58 pm" label as that time on the day of `ref`, or the day before if it would be in the future. */
export function timeOnDay(label: string, ref: Date): Date | null {
  const m = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(label.trim());
  if (!m) return null;
  const hour12 = Number(m[1]) % 12;
  const hours = m[3]!.toLowerCase() === "pm" ? hour12 + 12 : hour12;
  const at = new Date(ref);
  at.setHours(hours, Number(m[2]), 0, 0);
  if (at > ref) at.setDate(at.getDate() - 1);
  return at;
}

/** Elapsed time as "8 h 4 m". */
export function formatDuration(from: Date, to: Date): string {
  const minutes = Math.max(0, Math.round((to.getTime() - from.getTime()) / 60_000));
  return `${Math.floor(minutes / 60)} h ${minutes % 60} m`;
}

export function greeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
