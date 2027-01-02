/** Returns YYYY-MM-DD in Asia/Kolkata (IST, UTC+05:30). */
export function getTodayIstDateString(now = new Date()): string {
  const istMillis = now.getTime() + (5 * 60 + 30) * 60 * 1000;
  return new Date(istMillis).toISOString().slice(0, 10);
}

/** Formats UTC timestamp into 12-hour lowercase IST time (e.g. "6:02 am"). */
export function formatIstTime12h(date: Date): string {
  return date
    .toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
    .toLowerCase();
}

export function formatDurationMinutes(minutes: number | null): string {
  if (minutes === null) return "Active";
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs} hr`;
  return `${hrs}h ${mins}m`;
}
