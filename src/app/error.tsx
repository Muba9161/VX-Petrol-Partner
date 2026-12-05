"use client";

import { InfoPage } from "@/components/ui/InfoPage";
import { ErrorState } from "@/components/ui/States";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <InfoPage kicker="Something went wrong" title="This screen could not load.">
      <ErrorState text="An unexpected error stopped this screen. Your data is safe. Try again, or go back to the website." onRetry={reset} />
    </InfoPage>
  );
}
