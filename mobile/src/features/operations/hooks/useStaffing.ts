import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { operationsApi } from "../api";
import type { LeaveDecision, ShiftInput } from "../schemas";

export const shiftsKey = (outletId: string) => ["shifts", outletId] as const;
/**
 * Under the person's own leave key (`["leaves", outletId]`), so a request made from the Attendance
 * screen and a decision made here both reload the two lists.
 */
const outletLeavesKey = (outletId: string) => ["leaves", outletId] as const;
export const staffLeavesKey = (outletId: string) => [...outletLeavesKey(outletId), "staff"] as const;

export function useShifts(outletId: string, allowed: boolean) {
  return useQuery({
    queryKey: shiftsKey(outletId),
    queryFn: () => operationsApi.shifts(outletId),
    enabled: allowed,
  });
}

export function useStaffLeaves(outletId: string, allowed: boolean) {
  return useQuery({
    queryKey: staffLeavesKey(outletId),
    queryFn: () => operationsApi.staffLeaves(outletId),
    enabled: allowed,
  });
}

/** Schedules a shift. Afterwards the list reloads so it shows with the person's name. */
export function useScheduleShift(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ShiftInput) => operationsApi.scheduleShift(outletId, input),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: shiftsKey(outletId) });
    },
  });
}

/**
 * Approves or declines a leave request. Not optimistic: a request someone else already decided is
 * refused, and the reload then shows their decision.
 */
export function useDecideLeave(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ leaveId, decision }: { leaveId: string; decision: LeaveDecision }) =>
      operationsApi.decideLeave(outletId, leaveId, decision),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: outletLeavesKey(outletId) });
    },
  });
}
