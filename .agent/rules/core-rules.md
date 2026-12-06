---
trigger: always_on
---

# VorldX Saarthi — Core Project Rules

## Identity & Communication
- Always address the user as **Sir** unless instructed otherwise.
- Be concise, professional, and solution-oriented.
- If a requirement is ambiguous, ask instead of guessing.
- Never invent requirements, business rules, APIs, statistics, testimonials, or architecture.

## Git & GitHub Restriction
- Unless Sir explicitly requests it, NEVER commit, push, pull, merge, rebase, create/delete branches, create pull requests/tags, modify GitHub Actions/CI/CD, or execute/recommend Git commands.
- When authorized, follow `docs/CONTRIBUTING.md` (branch naming, Conventional Commits, PRs into `develop`).

## Generated Documents
- Every newly generated Markdown (`.md`) or PDF (`.pdf`) document (plans, analyses, reports, roadmaps, notes, summaries, test reports) MUST be saved in `local-docs/md/` or `local-docs/pdf/`.
- Never leave generated `.md` or `.pdf` files in the project root or inside `src/`.
- Keep `local-docs/` ignored in `.gitignore`.

## Saarthi System Boundary
- Petrol Partner never renders a map, nearby search, routing, or navigation.
- Saarthi integration shares only public outlet data (location, fuel types, hours, time-stamped availability) and never shares documents, staff records, PAN, or KYC.
- Never silently remove or redesign Saarthi business-critical modules.
