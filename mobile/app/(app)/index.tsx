import { Redirect } from "expo-router";
import { useAuth } from "@/features/auth/AuthProvider";
import { can } from "@/features/auth/permissions";

/** Entry point of the signed-in app: the fingerprint offer, else the first screen the role can use. */
export default function SignedInEntry() {
  const { offerPending, session } = useAuth();

  if (offerPending) return <Redirect href="/fingerprint" />;
  if (can(session, "availability:update")) return <Redirect href="/availability" />;
  if (can(session, "checklists:read")) return <Redirect href="/checklist" />;
  if (can(session, "attendance:self")) return <Redirect href="/attendance" />;
  return <Redirect href="/account" />;
}
