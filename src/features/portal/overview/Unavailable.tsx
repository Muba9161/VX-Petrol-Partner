import { EmptyState } from "@/components/ui/States";

/** A card with nothing to show: the server refused this person, or did not answer. */
export const Unavailable = () => (
  <EmptyState kicker="Not available" text="Your role may not include this, or it could not be loaded." />
);
