import type { AccountStatus, VerificationStatus } from "@/db/schema/enums";
import { findSubscriptionByOrgId } from "@/server/billing/billing.repository";

export type EligibilityConditionKey =
  | "org_active"
  | "subscription_active"
  | "compliance_verified"
  | "location_verified"
  | "visibility_enabled"
  | "outlet_open";

export interface EligibilityCondition {
  key: EligibilityConditionKey;
  label: string;
  detail: string;
  ok: boolean;
}

export interface EligibilityEvaluation {
  eligible: boolean;
  conditions: EligibilityCondition[];
}

export interface SubscriptionEntitlement {
  active: boolean;
  detail: string;
}

export type SubscriptionEntitlementChecker = (
  organizationId: string,
) => Promise<SubscriptionEntitlement>;

const defaultSubscriptionChecker: SubscriptionEntitlementChecker = async (
  organizationId: string,
) => {
  const sub = await findSubscriptionByOrgId(organizationId);
  if (!sub) {
    return {
      active: false,
      detail: "Activate a plan in Billing to go live on Saarthi",
    };
  }
  if (sub.status === "active" || sub.status === "trialing") {
    return {
      active: true,
      detail: sub.planCode === "founding_100" ? "Active (Founding 100 plan)" : "Subscription active",
    };
  }
  return {
    active: false,
    detail: `Subscription ${sub.status.replace(/_/g, " ")}`,
  };
};

let activeSubscriptionChecker: SubscriptionEntitlementChecker = defaultSubscriptionChecker;

export function setSubscriptionEntitlementChecker(
  checker: SubscriptionEntitlementChecker | null,
): void {
  activeSubscriptionChecker = checker ?? defaultSubscriptionChecker;
}

export function getSubscriptionEntitlementChecker(): SubscriptionEntitlementChecker {
  return activeSubscriptionChecker;
}

export interface EligibilityOutletInput {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  hours: string;
  isOpen: boolean;
  saarthiVisibilityEnabled: boolean;
  verificationStatus: VerificationStatus;
}

export interface EligibilityOrganizationInput {
  id: string;
  name: string;
  status: AccountStatus;
}

export function hasVerifiedLocation(outlet: Pick<EligibilityOutletInput, "address" | "latitude" | "longitude">): boolean {
  if (!outlet.address || outlet.address.trim().length < 5) return false;
  if (typeof outlet.latitude !== "number" || !Number.isFinite(outlet.latitude)) return false;
  if (typeof outlet.longitude !== "number" || !Number.isFinite(outlet.longitude)) return false;
  return (
    outlet.latitude >= -90 &&
    outlet.latitude <= 90 &&
    outlet.longitude >= -180 &&
    outlet.longitude <= 180
  );
}

/**
 * Evaluates the 6 mandatory Saarthi visibility conditions server-side.
 * Every condition must pass for `eligible === true`.
 */
export function evaluateSaarthiEligibility(params: {
  organization: EligibilityOrganizationInput;
  outlet: EligibilityOutletInput;
  subscription: SubscriptionEntitlement;
}): EligibilityEvaluation {
  const { organization, outlet, subscription } = params;

  const orgOk = organization.status === "active";
  const subOk = subscription.active;
  const complianceOk = outlet.verificationStatus === "verified";
  const locationOk = hasVerifiedLocation(outlet);
  const visibilityOk = outlet.saarthiVisibilityEnabled === true;
  const openOk = outlet.isOpen === true;

  const verificationDetail =
    outlet.verificationStatus === "verified"
      ? "Mandatory documents verified"
      : outlet.verificationStatus === "in_review"
        ? "Compliance review in progress"
        : outlet.verificationStatus === "action_required"
          ? "Action required on compliance checklist"
          : "Mandatory documents pending";

  const conditions: EligibilityCondition[] = [
    {
      key: "org_active",
      label: "Owner account active",
      detail: orgOk ? organization.name : `${organization.name} (${organization.status})`,
      ok: orgOk,
    },
    {
      key: "subscription_active",
      label: "Subscription active",
      detail: subscription.detail,
      ok: subOk,
    },
    {
      key: "compliance_verified",
      label: "Outlet compliance verified",
      detail: verificationDetail,
      ok: complianceOk,
    },
    {
      key: "location_verified",
      label: "Verified address & coordinates",
      detail: locationOk
        ? `${outlet.city}, ${outlet.pincode} (${outlet.latitude!.toFixed(4)}, ${outlet.longitude!.toFixed(4)})`
        : "Latitude and longitude required",
      ok: locationOk,
    },
    {
      key: "visibility_enabled",
      label: "Saarthi visibility switched on",
      detail: visibilityOk ? "On" : "Switched off by owner",
      ok: visibilityOk,
    },
    {
      key: "outlet_open",
      label: "Outlet operationally open",
      detail: openOk ? outlet.hours : "Marked closed",
      ok: openOk,
    },
  ];

  return {
    eligible: conditions.every((c) => c.ok),
    conditions,
  };
}

export async function evaluateSaarthiEligibilityForOutlet(params: {
  organization: EligibilityOrganizationInput;
  outlet: EligibilityOutletInput;
}): Promise<EligibilityEvaluation> {
  const subscription = await activeSubscriptionChecker(params.organization.id);
  return evaluateSaarthiEligibility({
    organization: params.organization,
    outlet: params.outlet,
    subscription,
  });
}
