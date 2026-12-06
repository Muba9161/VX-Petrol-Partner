---
trigger: always_on
---

# Code Quality & Modular Architecture Rules

## Modular Layering & File Size
- Follow `Validation → Authorization → Handler → Service → Repository` for server/API modules.
- Organize around business domains (`auth`, `organizations`, `entities`, `outlets`, `admin`, `audit`).
- Keep source files focused and under 500 lines where practical (800–1000 lines is the hard architectural limit).
- Avoid vague dumping-ground folders (`common/`, `misc/`, `helpers/`, `stuff/`, `temporary/`).
- Avoid God components, God services, God utilities, and circular dependencies.
- Keep business logic out of React UI components; route handlers stay thin.

## TypeScript, Validation & Error Handling
- Strict TypeScript everywhere: zero `any` and zero `as any` to silence compiler errors.
- Validate all external inputs at boundaries with Zod; reuse domain types and constants.
- Never silently swallow errors with empty `catch {}` blocks.
- Never expose stack traces, internal SQL/Redis details, secrets, `password_hash`, `pan_encrypted`, or `token_hash` in API responses or logs.

## Database, Redis & Security
- Enforce server-side tenant isolation (`organizationId`) and role-based authorization on every protected query and mutation; never trust client-supplied tenant IDs or roles.
- Avoid N+1 queries, unbounded queries (always paginate directory/list endpoints), and PostGIS dependencies.
- Redis keys must use consistent namespacing, explicit TTLs, and explicit invalidation (`otp:<purpose>:<identifier>`, `session:<jti>`).
- Never commit `.env` or hard-code environment secrets; add new placeholders to `.env.example`.
