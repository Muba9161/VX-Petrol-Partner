import { useCallback, useState } from "react";
import { Splash } from "@/components/ui";
import { useAuth } from "./AuthProvider";

/**
 * Plays the opening animation once per launch, on top of the app. The app underneath keeps
 * starting up, and the splash only fades out after the saved session has been checked, so the
 * person never sees the sign-in form flash by.
 */
export function StartupSplash() {
  const { status } = useAuth();
  const [done, setDone] = useState(false);
  const finish = useCallback(() => setDone(true), []);

  if (done) return null;
  return <Splash ready={status !== "booting"} onDone={finish} />;
}
