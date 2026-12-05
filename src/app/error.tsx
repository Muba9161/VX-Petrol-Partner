"use client";

import { useEffect } from "react";
import { InfoPage } from "@/components/ui/InfoPage";
import { ErrorState } from "@/components/ui/States";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Keep the cause visible to developers; the screen itself shows only a plain message.
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <InfoPage kicker="Something went wrong" title="This screen could not load.">
      <ErrorState text="An unexpected error stopped this screen. Your data is safe. Try again, or go back to the website." onRetry={reset} />
    </InfoPage>
  );
}
