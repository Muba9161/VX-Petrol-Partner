/** Two ambient glows behind glass areas. Accent and teal only, opacity <= .28. */
export function Orbs({ variant = "page" }: { variant?: "page" | "phone" }) {
  const phone = variant === "phone";
  return (
    <div className="atmos" aria-hidden="true">
      <div className={`orb bg-orb1 opacity-[.22] ${phone ? "size-[300px] -left-[120px] -top-[90px]" : "size-[560px] -left-[160px] -top-[140px]"}`} />
      <div className={`orb bg-orb2 opacity-[.18] [animation-delay:-9s] ${phone ? "size-[320px] -right-[140px] top-[420px]" : "size-[620px] -right-[200px] top-[380px]"}`} />
    </div>
  );
}
