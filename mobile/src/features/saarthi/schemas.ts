import { z } from "zod";
import { FUEL_CODES } from "@/features/outlets/fuels";

/**
 * `GET /api/v1/outlets/:id/saarthi-status`. The Overview, the Outlets cards and the Saarthi listing
 * screen share one cached copy, so this is the one shape for all three. Extra server fields are
 * ignored.
 */

const availabilityState = z.enum(["available", "limited", "unavailable", "unknown"]);

export const SYNC_TYPES = ["eligibility_change", "availability_update", "profile_update", "outbound_push"] as const;
export const SYNC_STATUSES = ["delivered", "queued", "failed", "skipped"] as const;

export const saarthiConditionSchema = z.object({
  key: z.string(),
  label: z.string(),
  detail: z.string(),
  ok: z.boolean(),
});

/** What drivers will see: the whitelisted public record. Never documents, staff or KYC. */
export const saarthiPreviewSchema = z.object({
  public_name: z.string(),
  address: z.string(),
  operating_hours: z.string(),
  operational_status: z.enum(["open", "closed"]),
  fuel_types: z.array(z.enum(FUEL_CODES)),
  availability_by_fuel: z.record(
    z.string(),
    z.object({ state: availabilityState, age_minutes: z.number().nullable() }),
  ),
});

export const saarthiSyncLogSchema = z.object({
  id: z.string(),
  syncType: z.enum(SYNC_TYPES),
  eligible: z.boolean(),
  status: z.enum(SYNC_STATUSES),
  createdAt: z.string(),
});

export const saarthiStatusSchema = z.object({
  outletId: z.string(),
  eligible: z.boolean(),
  visible: z.boolean(),
  conditions: z.array(saarthiConditionSchema),
  publicPreview: saarthiPreviewSchema,
  syncLogs: z.array(saarthiSyncLogSchema),
});

export const outletVisibilitySchema = z.object({
  id: z.string(),
  saarthiVisibilityEnabled: z.boolean(),
});

export type SaarthiStatus = z.infer<typeof saarthiStatusSchema>;
export type SaarthiCondition = z.infer<typeof saarthiConditionSchema>;
export type SaarthiPreview = z.infer<typeof saarthiPreviewSchema>;
export type SaarthiSyncLog = z.infer<typeof saarthiSyncLogSchema>;
export type SyncStatus = SaarthiSyncLog["status"];
export type SyncType = SaarthiSyncLog["syncType"];
