/** Heading block at the top of each attendant screen. */
export function ScreenTitle({ title, lead, className = "" }: { title: string; lead: string; className?: string }) {
  return (
    <div className={`rise flex flex-col gap-1.5 ${className}`.trim()}>
      <h1 className="title-app">{title}</h1>
      <p className="lead text-ui">{lead}</p>
    </div>
  );
}
