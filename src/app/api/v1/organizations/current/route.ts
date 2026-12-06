import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import {
  createOrganizationForUser,
  getCurrentOrganization,
  updateCurrentOrganization,
} from "@/server/organizations/organization.service";
import {
  createOrganizationSchema,
  updateOrganizationSchema,
} from "@/server/organizations/organization.validation";

export async function GET(req: Request) {
  try {
    const ctx = await requireSession(req);
    const org = getCurrentOrganization(ctx);
    return ok(org);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSession(req);
    const body = parseWithSchema(createOrganizationSchema, await parseJsonBody(req));
    const org = await createOrganizationForUser(ctx, body, {
      ipAddress: getClientIp(req),
    });
    return ok(org, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireSession(req);
    const body = parseWithSchema(updateOrganizationSchema, await parseJsonBody(req));
    const org = await updateCurrentOrganization(ctx, body, {
      ipAddress: getClientIp(req),
    });
    return ok(org);
  } catch (err) {
    return handleApiError(err);
  }
}
