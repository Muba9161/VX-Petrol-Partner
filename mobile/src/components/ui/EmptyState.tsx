import { StateMessage } from "./StateMessage";

interface EmptyStateProps {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState(props: EmptyStateProps) {
  return <StateMessage kicker="Nothing here yet" tone="neutral" {...props} />;
}
