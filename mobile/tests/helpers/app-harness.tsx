import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "@/components/ui";
import { AuthProvider } from "@/features/auth/AuthProvider";
import type { MembershipRole } from "@/features/auth/roles";
import { ActiveOutletProvider } from "@/features/outlets/ActiveOutletProvider";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { makeService, OWNER_RESPONSE } from "./fake-auth";

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** Renders a signed-in screen with the same providers the real app wraps around it. */
export async function renderSignedIn(
  ui: ReactElement,
  options: { role?: MembershipRole; offerFingerprint?: boolean } = {},
) {
  const harness = makeService();
  harness.storage.isOfferDeclined.mockResolvedValue(!options.offerFingerprint);
  harness.storage.getSessionToken.mockResolvedValue("saved-token");
  harness.api.me.mockResolvedValue({
    ...OWNER_RESPONSE,
    memberships: [{ ...OWNER_RESPONSE.memberships[0]!, role: options.role ?? "Fuel attendant" }],
  });

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } },
  });

  const view = await render(
    <SafeAreaProvider initialMetrics={SAFE_AREA}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider service={harness.service}>
              <ActiveOutletProvider>{ui}</ActiveOutletProvider>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
  return { view, queryClient, harness };
}
