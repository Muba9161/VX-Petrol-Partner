import { StateMessage } from "./StateMessage";

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  title?: string;
}

export function ErrorState({ message, onRetry, title = "Something went wrong" }: ErrorStateProps) {
  return (
    <StateMessage
      kicker="Error"
      tone="error"
      title={title}
      message={message}
      actionLabel={onRetry ? "Try again" : undefined}
      onAction={onRetry}
      actionVariant="ghost"
    />
  );
}
