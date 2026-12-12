import { and, eq, isNull } from "drizzle-orm";
import { closeDbPool, getDb } from "./index";
import {
  availabilityLogs,
  businessEntities,
  foundingOfferClaims,
  foundingOfferPool,
  invoices,
  leaveRequests,
  maintenanceTickets,
  organizations,
  outletEquipment,
  outletFuelAvailability,
  outletMemberships,
  outlets,
  saarthiSyncLogs,
  staffInvites,
  staffShifts,
  subscriptions,
} from "./schema";
import {
  calculateInvoiceBreakdown,
  FOUNDING_COUPON_CODE,
  FOUNDING_MAX_PLACES,
  INVOICE_DUE_WINDOW_MS,
} from "@/server/billing/pricing";
import type { EntityType, MembershipRole } from "./schema/enums";
import { upsertUser } from "./upsert-user";
import { syncChecklistForOutlet } from "@/server/documents/document.service";
import { encryptPan, hashPan, hashToken, maskPan } from "@/server/lib/crypto";
import { getTodayIstDateString } from "@/server/operations/date-utils";
import type { FuelId } from "@/types/domain";

async function ensureMembership(params: {
  organizationId: string;
  userId: string;
  outletId: string | null;
  role: MembershipRole;
}) {
  const db = getDb();
  const condition = params.outletId
    ? and(
        eq(outletMemberships.organizationId, params.organizationId),
        eq(outletMemberships.userId, params.userId),
        eq(outletMemberships.outletId, params.outletId),
      )
    : and(
        eq(outletMemberships.organizationId, params.organizationId),
        eq(outletMemberships.userId, params.userId),
        isNull(outletMemberships.outletId),
      );

  const [existing] = await db.select().from(outletMemberships).where(condition).limit(1);
  if (existing) return existing;

  const [created] = await db
    .insert(outletMemberships)
    .values({
      organizationId: params.organizationId,
      userId: params.userId,
      outletId: params.outletId,
      role: params.role,
      status: "active",
    })
    .returning();
  return created!;
}

async function ensureOutlet(params: {
  organizationId: string;
  businessEntityId: string;
  name: string;
  label: string;
  omcBrand: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
  hours: string;
  fuels: FuelId[];
  saarthiVisibilityEnabled: boolean;
  verificationStatus: "unverified" | "in_review" | "verified" | "action_required";
}) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(outlets)
    .where(and(eq(outlets.organizationId, params.organizationId), eq(outlets.label, params.label)))
    .limit(1);
  if (existing) return existing;

  const [created] = await db
    .insert(outlets)
    .values({
      organizationId: params.organizationId,
      businessEntityId: params.businessEntityId,
      name: params.name,
      label: params.label,
      omcBrand: params.omcBrand,
      address: params.address,
      city: params.city,
      state: params.state,
      pincode: params.pincode,
      latitude: params.latitude,
      longitude: params.longitude,
      hours: params.hours,
      fuels: params.fuels,
      facilities: ["Air & Water", "UPI Payments", "Restroom"],
      isOpen: true,
      saarthiVisibilityEnabled: params.saarthiVisibilityEnabled,
      verificationStatus: params.verificationStatus,
    })
    .returning();
  return created!;
}

/**
 * Seeds demo data for local development: accounts with published passwords, a demo owner,
 * outlets, operations and billing records. It must never touch a production database;
 * create the first production admin with `src/db/create-admin.ts` instead.
 */
export async function runSeed(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "The demo seed refuses to run when NODE_ENV=production. Use src/db/create-admin.ts to create the first VorldX admin.",
    );
  }

  const db = getDb();

  await upsertUser({
    name: "VorldX Admin",
    email: "admin@vorldx.in",
    mobile: "+919000000001",
    passwordPlain: "VorldxAdmin@2026",
    systemRole: "VORLDX_ADMIN",
  });

  await upsertUser({
    name: "Compliance Reviewer",
    email: "reviewer@vorldx.in",
    mobile: "+919000000002",
    passwordPlain: "VorldxReview@2026",
    systemRole: "COMPLIANCE_REVIEWER",
  });

  const owner = await upsertUser({
    name: "Arjun R.",
    email: "arjun@petrolpartner.in",
    mobile: "+919811011223",
    passwordPlain: "OwnerDemo@2026",
    systemRole: "USER",
  });

  let [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.ownerUserId, owner.id))
    .limit(1);

  if (!org) {
    [org] = await db
      .insert(organizations)
      .values({
        ownerUserId: owner.id,
        name: "Arjun Fuels Pvt. Ltd.",
        status: "active",
        foundingOfferClaimed: true,
      })
      .returning();
  }

  await ensureMembership({
    organizationId: org!.id,
    userId: owner.id,
    outletId: null,
    role: "Owner",
  });

  const demoPan = "AABCA1234F";
  const panH = hashPan(demoPan);
  let [entity] = await db
    .select()
    .from(businessEntities)
    .where(and(eq(businessEntities.organizationId, org!.id), eq(businessEntities.panHash, panH)))
    .limit(1);

  if (!entity) {
    [entity] = await db
      .insert(businessEntities)
      .values({
        organizationId: org!.id,
        legalName: "Arjun Fuels Private Limited",
        entityType: "pvt_ltd" satisfies EntityType,
        panEncrypted: encryptPan(demoPan),
        panMasked: maskPan(demoPan),
        panHash: panH,
        gstin: "06AABCA1234F1Z5",
      })
      .returning();
  }

  const highway = await ensureOutlet({
    organizationId: org!.id,
    businessEntityId: entity!.id,
    name: "Highway Outlet · NH-48, Gurugram",
    label: "Highway Outlet",
    omcBrand: "IOCL",
    address: "NH-48, Sector 37, Gurugram, Haryana 122001",
    city: "Gurugram",
    state: "Haryana",
    pincode: "122001",
    latitude: 28.4421,
    longitude: 77.0185,
    hours: "Open · 24 hours",
    fuels: ["petrol", "diesel"],
    saarthiVisibilityEnabled: true,
    verificationStatus: "verified",
  });

  const city = await ensureOutlet({
    organizationId: org!.id,
    businessEntityId: entity!.id,
    name: "City Outlet · Pune",
    label: "City Outlet",
    omcBrand: "BPCL",
    address: "Baner Road, Pune, Maharashtra 411045",
    city: "Pune",
    state: "Maharashtra",
    pincode: "411045",
    latitude: 18.559,
    longitude: 73.7868,
    hours: "Open · 6 am – 11 pm",
    fuels: ["petrol", "diesel", "cng"],
    saarthiVisibilityEnabled: true,
    verificationStatus: "in_review",
  });

  await Promise.all([
    syncChecklistForOutlet({
      organizationId: org!.id,
      businessEntityId: entity!.id,
      outletId: highway.id,
      entityType: entity!.entityType,
      omcBrand: highway.omcBrand,
      hasGstin: Boolean(entity!.gstin),
    }),
    syncChecklistForOutlet({
      organizationId: org!.id,
      businessEntityId: entity!.id,
      outletId: city.id,
      entityType: entity!.entityType,
      omcBrand: city.omcBrand,
      hasGstin: Boolean(entity!.gstin),
    }),
  ]);

  const suresh = await upsertUser({
    name: "Suresh P.",
    email: null,
    mobile: "+919811033445",
    passwordPlain: "StaffDemo@2026",
    systemRole: "USER",
  });
  await ensureMembership({
    organizationId: org!.id,
    userId: suresh.id,
    outletId: highway.id,
    role: "Outlet manager",
  });

  const vikram = await upsertUser({
    name: "Vikram J.",
    email: null,
    mobile: "+919822044556",
    passwordPlain: "StaffDemo@2026",
    systemRole: "USER",
  });
  await ensureMembership({
    organizationId: org!.id,
    userId: vikram.id,
    outletId: city.id,
    role: "Fuel attendant",
  });

  const anita = await upsertUser({
    name: "Anita M.",
    email: null,
    mobile: "+919822077889",
    passwordPlain: "StaffDemo@2026",
    systemRole: "USER",
  });
  await ensureMembership({
    organizationId: org!.id,
    userId: anita.id,
    outletId: city.id,
    role: "Supervisor",
  });

  const demoInviteToken = "demo-invite-rohit-2026";
  const demoInviteHash = hashToken(demoInviteToken);
  const [existingInvite] = await db
    .select()
    .from(staffInvites)
    .where(eq(staffInvites.tokenHash, demoInviteHash))
    .limit(1);

  if (!existingInvite) {
    await db.insert(staffInvites).values({
      organizationId: org!.id,
      outletId: city.id,
      name: "Rohit V.",
      mobile: "+919822099112",
      role: "Fuel attendant",
      tokenHash: demoInviteHash,
      invitedByUserId: owner.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
  }

  const todayIst = getTodayIstDateString();
  const [existingShift] = await db
    .select()
    .from(staffShifts)
    .where(and(eq(staffShifts.outletId, city.id), eq(staffShifts.userId, vikram.id)))
    .limit(1);

  if (!existingShift) {
    await db.insert(staffShifts).values([
      {
        organizationId: org!.id,
        outletId: city.id,
        userId: vikram.id,
        shiftDate: todayIst,
        startTime: "2:00 pm",
        endTime: "10:00 pm",
        roleLabel: "Fuel attendant",
        status: "active",
      },
      {
        organizationId: org!.id,
        outletId: highway.id,
        userId: suresh.id,
        shiftDate: todayIst,
        startTime: "6:00 am",
        endTime: "2:00 pm",
        roleLabel: "Outlet manager",
        status: "completed",
      },
    ]);
  }

  const [existingEquip] = await db
    .select()
    .from(outletEquipment)
    .where(eq(outletEquipment.outletId, city.id))
    .limit(1);

  if (!existingEquip) {
    const [dispenser] = await db
      .insert(outletEquipment)
      .values([
        {
          organizationId: org!.id,
          outletId: city.id,
          name: "Dispenser 3 · HSD/MS",
          category: "dispenser",
          serialOrCode: "MPD-PUN-03",
          status: "needs_attention",
        },
        {
          organizationId: org!.id,
          outletId: city.id,
          name: "Forecourt Fire Extinguisher Set",
          category: "safety",
          serialOrCode: "FEX-PUN-12",
          status: "operational",
        },
      ])
      .returning();

    await db.insert(maintenanceTickets).values({
      organizationId: org!.id,
      outletId: city.id,
      equipmentId: dispenser!.id,
      title: "Dispenser 3 · nozzle swivel check",
      description: "Minor stiffness noticed during peak afternoon shift.",
      priority: "medium",
      status: "open",
      reportedByUserId: anita.id,
    });
  }

  const [existingLeave] = await db
    .select()
    .from(leaveRequests)
    .where(eq(leaveRequests.outletId, city.id))
    .limit(1);

  if (!existingLeave) {
    await db.insert(leaveRequests).values({
      organizationId: org!.id,
      outletId: city.id,
      userId: vikram.id,
      leaveType: "casual",
      startDate: todayIst,
      endDate: todayIst,
      reason: "Family ceremony",
      status: "pending",
    });
  }

  const [existingAvailability] = await db
    .select()
    .from(outletFuelAvailability)
    .where(eq(outletFuelAvailability.outletId, highway.id))
    .limit(1);

  if (!existingAvailability) {
    const now = new Date();
    const tenMinutesAgo = new Date(now.getTime() - 10 * 60_000);
    const thirtyFiveMinutesAgo = new Date(now.getTime() - 35 * 60_000);

    await db.insert(outletFuelAvailability).values([
      {
        organizationId: org!.id,
        outletId: highway.id,
        fuelCode: "petrol",
        state: "available",
        updatedByUserId: suresh.id,
        updateSource: "owner_portal",
        note: "All MS nozzles operational",
        reportedAt: tenMinutesAgo,
        updatedAt: tenMinutesAgo,
      },
      {
        organizationId: org!.id,
        outletId: highway.id,
        fuelCode: "diesel",
        state: "available",
        updatedByUserId: suresh.id,
        updateSource: "owner_portal",
        note: "High-speed diesel tanks full",
        reportedAt: tenMinutesAgo,
        updatedAt: tenMinutesAgo,
      },
      {
        organizationId: org!.id,
        outletId: city.id,
        fuelCode: "petrol",
        state: "available",
        updatedByUserId: vikram.id,
        updateSource: "attendant_app",
        reportedAt: thirtyFiveMinutesAgo,
        updatedAt: thirtyFiveMinutesAgo,
      },
      {
        organizationId: org!.id,
        outletId: city.id,
        fuelCode: "diesel",
        state: "limited",
        updatedByUserId: vikram.id,
        updateSource: "attendant_app",
        note: "Tanker scheduled at 6:00 pm",
        reportedAt: thirtyFiveMinutesAgo,
        updatedAt: thirtyFiveMinutesAgo,
      },
    ]);

    await db.insert(availabilityLogs).values([
      {
        organizationId: org!.id,
        outletId: highway.id,
        fuelCode: "petrol",
        previousState: null,
        newState: "available",
        updatedByUserId: suresh.id,
        updateSource: "owner_portal",
        note: "All MS nozzles operational",
        createdAt: tenMinutesAgo,
      },
      {
        organizationId: org!.id,
        outletId: city.id,
        fuelCode: "diesel",
        previousState: "available",
        newState: "limited",
        updatedByUserId: vikram.id,
        updateSource: "attendant_app",
        note: "Tanker scheduled at 6:00 pm",
        createdAt: thirtyFiveMinutesAgo,
      },
    ]);

    await db.insert(saarthiSyncLogs).values([
      {
        organizationId: org!.id,
        outletId: highway.id,
        syncType: "availability_update",
        eligible: true,
        payloadSnapshot: {
          outlet_id: highway.id,
          public_name: highway.name,
          saarthi_visibility_eligibility: true,
        },
        status: "delivered",
      },
      {
        organizationId: org!.id,
        outletId: city.id,
        syncType: "availability_update",
        eligible: false,
        payloadSnapshot: {
          outlet_id: city.id,
          public_name: city.name,
          saarthi_visibility_eligibility: false,
        },
        status: "skipped",
      },
    ]);
  }

  const [existingSub] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, org!.id))
    .limit(1);

  if (!existingSub) {
    const periodStart = new Date();
    const periodEnd = new Date(periodStart.getTime() + 30 * 24 * 60 * 60 * 1000);
    const prevStart = new Date(periodStart.getTime() - 30 * 24 * 60 * 60 * 1000);

    const breakdown = calculateInvoiceBreakdown({
      outletCount: 2,
      applyFoundingDiscount: true,
      buyerStateCode: "06",
    });

    const [sub] = await db
      .insert(subscriptions)
      .values({
        organizationId: org!.id,
        planCode: "founding_100",
        status: "active",
        outletQuantity: 2,
        unitPricePaise: 149900,
        foundingDiscountCyclesRemaining: 11,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        gatewayProvider: "mock",
        gatewaySubscriptionId: "mock_sub_arjun_demo",
      })
      .returning();

    const year = periodStart.getUTCFullYear();
    await db.insert(invoices).values([
      {
        organizationId: org!.id,
        subscriptionId: sub!.id,
        invoiceNumber: `VX-INV-${year}-0001`,
        billingPeriodStart: prevStart,
        billingPeriodEnd: periodStart,
        outletCount: 2,
        subtotalPaise: breakdown.subtotalPaise,
        discountPaise: breakdown.discountPaise,
        taxablePaise: breakdown.taxablePaise,
        cgstPaise: breakdown.cgstPaise,
        sgstPaise: breakdown.sgstPaise,
        igstPaise: breakdown.igstPaise,
        totalPaise: breakdown.totalPaise,
        currency: "INR",
        couponCode: FOUNDING_COUPON_CODE,
        status: "paid",
        dueAt: periodStart,
        paidAt: prevStart,
        lineItemsJson: breakdown.lineItems,
      },
      {
        organizationId: org!.id,
        subscriptionId: sub!.id,
        invoiceNumber: `VX-INV-${year}-0002`,
        billingPeriodStart: periodStart,
        billingPeriodEnd: periodEnd,
        outletCount: 2,
        subtotalPaise: breakdown.subtotalPaise,
        discountPaise: breakdown.discountPaise,
        taxablePaise: breakdown.taxablePaise,
        cgstPaise: breakdown.cgstPaise,
        sgstPaise: breakdown.sgstPaise,
        igstPaise: breakdown.igstPaise,
        totalPaise: breakdown.totalPaise,
        currency: "INR",
        couponCode: FOUNDING_COUPON_CODE,
        status: "issued",
        dueAt: new Date(periodStart.getTime() + INVOICE_DUE_WINDOW_MS),
        paidAt: null,
        lineItemsJson: breakdown.lineItems,
      },
    ]);
  }

  const seedNow = new Date();
  await db
    .insert(foundingOfferClaims)
    .values({
      organizationId: org!.id,
      status: "paid",
      heldInvoiceId: null,
      heldUntil: null,
      claimedAt: seedNow,
      paidAt: seedNow,
    })
    .onConflictDoNothing({ target: foundingOfferClaims.organizationId });

  await db
    .insert(foundingOfferPool)
    .values({
      id: 1,
      maxPlaces: FOUNDING_MAX_PLACES,
      heldCount: 0,
      paidCount: 1,
      updatedAt: seedNow,
    })
    .onConflictDoNothing({ target: foundingOfferPool.id });
}

if (require.main === module) {
  runSeed()
    .then(async () => {
      console.log("[seed] VX-Petrol-Partner demo data seeded successfully.");
      await closeDbPool();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("[seed] Failed:", err);
      await closeDbPool();
      process.exit(1);
    });
}
