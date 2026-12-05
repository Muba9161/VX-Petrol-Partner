import type { AttendanceDay, ChecklistItem } from "@/types/domain";

export const CHECKLIST: ChecklistItem[] = [
  { id: "c1", label: "Forecourt clean and clear", hint: "Spills wiped, no obstruction near dispensers", done: false },
  { id: "c2", label: "Nozzles and hoses checked", hint: "No cracks or leaks on any dispenser", done: false },
  { id: "c3", label: "Dispenser displays working", hint: "All digits visible on every unit", done: false },
  { id: "c4", label: "Fire extinguishers in place", hint: "Seals intact and gauges in the green", done: false },
  { id: "c5", label: "Price board matches today's rates", hint: "Petrol, diesel and CNG", done: false },
  { id: "c6", label: "Opening readings noted", hint: "Record each dispenser's meter reading", done: false },
];

export const ATTENDANCE: AttendanceDay[] = [
  { day: "4 December 2026", in: "1:58 pm", out: "10:02 pm", hours: "8 h 4 m" },
  { day: "3 December 2026", in: "2:01 pm", out: "10:00 pm", hours: "7 h 59 m" },
  { day: "2 December 2026", in: "1:55 pm", out: "10:05 pm", hours: "8 h 10 m" },
  { day: "1 December 2026", in: "2:03 pm", out: "9:58 pm", hours: "7 h 55 m" },
];
