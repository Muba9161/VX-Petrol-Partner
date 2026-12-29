import type { ReactNode } from "react";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { Button } from "./Button";

/** Loading: skeleton bars with a slow opacity pulse. */
export function Skeleton({ rows = 3, height = 64 }: { rows?: number; height?: number }) {
  return (
    <div className="stack g12" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skel" style={{ height, animationDelay: `${i * 0.12}s` }} />)}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="stack g20" role="status" aria-label="Loading">
      <div className="skel" style={{ height: 96, width: "60%" }} />
      <div className="bento">
        <div className="skel span-3" style={{ height: 280, borderRadius: "var(--r-tile)" }} />
        <div className="skel span-3" style={{ height: 280, borderRadius: "var(--r-tile)" }} />
        <div className="skel span-6" style={{ height: 200, borderRadius: "var(--r-tile)" }} />
      </div>
    </div>
  );
}

/** Empty: kicker, one-line explanation, one primary action. */
export function EmptyState({ kicker = "Nothing here", text, action, icon = "info" }: {
  kicker?: string; text: string; action?: ReactNode; icon?: IconName;
}) {
  return (
    <div className="state">
      <span className="ibox"><Icon name={icon} size={22} /></span>
      <span className="kicker">{kicker}</span>
      <p className="lead lead-sm" style={{ maxWidth: 360 }}>{text}</p>
      {action}
    </div>
  );
}

/** Error: red chip, plain explanation, ghost "Try again". */
export function ErrorState({ text = "Something went wrong while loading this screen.", onRetry }: { text?: string; onRetry?: () => void }) {
  return (
    <div className="state" role="alert">
      <span className="chip chip-r"><Icon name="alert" size={14} />Error</span>
      <p className="lead lead-sm" style={{ maxWidth: 380 }}>{text}</p>
      {onRetry ? <Button icon="refresh" onClick={onRetry}>Try again</Button> : null}
    </div>
  );
}

/** Permission denied: slate chip with a lock, plus who to ask. */
export function PermissionState({ who = "your outlet owner" }: { who?: string }) {
  return (
    <div className="state" role="status">
      <span className="chip chip-s"><Icon name="lock" size={14} />No access</span>
      <p className="lead lead-sm" style={{ maxWidth: 380 }}>You do not have access to this section. Ask {who} to change your role.</p>
    </div>
  );
}
