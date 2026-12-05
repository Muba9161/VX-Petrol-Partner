import type { LeaveRequest, ShiftRow, TeamMember } from "@/types/domain";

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
