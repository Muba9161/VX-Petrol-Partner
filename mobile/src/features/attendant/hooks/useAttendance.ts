import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { attendantApi } from "../api";
import type { LeaveType } from "../schemas";

const attendanceKey = (outletId: string | undefined) => ["attendance", outletId] as const;
const leavesKey = (outletId: string | undefined) => ["leaves", outletId] as const;

export function useAttendance(outletId: string | undefined) {
  return useQuery({
    queryKey: attendanceKey(outletId),
    queryFn: () => attendantApi.attendance(outletId!),
    enabled: outletId !== undefined,
  });
}

/** Leave is shown as a bonus: if it cannot load, attendance still works. */
export function useLeaves(outletId: string | undefined) {
  return useQuery({
    queryKey: leavesKey(outletId),
    queryFn: () => attendantApi.leaves(outletId!),
    enabled: outletId !== undefined,
  });
}

export function useClockIn(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => attendantApi.clockIn(outletId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: attendanceKey(outletId) }),
  });
}

export function useClockOut(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => attendantApi.clockOut(outletId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: attendanceKey(outletId) }),
  });
}

export function useRequestLeave(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { leaveType: LeaveType; startDate: string; endDate: string; reason: string }) =>
      attendantApi.requestLeave(outletId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leavesKey(outletId) }),
  });
}
