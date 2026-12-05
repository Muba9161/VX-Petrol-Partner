/** Two or three ambient glows behind glass areas. Accent and teal only, opacity <= .28. */
export function Orbs({ variant = "page" }: { variant?: "page" | "phone" }) {
  const small = variant === "phone";
  return (
    <div className="atmos" aria-hidden="true">
      <div className="orb" style={{ width: small ? 300 : 560, height: small ? 300 : 560, left: small ? -120 : -160, top: small ? -90 : -140, background: "var(--orb1)", opacity: 0.22 }} />
      <div className="orb" style={{ width: small ? 320 : 620, height: small ? 320 : 620, right: small ? -140 : -200, top: small ? 420 : 380, background: "var(--orb2)", opacity: 0.18, animationDelay: "-9s" }} />
    </div>
  );
}
