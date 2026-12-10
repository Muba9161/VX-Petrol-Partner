import type { AuthContext } from "@/server/auth/auth.types";
import { requireSystemRole } from "@/server/auth/guards";
import { queryOrganizationsDirectory, queryOutletsDirectory } from "./admin.repository";
import type { AdminDirectoryQuery } from "./admin.validation";

export async function listAdminOrganizations(ctx: AuthContext, query: AdminDirectoryQuery) {
  requireSystemRole(ctx, ["VORLDX_ADMIN", "COMPLIANCE_REVIEWER"]);
  return queryOrganizationsDirectory(query);
}

export async function listAdminOutlets(ctx: AuthContext, query: AdminDirectoryQuery) {
  requireSystemRole(ctx, ["VORLDX_ADMIN", "COMPLIANCE_REVIEWER"]);
  return queryOutletsDirectory(query);
}
