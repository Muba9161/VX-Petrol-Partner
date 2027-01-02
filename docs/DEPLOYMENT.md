# Deployment & Production Handoff Checklist

## 1. Required & Optional Environment Variables (`.env`)

Configure all values in `.env` (never commit `.env` to Git; reference `.env.example` for placeholders):

### Core Infrastructure & Auth (Required)
- `DATABASE_URL` — PostgreSQL connection string (e.g. `postgresql://user:pass@host:5432/vx_petrol_partner`)
- `REDIS_URL` — Redis connection string for OTPs, rate limits, session revocation, and Saarthi cache
- `JWT_SECRET` — Minimum 32-character random secret used for HTTP-only session JWTs & local signed storage URLs
- `OTP_PEPPER` — Minimum 16-character random secret for hashing email OTP challenges
- `NEXT_PUBLIC_APP_URL` — Canonical public origin (used for invite URLs, `sitemap.xml`, and `robots.txt`)

### Integrations & Compliance (Required in Production / Optional Local Fallbacks)
- `SAARTHI_API_KEY` — Shared secret checked via constant-time `X-Saarthi-Api-Key` header on `/api/v1/saarthi/*`
- `SUPPLIER_GST_STATE_CODE` — 2-digit Indian GST state code for VorldX supplier billing (`"09"` Uttar Pradesh default; splits intra-state into CGST 9% + SGST 9% and inter-state into IGST 18%)
- `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET`, `CASHFREE_ENV` (`sandbox` | `production`) — Payment gateway & Bharat OCR credentials. When unset or placeholder, document checks fall back to manual review; payments use `MockBillingAdapter` in development and test only. In production, checkout, payment and webhooks return `503 PAYMENT_GATEWAY_UNCONFIGURED` until real credentials are set.
- `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` — S3-compatible object storage credentials (falls back to signed `.local-storage/` disk storage when unset or placeholder)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` (with optional `SMTP_FROM` fallback) — SMTP transport for email-only OTP login and password reset. In `production`, `/api/v1/auth/otp/request` fails identically (`503 OTP_PROVIDER_UNCONFIGURED`) for all emails until real non-placeholder SMTP credentials are configured.
- `DATA_ENCRYPTION_KEY` — Optional 32+ character key for encrypting entity PAN at rest (falls back cleanly to `JWT_SECRET`-derived AES-256-GCM key when unset)
- `FEATURE_WAY2API_ENABLED`, `FEATURE_DIGILOCKER_ENABLED` (`"true"` | `"false"`) — Optional verification adapters

### First VorldX Admin (One-off, Required Once)
- `VORLDX_ADMIN_EMAIL`, `VORLDX_ADMIN_MOBILE`, `VORLDX_ADMIN_PASSWORD` — Credentials for the first VorldX admin, read only by `src/db/create-admin.ts` (see section 2). The password must be at least 12 characters. Remove `VORLDX_ADMIN_PASSWORD` from `.env` once the admin exists.

---

## 2. Database Schema & First Admin

```bash
# Install dependencies
npm ci

# Push Drizzle PostgreSQL schema (tables, enums, constraints, indexes)
npx drizzle-kit push

# Create the first VorldX admin from VORLDX_ADMIN_EMAIL, VORLDX_ADMIN_MOBILE and VORLDX_ADMIN_PASSWORD
npx tsx --env-file=.env src/db/create-admin.ts
```

- The admin script creates one active VorldX admin and no demo data. It stops without changing anything if a variable is missing, the email or mobile is invalid, the password is shorter than 12 characters, or the email or mobile already belongs to an account that is not an admin. Re-running it for an existing admin changes nothing, so it never resets a password, and it never prints one.
- The VorldX admin can use every admin review endpoint (`/api/v1/admin/reviews` and `/api/v1/admin/reviews/[docId]/decide`), so production does not need a separate compliance reviewer account.
- **Never run the demo seed (`src/db/seed.ts`, `npm run db:seed`) against a production database.** It creates demo owners, outlets, operations and billing data, plus admin and reviewer accounts whose passwords are in the source code. It refuses to run when `NODE_ENV=production`; use it for local development only.

---

## 3. Verification & Production Start

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run start
```

---

## 4. Stacked Feature Branch Merge Sequence

Merge phase branches sequentially into `develop` (via PRs following `docs/CONTRIBUTING.md`):

1. `feature/phase-1-platform-foundation` → `develop`
2. `feature/phase-2-document-intelligence` → `develop`
3. `feature/phase-3-outlet-operations` → `develop`
4. `feature/phase-4-saarthi-integration` → `develop`
5. `feature/phase-5-billing-subscriptions` → `develop`
6. `feature/phase-6-hardening` → `develop`
