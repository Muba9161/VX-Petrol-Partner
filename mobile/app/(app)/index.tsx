import { Redirect } from "expo-router";
import { AccountScreen } from "@/features/account/screens/AccountScreen";
import { useAuth } from "@/features/auth/AuthProvider";

export default function SignedInHome() {
  const { offerPending } = useAuth();
  if (offerPending) return <Redirect href="/fingerprint" />;
  return <AccountScreen />;
}
