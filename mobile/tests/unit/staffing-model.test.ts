import {
  checkShift,
  leaveDates,
  leaveTitle,
  pendingCount,
  schedulableMembers,
  shiftMeta,
} from "@/features/operations/staffing-model";
import { makeShift, makeStaffLeave } from "../helpers/fake-operations";
import { makeMember } from "../helpers/fake-team";

describe("Shifts", () => {
  it("describes date, times and role", () => {
    expect(shiftMeta(makeShift({ id: "s" }))).toBe("16 December 2026 · 6:00 am – 2:00 pm · Fuel attendant");
  });

  it("offers active people at this outlet or across every outlet", () => {
    const members = [
      makeMember({ id: "here", outletId: "outlet-1" }),
      makeMember({ id: "everywhere", outletId: null, role: "Owner" }),
      makeMember({ id: "elsewhere", outletId: "outlet-2" }),
      makeMember({ id: "off", outletId: "outlet-1", status: "deactivated" }),
      makeMember({ id: "invited", outletId: "outlet-1", status: "invited" }),
    ];
    expect(schedulableMembers(members, "outlet-1").map((m) => m.id)).toEqual(["here", "everywhere"]);
  });

  it("checks the form with the web's messages and trims what is sent", () => {
    expect(checkShift({ userId: null, shiftDate: "2026-12-16", startTime: " ", endTime: "", roleLabel: "x" })).toEqual({
      errors: {
        userId: "Select a staff member.",
        startTime: "Enter start time.",
        endTime: "Enter end time.",
        roleLabel: "Enter role label.",
      },
    });
    expect(
      checkShift({ userId: "u1", shiftDate: "2026-12-17", startTime: " 2:00 pm ", endTime: "10:00 pm", roleLabel: " Cashier " }),
    ).toEqual({
      input: { userId: "u1", shiftDate: "2026-12-17", startTime: "2:00 pm", endTime: "10:00 pm", roleLabel: "Cashier" },
    });
  });
});

describe("Leave", () => {
  it("names the person, type and dates", () => {
    const leave = makeStaffLeave({ id: "l", leaveType: "emergency" });
    expect(leaveTitle(leave)).toBe("Vikram J. · Emergency");
    expect(leaveDates(leave)).toBe("17 December 2026 to 18 December 2026");
  });

  it("counts requests waiting for a decision", () => {
    expect(
      pendingCount([
        makeStaffLeave({ id: "a" }),
        makeStaffLeave({ id: "b", status: "approved" }),
        makeStaffLeave({ id: "c" }),
      ]),
    ).toBe(2);
  });
});
