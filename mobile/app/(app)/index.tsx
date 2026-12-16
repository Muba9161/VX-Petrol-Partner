import { AccountScreen } from "@/features/account/screens/AccountScreen";
import { AttendanceScreen } from "@/features/attendant/screens/AttendanceScreen";
import { AvailabilityScreen } from "@/features/attendant/screens/AvailabilityScreen";
import { ChecklistScreen } from "@/features/attendant/screens/ChecklistScreen";
import { useAuth } from "@/features/auth/AuthProvider";
import { homeTab } from "@/features/auth/home-route";
import { FingerprintOfferScreen } from "@/features/auth/screens/FingerprintOfferScreen";
import { OverviewScreen } from "@/features/overview/screens/OverviewScreen";

const HOME_SCREENS = {
  overview: OverviewScreen,
  availability: AvailabilityScreen,
  checklist: ChecklistScreen,
  attendance: AttendanceScreen,
  account: AccountScreen,
} as const;

/**
 * The first screen after signing in. It shows the screen directly rather than redirecting, because
 * a redirect right after sign-in did not run and left a blank screen. The fingerprint offer shows
 * here until the person answers it.
 */
export default function SignedInHome() {
  const { offerPending, session } = useAuth();
  if (offerPending) return <FingerprintOfferScreen />;

  const Home = HOME_SCREENS[homeTab(session)];
  return <Home />;
}
