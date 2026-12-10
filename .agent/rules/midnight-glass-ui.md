---
trigger: always_on
---

# Midnight Glass UI & India Content Rules

## Design System ("Midnight Glass")
- Follow `.claude/skills/vorldx-premium-design/SKILL.md` and `src/styles/tokens.css` across the public website, owner portal, VorldX admin panel, and attendant app.
- Use CSS tokens (`--bg`, `--glass`, `--glass2`, `--surface`, `--accent`, `--ok`, `--warn`, `--bad`, `--unk`, etc.) only — never invent a third brand hue or scatter raw hex colors in components.
- Both dark (`:root`) and light (`[data-theme="light"]`) themes must maintain contrast (4.5:1 body, 3:1 large text).
- Implement and reuse shared UI primitives (`Button`, `Chip`, `Modal`, `Switch`, `Tabs`, `Skeleton`, `EmptyState`, `ErrorState`, `PermissionState`) and clean up all timers on unmount.
- Respect `prefers-reduced-motion: reduce`, 44×44px minimum touch targets, semantic HTML (`<button>`, `<a href>`, `<label>`), and 360px mobile responsiveness without horizontal scroll.

## India-Only Content & Money Rules
- Store and calculate money in paise integers (`149900` base, `74950` Founding 100, `0.18` GST); format with `en-IN` grouping and show "+ GST".
- Mobile numbers use a fixed `+91` prefix and 10 digits starting with `6–9`.
- Employee Aadhaar and PAN are never mandatory.
- Times use 12-hour lowercase format (`6:02 am`); dates use `3 December 2026` style; copy uses plain, calm sentence case.
- No OMC logos or company branding in photos; status labels must match section 14 of `vorldx-premium-design/SKILL.md` (Unknown is never shown as Available).
