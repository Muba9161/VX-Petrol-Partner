import type { TeamMember, Ticket, LeaveRequest, ShiftRow, Invoice, Notice, ChecklistItem, AttendanceDay } from "@/types/domain";

export const TEAM: TeamMember[] = [
  { id: "m1", name: "Ravi K.", role: "Outlet manager", outletId: "highway", mobile: "9810000001", state: "on-shift", since: "in 6:02 am" },
  { id: "m2", name: "Suresh P.", role: "Fuel attendant", outletId: "highway", mobile: "9810000002", state: "on-shift", since: "in 6:10 am" },
  { id: "m3", name: "Anita M.", role: "Supervisor", outletId: "highway", mobile: "9810000003", state: "on-shift", since: "in 7:45 am" },
  { id: "m4", name: "Deepak T.", role: "Fuel attendant", outletId: "highway", mobile: "9810000004", state: "on-shift", since: "in 6:05 am" },
  { id: "m5", name: "Kiran L.", role: "Fuel attendant", outletId: "highway", mobile: "9810000005", state: "on-shift", since: "in 6:12 am" },
  { id: "m6", name: "Manoj B.", role: "Fuel attendant", outletId: "highway", mobile: "9810000006", state: "on-shift", since: "in 6:08 am" },
  { id: "m7", name: "Pooja S.", role: "Accountant", outletId: "highway", mobile: "9810000007", state: "off-shift", since: "out 5:30 pm" },
  { id: "m8", name: "Sandeep G.", role: "HR", outletId: "highway", mobile: "9810000008", state: "off-shift", since: "out 5:00 pm" },
  { id: "m9", name: "Neha S.", role: "Outlet manager", outletId: "city", mobile: "9820000001", state: "on-shift", since: "in 9:00 am" },
  { id: "m10", name: "Vikram J.", role: "Fuel attendant", outletId: "city", mobile: "9820000002", state: "on-shift", since: "in 1:58 pm" },
  { id: "m11", name: "Farhan A.", role: "Fuel attendant", outletId: "city", mobile: "9820000003", state: "on-shift", since: "in 2:04 pm" },
  { id: "m12", name: "Rekha D.", role: "Supervisor", outletId: "city", mobile: "9820000004", state: "on-shift", since: "in 2:15 pm" },
  { id: "m13", name: "Imran Q.", role: "Fuel attendant", outletId: "city", mobile: "9820000005", state: "off-shift", since: "out 1:55 pm" },
  { id: "m14", name: "Tara N.", role: "Accountant", outletId: "city", mobile: "9820000006", state: "invited", since: "Invite sent" },
];

export const TICKETS: Ticket[] = [
  { id: "t1", outletId: "highway", title: "Dispenser 2 · Nozzle 3", note: "Leak reported by Suresh P.", status: "In progress" },
  { id: "t2", outletId: "highway", title: "Air compressor", note: "Quarterly service booked for Friday", status: "Scheduled" },
  { id: "t3", outletId: "highway", title: "Canopy light, bay 1", note: "Closed yesterday with a photo", status: "Closed" },
  { id: "t4", outletId: "city", title: "Dispenser 1 display", note: "Flickering, reported by Vikram J.", status: "Open" },
  { id: "t5", outletId: "city", title: "CNG compressor", note: "Service visit booked", status: "Scheduled" },
  { id: "t6", outletId: "city", title: "Washroom tap", note: "Closed with a photo", status: "Closed" },
];

export const LEAVES: LeaveRequest[] = [
  { id: "l1", memberId: "m2", dates: "9–10 December 2026", reason: "Family function", status: "Pending" },
  { id: "l2", memberId: "m11", dates: "12 December 2026", reason: "Medical appointment", status: "Pending" },
  { id: "l3", memberId: "m5", dates: "1–2 December 2026", reason: "Personal", status: "Approved" },
];

export const SHIFTS: ShiftRow[] = [
  { id: "s1", memberId: "m1", day: "Today", time: "6:00 am – 2:00 pm" },
  { id: "s2", memberId: "m2", day: "Today", time: "6:00 am – 2:00 pm" },
  { id: "s3", memberId: "m3", day: "Today", time: "7:30 am – 4:30 pm" },
  { id: "s4", memberId: "m9", day: "Today", time: "9:00 am – 6:00 pm" },
  { id: "s5", memberId: "m10", day: "Today", time: "2:00 pm – 10:00 pm" },
  { id: "s6", memberId: "m11", day: "Today", time: "2:00 pm – 10:00 pm" },
  { id: "s7", memberId: "m4", day: "Tomorrow", time: "2:00 pm – 10:00 pm" },
  { id: "s8", memberId: "m10", day: "Tomorrow", time: "2:00 pm – 10:00 pm" },
];

export const INVOICES: Invoice[] = [
  { id: "i1", number: "PP-2026-0012", period: "December 2026", issued: "1 December 2026", basePaise: 74950 + 149900, status: "Due" },
  { id: "i2", number: "PP-2026-0011", period: "November 2026", issued: "1 November 2026", basePaise: 74950 + 149900, status: "Paid" },
  { id: "i3", number: "PP-2026-0010", period: "October 2026", issued: "1 October 2026", basePaise: 74950 + 149900, status: "Paid" },
];

export const NOTICES: Notice[] = [
  { id: "n1", title: "PESO licence renews in 21 days", note: "Highway Outlet · reminder sent to you and Ravi K.", read: false },
  { id: "n2", title: "Trade licence needs a clearer copy", note: "City Outlet · upload again to continue", read: false },
  { id: "n3", title: "Dispenser 2 leak is in progress", note: "Highway Outlet · updated by Ravi K.", read: true },
];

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
