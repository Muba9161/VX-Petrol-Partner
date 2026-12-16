import type { ChipTone } from "@/components/ui/Chip";
import { can, type MobilePermission } from "@/features/auth/permissions";
import { canSeeOperations } from "@/features/auth/screen-access";
import type { Session } from "@/features/auth/types";
import { formatIsoDate } from "@/lib/format";
import type {
  Equipment,
  EquipmentCategory,
  EquipmentInput,
  EquipmentStatus,
  Ticket,
  TicketInput,
  TicketPriority,
  TicketStatus,
} from "./schemas";

/** The sections of the web Operations page, in its order. */
export type OperationsSection = "maintenance" | "equipment" | "shifts" | "leave";

const SECTIONS: readonly { value: OperationsSection; label: string; permission: MobilePermission }[] = [
  { value: "maintenance", label: "Maintenance", permission: "tickets:read" },
  { value: "equipment", label: "Equipment", permission: "equipment:read" },
  // The web calls it "Shifts & attendance"; shortened so four sections fit a phone.
  { value: "shifts", label: "Shifts", permission: "shifts:read" },
  // Only people who decide leave: the server shows anyone else just their own requests.
  { value: "leave", label: "Leave", permission: "leave:review" },
];

/** The sections this person can open; empty when Operations is not for their role. */
export function operationsSections(session: Session | null): { value: OperationsSection; label: string }[] {
  if (!canSeeOperations(session)) return [];
  return SECTIONS.filter((s) => can(session, s.permission)).map(({ value, label }) => ({ value, label }));
}

/** The More row's line under "Operations", such as "Maintenance and equipment". */
export function sectionsSummary(sections: readonly { label: string }[]): string {
  const words = sections.map((s, i) => (i === 0 ? s.label : s.label.toLowerCase()));
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** The web page's labels and tones. */
export const TICKET_STATUS: Record<TicketStatus, { label: string; tone: ChipTone }> = {
  open: { label: "Open", tone: "attention" },
  in_progress: { label: "In progress", tone: "attention" },
  resolved: { label: "Resolved", tone: "success" },
};

export const PRIORITY_LABEL: Record<TicketPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export const EQUIPMENT_STATUS: Record<EquipmentStatus, { label: string; tone: ChipTone }> = {
  operational: { label: "Operational", tone: "success" },
  needs_attention: { label: "Needs attention", tone: "attention" },
  out_of_service: { label: "Out of service", tone: "error" },
};

export const CATEGORY_LABEL: Record<EquipmentCategory, string> = {
  dispenser: "Dispenser",
  nozzle: "Nozzle",
  tank: "Underground tank",
  compressor: "Air compressor",
  generator: "DG generator",
  pos_terminal: "POS / UPI terminal",
  safety: "Safety equipment",
};

export type TicketFilter = "all" | TicketStatus;

export function filterTickets(tickets: readonly Ticket[], filter: TicketFilter): Ticket[] {
  return tickets.filter((t) => filter === "all" || t.status === filter);
}

/** "High · Dispenser 1 · by Arjun R." */
export function ticketMeta(ticket: Ticket): string {
  const equipment = ticket.equipmentName ? ` · ${ticket.equipmentName}` : "";
  return `${PRIORITY_LABEL[ticket.priority]}${equipment} · by ${ticket.reporterName}`;
}

/** "Dispenser · MPD-01 · warranty until 31 March 2027" */
export function equipmentMeta(item: Equipment): string {
  const warranty = item.warrantyUntil ? ` · warranty until ${formatIsoDate(item.warrantyUntil)}` : "";
  return `${CATEGORY_LABEL[item.category]} · ${item.serialOrCode}${warranty}`;
}

export function assetCount(count: number): string {
  return `${count} registered ${count === 1 ? "asset" : "assets"}`;
}

export interface TicketValues {
  title: string;
  description: string;
  priority: TicketPriority;
  equipmentId: string | null;
}

export function checkTicket(values: TicketValues): { input: TicketInput } | { errors: { title?: string } } {
  const title = values.title.trim();
  if (title.length < 3) return { errors: { title: "Describe what needs attention." } };
  return {
    input: {
      title,
      description: values.description.trim(),
      priority: values.priority,
      equipmentId: values.equipmentId,
    },
  };
}

export interface EquipmentValues {
  name: string;
  category: EquipmentCategory;
  serialOrCode: string;
  /** As typed, DD/MM/YYYY; empty when there is no warranty date. */
  warrantyUntil: string;
}

export type EquipmentErrors = Partial<Record<"name" | "serialOrCode" | "warrantyUntil" | "form", string>>;

export function checkEquipment(values: EquipmentValues): { input: EquipmentInput } | { errors: EquipmentErrors } {
  const errors: EquipmentErrors = {};
  const name = values.name.trim();
  const serialOrCode = values.serialOrCode.trim();
  const typed = values.warrantyUntil.trim();
  const warrantyUntil = typed ? parseIndianDate(typed) : null;

  if (name.length < 2) errors.name = "Enter equipment name.";
  if (serialOrCode.length < 1) errors.serialOrCode = "Enter serial or asset code.";
  if (typed && !warrantyUntil) errors.warrantyUntil = "Enter the date as DD/MM/YYYY.";
  if (Object.keys(errors).length > 0) return { errors };
  return { input: { name, category: values.category, serialOrCode, warrantyUntil } };
}

/** "31/03/2027" as "2027-03-31", or null when it is not a real date. */
export function parseIndianDate(text: string): string | null {
  const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text.trim());
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}
