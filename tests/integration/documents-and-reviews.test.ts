import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { DocumentStatus, EntityType, ReviewDecision, SystemRole, VerificationStatus } from "@/db/schema/enums";
import type { ChecklistRuleItem } from "@/server/documents/checklist.rules";
import { resetServerEnvCache } from "@/server/config/env";
import type { MismatchFlag } from "@/server/integrations/verification.types";
import { setS3StorageAdapter } from "@/server/lib/s3";

interface MemUser {
  id: string;
  name: string;
  email: string | null;
  mobile: string;
  passwordHash: string | null;
  systemRole: SystemRole;
  emailVerifiedAt: Date | null;
  mobileVerifiedAt: Date | null;
  status: "active" | "suspended";
  createdAt: Date;
  updatedAt: Date;
}
interface MemOrg {
  id: string;
  ownerUserId: string;
  name: string;
  status: "active" | "suspended";
  foundingOfferClaimed: boolean;
  createdAt: Date;
  updatedAt: Date;
}
interface MemEntity {
  id: string;
  organizationId: string;
  legalName: string;
  entityType: EntityType;
  panEncrypted: string;
  panMasked: string;
  panHash: string;
  gstin: string | null;
  createdAt: Date;
  updatedAt: Date;
}
interface MemOutlet {
  id: string;
  organizationId: string;
  businessEntityId: string;
  name: string;
  label: string;
  omcBrand: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  hours: string;
  fuels: ("petrol" | "diesel" | "cng")[];
  facilities: string[];
  isOpen: boolean;
  saarthiVisibilityEnabled: boolean;
  verificationStatus: VerificationStatus;
  createdAt: Date;
  updatedAt: Date;
}
interface MemDoc {
  id: string;
  organizationId: string;
  businessEntityId: string;
  outletId: string;
  docCode: string;
  title: string;
  category: string;
  requirementLevel: "mandatory" | "conditional" | "optional";
  status: DocumentStatus;
  needsReviewer: boolean;
  activeVersionId: string | null;
  expiresAt: Date | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}
interface MemVersion {
  id: string;
  documentId: string;
  organizationId: string;
  versionNumber: number;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  byteSize: number;
  sha256Checksum: string;
  uploadedByUserId: string;
  ocrExtractedJson: Record<string, unknown> | null;
  ocrConfidence: number | null;
  providerVerificationJson: Record<string, unknown> | null;
  mismatchFlags: MismatchFlag[];
  createdAt: Date;
}
interface MemReview {
  id: string;
  documentId: string;
  versionId: string;
  organizationId: string;
  reviewerUserId: string;
  decision: ReviewDecision;
  notes: string | null;
  createdAt: Date;
}

const mem = {
  users: [] as MemUser[],
  orgs: [] as MemOrg[],
  entities: [] as MemEntity[],
  outlets: [] as MemOutlet[],
  memberships: [] as {
    id: string;
    organizationId: string;
    userId: string;
    outletId: string | null;
    role: "Owner" | "General manager" | "Outlet manager" | "Supervisor" | "Fuel attendant" | "HR" | "Accountant";
    status: "invited" | "active" | "deactivated";
    createdAt: Date;
    updatedAt: Date;
  }[],
  sessions: [] as {
    id: string;
    userId: string;
    tokenJti: string;
    expiresAt: Date;
    revokedAt: Date | null;
    userAgent: string | null;
    ipAddress: string | null;
    createdAt: Date;
  }[],
  docs: [] as MemDoc[],
  versions: [] as MemVersion[],
  reviews: [] as MemReview[],
  auditLogs: [] as Record<string, unknown>[],
  sessionCache: new Map<string, { userId: string; status: "active" | "revoked" }>(),
  s3Objects: new Map<string, Buffer>(),
};

vi.mock("@/server/audit/audit.service", () => ({
  recordAudit: vi.fn(async (input: Record<string, unknown>) => {
    mem.auditLogs.push(input);
  }),
}));

vi.mock("@/server/redis/session.cache", () => ({
  cacheActiveSession: vi.fn(async (jti: string, userId: string) => {
    mem.sessionCache.set(jti, { userId, status: "active" });
  }),
  getCachedSession: vi.fn(async (jti: string) => mem.sessionCache.get(jti) ?? null),
  markSessionRevokedInCache: vi.fn(async (jti: string, userId: string) => {
    mem.sessionCache.set(jti, { userId, status: "revoked" });
  }),
}));

// Sign-in rate limits are covered in auth-rate-limits.test.ts; every attempt here is the first.
vi.mock("@/server/redis/client", () => ({
  getRedis: () => ({ incr: async () => 1, expire: async () => 1, del: async () => 1, decr: async () => 0 }),
}));

vi.mock("@/server/auth/auth.repository", () => ({
  findUserByEmail: vi.fn(async (email: string) =>
    mem.users.find((u) => u.email?.toLowerCase() === email.toLowerCase()) ?? null,
  ),
  findUserByMobile: vi.fn(async (mobile: string) =>
    mem.users.find((u) => u.mobile === mobile) ?? null,
  ),
  findUserById: vi.fn(async (id: string) =>
    mem.users.find((u) => u.id === id) ?? null,
  ),
  createOwnerAccountTx: vi.fn(async (params: {
    name: string;
    email: string;
    mobile: string;
    passwordHash: string;
    organizationName: string;
  }) => {
    const now = new Date();
    const user: MemUser = {
      id: crypto.randomUUID(),
      name: params.name,
      email: params.email,
      mobile: params.mobile,
      passwordHash: params.passwordHash,
      systemRole: "USER",
      emailVerifiedAt: null,
      mobileVerifiedAt: null,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    const org: MemOrg = {
      id: crypto.randomUUID(),
      ownerUserId: user.id,
      name: params.organizationName,
      status: "active",
      foundingOfferClaimed: false,
      createdAt: now,
      updatedAt: now,
    };
    const membership = {
      id: crypto.randomUUID(),
      organizationId: org.id,
      userId: user.id,
      outletId: null,
      role: "Owner" as const,
      status: "active" as const,
      createdAt: now,
      updatedAt: now,
    };
    mem.users.push(user);
    mem.orgs.push(org);
    mem.memberships.push(membership);
    return { user, organization: org, membership };
  }),
  insertSession: vi.fn(async (params: {
    userId: string;
    tokenJti: string;
    expiresAt: Date;
    userAgent: string | null;
    ipAddress: string | null;
  }) => {
    const s = { id: crypto.randomUUID(), ...params, revokedAt: null, createdAt: new Date() };
    mem.sessions.push(s);
    return s;
  }),
  findSessionByJti: vi.fn(async (jti: string) =>
    mem.sessions.find((s) => s.tokenJti === jti) ?? null,
  ),
  revokeSessionByJti: vi.fn(async () => null),
  revokeAllUserSessions: vi.fn(async () => []),
  updateUserPassword: vi.fn(async () => undefined),
  loadUserTenantContext: vi.fn(async (userId: string) => {
    const memberships = mem.memberships.filter(
      (m) => m.userId === userId && m.status === "active",
    );
    if (memberships.length === 0) {
      const org = mem.orgs.find((o) => o.ownerUserId === userId) ?? null;
      return { organization: org, memberships: [] };
    }
    const orgId = memberships[0]!.organizationId;
    const org = mem.orgs.find((o) => o.id === orgId) ?? null;
    return { organization: org, memberships: memberships.filter((m) => m.organizationId === orgId) };
  }),
  findInviteWithContextByHash: vi.fn(async () => null),
  acceptInviteTx: vi.fn(),
}));

vi.mock("@/server/entities/entity.repository", () => ({
  listBusinessEntitiesByOrg: vi.fn(async (orgId: string) =>
    mem.entities.filter((e) => e.organizationId === orgId),
  ),
  findBusinessEntityInOrg: vi.fn(async (orgId: string, entityId: string) =>
    mem.entities.find((e) => e.id === entityId && e.organizationId === orgId) ?? null,
  ),
  findBusinessEntityByPanHash: vi.fn(async (orgId: string, panHash: string) =>
    mem.entities.find((e) => e.organizationId === orgId && e.panHash === panHash) ?? null,
  ),
  insertBusinessEntity: vi.fn(async (params: Omit<MemEntity, "id" | "createdAt" | "updatedAt">) => {
    const now = new Date();
    const row: MemEntity = { id: crypto.randomUUID(), ...params, createdAt: now, updatedAt: now };
    mem.entities.push(row);
    return row;
  }),
  updateBusinessEntityInOrg: vi.fn(async () => null),
}));

vi.mock("@/server/outlets/outlet.repository", () => ({
  listOutletsByOrg: vi.fn(async (orgId: string) =>
    mem.outlets.filter((o) => o.organizationId === orgId),
  ),
  listOutletsByEntityInOrg: vi.fn(async (orgId: string, entityId: string) =>
    mem.outlets.filter((o) => o.organizationId === orgId && o.businessEntityId === entityId),
  ),
  findOutletById: vi.fn(async (outletId: string) =>
    mem.outlets.find((o) => o.id === outletId) ?? null,
  ),
  findOutletByLabelInOrg: vi.fn(async (orgId: string, label: string) =>
    mem.outlets.find(
      (o) => o.organizationId === orgId && o.label.toLowerCase() === label.toLowerCase(),
    ) ?? null,
  ),
  insertOutlet: vi.fn(async (params: Omit<MemOutlet, "id" | "saarthiVisibilityEnabled" | "verificationStatus" | "createdAt" | "updatedAt">) => {
    const now = new Date();
    const row: MemOutlet = {
      id: crypto.randomUUID(),
      ...params,
      saarthiVisibilityEnabled: false,
      verificationStatus: "unverified",
      createdAt: now,
      updatedAt: now,
    };
    mem.outlets.push(row);
    return row;
  }),
  updateOutletInOrg: vi.fn(async () => null),
}));

function recomputeMemOutletStatus(outletId: string): VerificationStatus {
  const outlet = mem.outlets.find((o) => o.id === outletId)!;
  const mandatory = mem.docs.filter(
    (d) => d.outletId === outletId && d.requirementLevel === "mandatory",
  );
  let next: VerificationStatus = "unverified";
  if (mandatory.length > 0) {
    if (mandatory.some((d) => d.status === "rejected" || d.status === "expired")) {
      next = "action_required";
    } else if (mandatory.every((d) => d.status === "verified")) {
      next = "verified";
    } else if (mandatory.some((d) => d.status !== "missing")) {
      next = "in_review";
    }
  }
  outlet.verificationStatus = next;
  return next;
}

vi.mock("@/server/documents/document.repository", () => ({
  syncOutletDocumentsTx: vi.fn(async (params: {
    organizationId: string;
    businessEntityId: string;
    outletId: string;
    rules: ChecklistRuleItem[];
  }) => {
    const now = new Date();
    for (const rule of params.rules) {
      const existing = mem.docs.find(
        (d) => d.outletId === params.outletId && d.docCode === rule.docCode,
      );
      if (existing) {
        existing.title = rule.title;
        existing.requirementLevel = rule.requirementLevel;
        existing.needsReviewer = rule.needsReviewer;
      } else {
        mem.docs.push({
          id: crypto.randomUUID(),
          organizationId: params.organizationId,
          businessEntityId: params.businessEntityId,
          outletId: params.outletId,
          docCode: rule.docCode,
          title: rule.title,
          category: rule.category,
          requirementLevel: rule.requirementLevel,
          status: "missing",
          needsReviewer: rule.needsReviewer,
          activeVersionId: null,
          expiresAt: null,
          rejectionReason: null,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  }),
  recomputeOutletVerificationStatus: vi.fn(async (outletId: string) =>
    recomputeMemOutletStatus(outletId),
  ),
  listOutletDocumentsByOutlet: vi.fn(async (orgId: string, outletId: string) => {
    const docs = mem.docs.filter((d) => d.organizationId === orgId && d.outletId === outletId);
    const versionsById = new Map<string, MemVersion>();
    const countsByDocId = new Map<string, number>();
    for (const d of docs) {
      const docVers = mem.versions.filter((v) => v.documentId === d.id);
      countsByDocId.set(d.id, docVers.length);
      if (d.activeVersionId) {
        const active = docVers.find((v) => v.id === d.activeVersionId);
        if (active) versionsById.set(active.id, active);
      }
    }
    return { docs, versionsById, countsByDocId };
  }),
  findOutletDocumentContextById: vi.fn(async (docId: string) => {
    const doc = mem.docs.find((d) => d.id === docId);
    if (!doc) return null;
    const outlet = mem.outlets.find((o) => o.id === doc.outletId)!;
    const entity = mem.entities.find((e) => e.id === doc.businessEntityId)!;
    return { doc, outlet, entity };
  }),
  listVersionsAndReviewsForDoc: vi.fn(async (docId: string, orgId: string) => ({
    versions: mem.versions
      .filter((v) => v.documentId === docId && v.organizationId === orgId)
      .sort((a, b) => b.versionNumber - a.versionNumber),
    reviews: mem.reviews
      .filter((r) => r.documentId === docId && r.organizationId === orgId)
      .map((review) => ({
        review,
        reviewerName: mem.users.find((u) => u.id === review.reviewerUserId)?.name ?? "Reviewer",
      })),
  })),
  getNextVersionNumber: vi.fn(async (docId: string) => {
    const maxVer = mem.versions
      .filter((v) => v.documentId === docId)
      .reduce((m, v) => Math.max(m, v.versionNumber), 0);
    return maxVer + 1;
  }),
  createDocumentVersionTx: vi.fn(async (params: {
    documentId: string;
    organizationId: string;
    outletId: string;
    storageKey: string;
    originalFilename: string;
    mimeType: string;
    byteSize: number;
    sha256Checksum: string;
    uploadedByUserId: string;
    expiresAt: Date | null;
  }) => {
    const maxVer = mem.versions
      .filter((v) => v.documentId === params.documentId)
      .reduce((m, v) => Math.max(m, v.versionNumber), 0);
    const version: MemVersion = {
      id: crypto.randomUUID(),
      documentId: params.documentId,
      organizationId: params.organizationId,
      versionNumber: maxVer + 1,
      storageKey: params.storageKey,
      originalFilename: params.originalFilename,
      mimeType: params.mimeType,
      byteSize: params.byteSize,
      sha256Checksum: params.sha256Checksum,
      uploadedByUserId: params.uploadedByUserId,
      ocrExtractedJson: null,
      ocrConfidence: null,
      providerVerificationJson: null,
      mismatchFlags: [],
      createdAt: new Date(),
    };
    mem.versions.push(version);
    const doc = mem.docs.find((d) => d.id === params.documentId)!;
    doc.activeVersionId = version.id;
    doc.status = "processing";
    doc.rejectionReason = null;
    if (params.expiresAt !== null) doc.expiresAt = params.expiresAt;
    const outletVerificationStatus = recomputeMemOutletStatus(params.outletId);
    return { version, doc, outletVerificationStatus };
  }),
  persistVerificationResultTx: vi.fn(async (params: {
    documentId: string;
    organizationId: string;
    outletId: string;
    versionId: string;
    nextStatus: DocumentStatus;
    ocrExtractedJson: Record<string, unknown>;
    ocrConfidence: number;
    providerVerificationJson: Record<string, unknown>;
    mismatchFlags: MismatchFlag[];
    extractedExpiryDate: Date | null;
  }) => {
    const version = mem.versions.find((v) => v.id === params.versionId)!;
    version.ocrExtractedJson = params.ocrExtractedJson;
    version.ocrConfidence = params.ocrConfidence;
    version.providerVerificationJson = params.providerVerificationJson;
    version.mismatchFlags = params.mismatchFlags;

    const doc = mem.docs.find((d) => d.id === params.documentId)!;
    doc.status = params.nextStatus;
    const outletVerificationStatus = recomputeMemOutletStatus(params.outletId);
    return { doc, version, outletVerificationStatus };
  }),
  findVersionForDocument: vi.fn(async (versionId: string, documentId: string) =>
    mem.versions.find((v) => v.id === versionId && v.documentId === documentId) ?? null,
  ),
  findVersionByStorageKey: vi.fn(async (storageKey: string) =>
    mem.versions.find((v) => v.storageKey === storageKey) ?? null,
  ),
  queryAdminReviews: vi.fn(async ({ status, page, limit }: { status: string; page: number; limit: number }) => {
    const filtered = mem.docs.filter((d) =>
      status === "all" ? d.status !== "missing" : d.status === status,
    );
    return {
      rows: filtered.slice((page - 1) * limit, page * limit).map((doc) => {
        const outlet = mem.outlets.find((o) => o.id === doc.outletId)!;
        const org = mem.orgs.find((o) => o.id === doc.organizationId)!;
        const entity = mem.entities.find((e) => e.id === doc.businessEntityId)!;
        const version = doc.activeVersionId
          ? mem.versions.find((v) => v.id === doc.activeVersionId) ?? null
          : null;
        return {
          doc,
          outletName: outlet.name,
          outletCity: outlet.city,
          omcBrand: outlet.omcBrand,
          organizationName: org.name,
          entityLegalName: entity.legalName,
          entityType: entity.entityType,
          entityPanMasked: entity.panMasked,
          version,
        };
      }),
      total: filtered.length,
    };
  }),
  applyReviewerDecisionTx: vi.fn(async (params: {
    documentId: string;
    versionId: string;
    organizationId: string;
    outletId: string;
    reviewerUserId: string;
    decision: ReviewDecision;
    nextStatus: DocumentStatus;
    notes: string | null;
    expiresAt?: Date | null;
  }) => {
    const doc = mem.docs.find((d) => d.id === params.documentId)!;
    if (doc.activeVersionId !== params.versionId) {
      const { ConflictError } = await import("@/server/lib/http");
      throw new ConflictError("A newer version of this document was uploaded.");
    }
    const review: MemReview = {
      id: crypto.randomUUID(),
      documentId: params.documentId,
      versionId: params.versionId,
      organizationId: params.organizationId,
      reviewerUserId: params.reviewerUserId,
      decision: params.decision,
      notes: params.notes,
      createdAt: new Date(),
    };
    mem.reviews.push(review);
    doc.status = params.nextStatus;
    doc.rejectionReason =
      params.decision === "rejected" || params.decision === "resubmission_requested"
        ? params.notes
        : null;
    if (params.expiresAt !== undefined) doc.expiresAt = params.expiresAt;
    const outletVerificationStatus = recomputeMemOutletStatus(params.outletId);
    return { review, doc, outletVerificationStatus };
  }),
}));

vi.mock("@/server/availability/saarthi.service", () => ({
  recordSaarthiSyncForOutlet: async () => ({ eligible: false, payloadSnapshot: null }),
}));

vi.mock("@/server/availability/saarthi.cache", () => ({
  invalidateSaarthiCache: async () => undefined,
}));

import { POST as registerPost } from "@/app/api/v1/auth/register/route";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { POST as entitiesPost } from "@/app/api/v1/entities/route";
import { POST as outletsPost } from "@/app/api/v1/outlets/route";
import { GET as outletDocsGet } from "@/app/api/v1/outlets/[outletId]/documents/route";
import { GET as outletDocDetailGet } from "@/app/api/v1/outlets/[outletId]/documents/[docId]/route";
import { POST as uploadUrlPost } from "@/app/api/v1/outlets/[outletId]/documents/[docId]/upload-url/route";
import { POST as confirmUploadPost } from "@/app/api/v1/outlets/[outletId]/documents/[docId]/confirm-upload/route";
import { GET as downloadUrlGet } from "@/app/api/v1/documents/[docId]/download-url/route";
import { GET as adminReviewsGet } from "@/app/api/v1/admin/reviews/route";
import { POST as adminReviewDecidePost } from "@/app/api/v1/admin/reviews/[docId]/decide/route";

function extractCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") ?? "";
  const match = /pp_session=([^;]+)/.exec(raw);
  if (!match) throw new Error("Missing pp_session cookie");
  return `pp_session=${match[1]}`;
}

function jsonReq(url: string, method: string, body?: unknown, cookie?: string): Request {
  return new Request(url, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

const VALID_PDF_BYTES = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n",
  "utf8",
);

beforeAll(() => {
  process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test_db";
  process.env.REDIS_URL = "redis://localhost:6379";
  process.env.JWT_SECRET = "test-jwt-secret-must-be-at-least-32-chars-long";
  process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
  resetServerEnvCache();

  setS3StorageAdapter({
    async createPresignedUploadUrl({ key }) {
      return { uploadUrl: `https://s3.mock.local/put/${encodeURIComponent(key)}`, key };
    },
    async createPresignedDownloadUrl({ key }) {
      return `https://s3.mock.local/get/${encodeURIComponent(key)}?X-Amz-Expires=60`;
    },
    async readObjectBytes({ key }) {
      const buf = mem.s3Objects.get(key);
      if (!buf) throw new Error("NotFound");
      return buf;
    },
    async deleteObject({ key }) {
      mem.s3Objects.delete(key);
    },
  });
});

beforeEach(() => {
  mem.users.length = 0;
  mem.orgs.length = 0;
  mem.entities.length = 0;
  mem.outlets.length = 0;
  mem.memberships.length = 0;
  mem.sessions.length = 0;
  mem.docs.length = 0;
  mem.versions.length = 0;
  mem.reviews.length = 0;
  mem.auditLogs.length = 0;
  mem.sessionCache.clear();
  mem.s3Objects.clear();
});

describe("Phase 2 Document Upload, Versioning, Isolation & Admin Review Queue", () => {
  it("handles S3 presigned upload, immutable v1->v2 versioning, cross-tenant blocks, download audits, and reviewer RBAC", async () => {
    const regA = await registerPost(
      jsonReq("http://localhost/api/v1/auth/register", "POST", {
        name: "Owner A",
        email: "ownera@example.in",
        mobile: "9811011111",
        password: "Password@123",
        termsAccepted: true,
      }),
    );
    const cookieA = extractCookie(regA);

    const regB = await registerPost(
      jsonReq("http://localhost/api/v1/auth/register", "POST", {
        name: "Owner B",
        email: "ownerb@example.in",
        mobile: "9822022222",
        password: "Password@123",
        termsAccepted: true,
      }),
    );
    const cookieB = extractCookie(regB);

    const entA = (
      await (
        await entitiesPost(
          jsonReq(
            "http://localhost/api/v1/entities",
            "POST",
            { legalName: "Alpha Fuels Pvt Ltd", entityType: "pvt_ltd", pan: "AABCA1111A" },
            cookieA,
          ),
        )
      ).json()
    ).data;

    const entB = (
      await (
        await entitiesPost(
          jsonReq(
            "http://localhost/api/v1/entities",
            "POST",
            { legalName: "Beta Fuels", entityType: "proprietorship", pan: "AABCB2222B" },
            cookieB,
          ),
        )
      ).json()
    ).data;

    const outletA = (
      await (
        await outletsPost(
          jsonReq(
            "http://localhost/api/v1/outlets",
            "POST",
            {
              businessEntityId: entA.id,
              name: "Alpha Station",
              label: "Alpha",
              omcBrand: "IOCL",
              address: "NH-48 Sector 37 Gurugram",
              city: "Gurugram",
              state: "Haryana",
              pincode: "122001",
              fuels: ["petrol", "diesel"],
            },
            cookieA,
          ),
        )
      ).json()
    ).data;

    const outletB = (
      await (
        await outletsPost(
          jsonReq(
            "http://localhost/api/v1/outlets",
            "POST",
            {
              businessEntityId: entB.id,
              name: "Beta Station",
              label: "Beta",
              omcBrand: "BPCL",
              address: "Baner Road Pune",
              city: "Pune",
              state: "Maharashtra",
              pincode: "411045",
              fuels: ["petrol"],
            },
            cookieB,
          ),
        )
      ).json()
    ).data;

    const docsA = (
      await (
        await outletDocsGet(
          jsonReq(`http://localhost/api/v1/outlets/${outletA.id}/documents`, "GET", undefined, cookieA),
          { params: Promise.resolve({ outletId: outletA.id }) },
        )
      ).json()
    ).data;

    const docsB = (
      await (
        await outletDocsGet(
          jsonReq(`http://localhost/api/v1/outlets/${outletB.id}/documents`, "GET", undefined, cookieB),
          { params: Promise.resolve({ outletId: outletB.id }) },
        )
      ).json()
    ).data;

    const pesoDocA = docsA.find((d: { docCode: string }) => d.docCode === "PESO_EXPLOSIVE_LICENCE");
    const panDocB = docsB.find((d: { docCode: string }) => d.docCode === "ENTITY_PAN");
    expect(pesoDocA).toBeDefined();
    expect(panDocB).toBeDefined();

    // 1. Request presigned upload URL for PESO (v1)
    const up1 = await uploadUrlPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/documents/${pesoDocA.id}/upload-url`,
        "POST",
        { filename: "peso-v1.pdf", mimeType: "application/pdf", byteSize: VALID_PDF_BYTES.length },
        cookieA,
      ),
      { params: Promise.resolve({ outletId: outletA.id, docId: pesoDocA.id }) },
    );
    expect(up1.status).toBe(200);
    const up1Data = (await up1.json()).data;
    expect(up1Data.storageKey).toContain(`tenants/${entA.organizationId}/outlets/${outletA.id}/docs/${pesoDocA.id}/v1-`);

    // Reject spoofed/polyglot file on confirm-upload AND verify object cleanup in S3
    mem.s3Objects.set(
      up1Data.storageKey,
      Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n<script>alert(1)</script>", "utf8"),
    );
    const spoofedConfirm = await confirmUploadPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/documents/${pesoDocA.id}/confirm-upload`,
        "POST",
        { storageKey: up1Data.storageKey, filename: "peso-v1.pdf", mimeType: "application/pdf" },
        cookieA,
      ),
      { params: Promise.resolve({ outletId: outletA.id, docId: pesoDocA.id }) },
    );
    expect(spoofedConfirm.status).toBe(400);
    expect(mem.s3Objects.has(up1Data.storageKey)).toBe(false);

    // Upload genuine PDF bytes and confirm -> v1 enters manual_review
    mem.s3Objects.set(up1Data.storageKey, VALID_PDF_BYTES);
    const confirm1 = await confirmUploadPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/documents/${pesoDocA.id}/confirm-upload`,
        "POST",
        {
          storageKey: up1Data.storageKey,
          filename: "peso-v1.pdf",
          mimeType: "application/pdf",
          expiresAt: "2027-12-01T00:00:00.000Z",
        },
        cookieA,
      ),
      { params: Promise.resolve({ outletId: outletA.id, docId: pesoDocA.id }) },
    );
    expect(confirm1.status).toBe(201);
    const confirm1Data = (await confirm1.json()).data;
    expect(confirm1Data.version.versionNumber).toBe(1);
    expect(confirm1Data.document.status).toBe("manual_review");
    expect(confirm1Data.document.outletVerificationStatus).toBe("in_review");

    // Replaying confirm-upload with the exact same storageKey must be rejected with 409 Conflict
    const replayConfirm = await confirmUploadPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/documents/${pesoDocA.id}/confirm-upload`,
        "POST",
        {
          storageKey: up1Data.storageKey,
          filename: "peso-v1.pdf",
          mimeType: "application/pdf",
        },
        cookieA,
      ),
      { params: Promise.resolve({ outletId: outletA.id, docId: pesoDocA.id }) },
    );
    expect(replayConfirm.status).toBe(409);

    // 2. Cross-tenant isolation: Tenant B cannot list, upload to, or download Tenant A's doc
    expect(
      (
        await outletDocsGet(
          jsonReq(`http://localhost/api/v1/outlets/${outletA.id}/documents`, "GET", undefined, cookieB),
          { params: Promise.resolve({ outletId: outletA.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await uploadUrlPost(
          jsonReq(
            `http://localhost/api/v1/outlets/${outletA.id}/documents/${pesoDocA.id}/upload-url`,
            "POST",
            { filename: "hack.pdf", mimeType: "application/pdf", byteSize: 100 },
            cookieB,
          ),
          { params: Promise.resolve({ outletId: outletA.id, docId: pesoDocA.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await downloadUrlGet(
          jsonReq(`http://localhost/api/v1/documents/${pesoDocA.id}/download-url`, "GET", undefined, cookieB),
          { params: Promise.resolve({ docId: pesoDocA.id }) },
        )
      ).status,
    ).toBe(404);

    // 3. Tenant A download-url succeeds & logs document.download audit entry
    const dlA = await downloadUrlGet(
      jsonReq(`http://localhost/api/v1/documents/${pesoDocA.id}/download-url`, "GET", undefined, cookieA),
      { params: Promise.resolve({ docId: pesoDocA.id }) },
    );
    expect(dlA.status).toBe(200);
    expect(mem.auditLogs.some((l) => l.action === "document.download" && l.resourceId === confirm1Data.version.id)).toBe(true);

    // 4. Admin review queue RBAC: 401 unauthenticated, 403 for Tenant A Owner, 200 for COMPLIANCE_REVIEWER
    expect(
      (await adminReviewsGet(jsonReq("http://localhost/api/v1/admin/reviews", "GET"))).status,
    ).toBe(401);
    expect(
      (await adminReviewsGet(jsonReq("http://localhost/api/v1/admin/reviews", "GET", undefined, cookieA))).status,
    ).toBe(403);
    expect(
      (
        await adminReviewDecidePost(
          jsonReq(
            `http://localhost/api/v1/admin/reviews/${pesoDocA.id}/decide`,
            "POST",
            { versionId: confirm1Data.version.id, decision: "approved" },
            cookieA,
          ),
          { params: Promise.resolve({ docId: pesoDocA.id }) },
        )
      ).status,
    ).toBe(403);

    // Create a Compliance Reviewer user and log in
    mem.users.push({
      id: crypto.randomUUID(),
      name: "Reviewer One",
      email: "reviewer@vorldx.in",
      mobile: "+919000000002",
      passwordHash: mem.users[0]!.passwordHash,
      systemRole: "COMPLIANCE_REVIEWER",
      emailVerifiedAt: new Date(),
      mobileVerifiedAt: new Date(),
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const revLogin = await loginPost(
      jsonReq("http://localhost/api/v1/auth/login", "POST", {
        identity: "reviewer@vorldx.in",
        password: "Password@123",
      }),
    );
    const reviewerCookie = extractCookie(revLogin);

    const queueRes = await adminReviewsGet(
      jsonReq("http://localhost/api/v1/admin/reviews?status=manual_review", "GET", undefined, reviewerCookie),
    );
    expect(queueRes.status).toBe(200);
    expect((await queueRes.json()).data.items).toHaveLength(1);

    // Reviewer rejects v1 -> outlet becomes action_required
    const rejectRes = await adminReviewDecidePost(
      jsonReq(
        `http://localhost/api/v1/admin/reviews/${pesoDocA.id}/decide`,
        "POST",
        { versionId: confirm1Data.version.id, decision: "rejected", notes: "Licence stamp is cropped." },
        reviewerCookie,
      ),
      { params: Promise.resolve({ docId: pesoDocA.id }) },
    );
    expect(rejectRes.status).toBe(200);
    const rejectData = (await rejectRes.json()).data;
    expect(rejectData.document.status).toBe("rejected");
    expect(rejectData.document.outletVerificationStatus).toBe("action_required");

    // 5. Resubmission creates immutable v2 without erasing v1 or prior review
    const up2Data = (
      await (
        await uploadUrlPost(
          jsonReq(
            `http://localhost/api/v1/outlets/${outletA.id}/documents/${pesoDocA.id}/upload-url`,
            "POST",
            { filename: "peso-v2.pdf", mimeType: "application/pdf", byteSize: VALID_PDF_BYTES.length },
            cookieA,
          ),
          { params: Promise.resolve({ outletId: outletA.id, docId: pesoDocA.id }) },
        )
      ).json()
    ).data;
    mem.s3Objects.set(up2Data.storageKey, VALID_PDF_BYTES);

    const confirm2 = await confirmUploadPost(
      jsonReq(
        `http://localhost/api/v1/outlets/${outletA.id}/documents/${pesoDocA.id}/confirm-upload`,
        "POST",
        { storageKey: up2Data.storageKey, filename: "peso-v2.pdf", mimeType: "application/pdf" },
        cookieA,
      ),
      { params: Promise.resolve({ outletId: outletA.id, docId: pesoDocA.id }) },
    );
    expect(confirm2.status).toBe(201);
    const confirm2Data = (await confirm2.json()).data;
    expect(confirm2Data.version.versionNumber).toBe(2);

    const detail = (
      await (
        await outletDocDetailGet(
          jsonReq(
            `http://localhost/api/v1/outlets/${outletA.id}/documents/${pesoDocA.id}`,
            "GET",
            undefined,
            cookieA,
          ),
          { params: Promise.resolve({ outletId: outletA.id, docId: pesoDocA.id }) },
        )
      ).json()
    ).data;
    expect(detail.versions).toHaveLength(2);
    expect(detail.versions.map((v: { versionNumber: number }) => v.versionNumber)).toEqual([2, 1]);
    expect(detail.reviews).toHaveLength(1);

    // Stale review concurrency check: approving with v1's versionId after v2 was uploaded must return 409 Conflict
    const staleRes = await adminReviewDecidePost(
      jsonReq(
        `http://localhost/api/v1/admin/reviews/${pesoDocA.id}/decide`,
        "POST",
        { versionId: confirm1Data.version.id, decision: "approved", notes: "Stale v1 approval attempt." },
        reviewerCookie,
      ),
      { params: Promise.resolve({ docId: pesoDocA.id }) },
    );
    expect(staleRes.status).toBe(409);

    // Approve v2 using matching active versionId
    const approveRes = await adminReviewDecidePost(
      jsonReq(
        `http://localhost/api/v1/admin/reviews/${pesoDocA.id}/decide`,
        "POST",
        { versionId: confirm2Data.version.id, decision: "approved", notes: "PESO Form XIV verified." },
        reviewerCookie,
      ),
      { params: Promise.resolve({ docId: pesoDocA.id }) },
    );
    expect(approveRes.status).toBe(200);
    expect((await approveRes.json()).data.document.status).toBe("verified");
  });
});
