import { StateMessage } from "./StateMessage";

interface PermissionStateProps {
  /** Who can grant access, for example "your outlet manager". */
  askWho: string;
}

export function PermissionState({ askWho }: PermissionStateProps) {
  return (
    <StateMessage
      kicker="No access"
      tone="neutral"
      title="Your role can't open this"
      message={`Ask ${askWho} if you need access.`}
    />
  );
}
