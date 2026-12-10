---
trigger: always_on
---

# SEO & Testing Rules

## Technical & On-Page SEO
- Every indexable public page must define unique metadata (`title`, `description`, canonical, Open Graph), a single logical `<h1>`, and semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`).
- Private, token-gated, and authenticated areas (`/portal`, `/attendant`, `/admin`, `/invite`) must carry `robots: { index: false, follow: false }` metadata (and never rely on `robots.txt` alone for security).
- Meaningful images require descriptive `alt` text and explicit sizing; never break existing public URLs without redirects.

## Testing & Verification Gate
- Never declare work complete without running and passing actual verification (`npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` where applicable).
- Test positive paths, negative/invalid inputs, boundary cases, authentication, RBAC authorization, and cross-tenant isolation.
- Never claim code or tests passed unless directly observed after the final edit; clearly report anything not run (e.g., if a live DB/Redis instance was unavailable).
