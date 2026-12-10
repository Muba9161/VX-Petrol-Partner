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
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` — SMTP transport for email-only OTP login and password reset
- `DATA_ENCRYPTION_KEY` — Optional 32+ character key for encrypting entity PAN at rest (falls back cleanly to `JWT_SECRET`-derived AES-256-GCM key when unset)
- `FEATURE_WAY2API_ENABLED`, `FEATURE_DIGILOCKER_ENABLED` (`"true"` | `"false"`) — Optional verification adapters

---

## 2. Database Schema & Seed Commands

```bash
# Install dependencies
npm ci

# Push Drizzle PostgreSQL schema (tables, enums, constraints, indexes)
npx drizzle-kit push

# Optional: seed initial admin, compliance reviewer, demo owner, outlets, shifts & billing data
npx tsx --env-file=.env src/db/seed.ts
```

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
