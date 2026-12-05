"use client";

import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import type { AuthMode } from "./AuthDialog";
import { useWebsiteActions } from "./WebsiteProvider";

/** Opens the sign-in / create-account dialog. A client island inside server-rendered sections. */
export function AuthButton({ mode, variant = "ghost", children }: {
  mode: AuthMode; variant?: ComponentProps<typeof Button>["variant"]; children: ReactNode;
}) {
  const { openAuth } = useWebsiteActions();
  return <Button variant={variant} onClick={() => openAuth(mode)}>{children}</Button>;
}

export function ReplayIntroButton() {
  const { replayIntro } = useWebsiteActions();
  return <button type="button" className="flink" onClick={replayIntro}>Replay intro</button>;
}
