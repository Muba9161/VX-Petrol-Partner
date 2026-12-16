import { canSeeOverview } from "@/features/auth/screen-access";
import type { Session } from "@/features/auth/types";
import { FUEL_NAMES } from "@/features/outlets/fuels";
import { formatDate, formatTime, type FreshnessTone } from "@/lib/format";
import type {
  AvailabilityLog,
  AvailabilitySource,
  AvailabilityState,
  ClientAvailabilitySource,
} from "./schemas";

/** The most characters the server accepts in a status note. */
export const NOTE_MAX = 140;

/**
 * Where an update comes from, as the web app records it: people who use the owner portal update
 * from "Owner portal", floor staff from "Attendant app". It is shown in the history.
 */
export function availabilitySource(session: Session | null): ClientAvailabilitySource {
  return canSeeOverview(session) ? "owner_portal" : "attendant_app";
}

export const STATE_LABEL: Record<AvailabilityState, string> = {
  available: "Available",
  limited: "Limited",
  unavailable: "Unavailable",
  unknown: "Unknown",
};

export const SOURCE_LABEL: Record<AvailabilitySource, string> = {
  owner_portal: "Owner portal",
  attendant_app: "Attendant app",
  system_expiry: "System",
};

/** The web page's "How freshness works" key (design skill, section 14). */
export const FRESHNESS_LEGEND: readonly { tone: FreshnessTone; title: string; detail: string }[] = [
  { tone: "ok", title: "Fresh", detail: "Updated in the last 15 minutes" },
  { tone: "warn", title: "May have changed", detail: "Reported 15 to 60 minutes ago" },
  { tone: "bad", title: "Unconfirmed", detail: "Last report is over an hour old" },
  { tone: "unk", title: "Unknown", detail: "No recent update. Never shown as available." },
];

export function logTitle(log: AvailabilityLog): string {
  return `${FUEL_NAMES[log.fuelCode]} set to ${STATE_LABEL[log.newState]}`;
}

export function logMeta(log: AvailabilityLog): string {
  const parts = [`by ${log.updatedByName ?? "Staff"}`, SOURCE_LABEL[log.updateSource]];
  if (log.note) parts.push(log.note);
  return parts.join(" · ");
}

/**
 * When the change was made: "Just now", "12 min ago", a time today, or the date and time for an
 * older change (the history goes back further than today).
 */
export function logAge(createdAt: string, now: Date = new Date()): string {
  const at = new Date(createdAt);
  const minutes = Math.max(0, Math.floor((now.getTime() - at.getTime()) / 60_000));
  if (minutes === 0) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (at.toDateString() === now.toDateString()) return formatTime(at);
  return `${formatDate(at)} · ${formatTime(at)}`;
}
