# CertTrust API Reference

All protected endpoints read the ThunderID access token from the encrypted HttpOnly session cookie via `@thunderid/nextjs/server`, verify its signature against `${NEXT_PUBLIC_THUNDERID_BASE_URL}/oauth2/jwks`, and enforce permissions server-side.

## Public Endpoints (No Auth Required)

| Method & Path | Purpose | Notes |
|---|---|---|
| `GET /api/health` | Liveness & Postgres status | Returns `200` (`ok`) or `503` (`degraded`) |
| `GET /.well-known/certtrust-keys.json` | Public Ed25519 JWKS | Returns `{ keys: [{ kty: "OKP", crv: "Ed25519", alg: "EdDSA", use: "sig", kid, x }] }` |
| `GET /api/verify/[token]` | Verify a shared certificate | Rate-limited (40 req/min per IP hash); returns `200` with `VerificationResult` (`valid`, `revoked`, `expired`, `invalid_signature`) or `404` (`not_found`), `429` when rate-limited |

## Session Endpoint

| Method & Path | Auth | Purpose |
|---|---|---|
| `GET /api/me` | Optional | Returns `{ signedIn: false }` or verified ThunderID `user` (`sub`, `email`, `name`, `roles`, `groups`, `permissions`, `isIssuer`, `canDraftAi`) |

## Issuer Endpoints

| Method & Path | Required Permission / Role | Purpose |
|---|---|---|
| `GET /api/issuer/templates` | `certtrust:templates:manage` or `issuer` | List certificate templates |
| `POST /api/issuer/templates` | `certtrust:templates:manage` or `issuer` | Create a certificate template |
| `GET /api/issuer/certificates` | `certtrust:certificates:issue` or `issuer` | List issued certificates for the institute |
| `POST /api/issuer/certificates` | `certtrust:certificates:issue` or `issuer` | Sign and issue a new certificate; logs `issued` audit event |
| `POST /api/issuer/certificates/[id]/revoke` | `certtrust:certificates:revoke` or `issuer` | Revoke a certificate with `reason`; logs `revoked` audit event |
| `GET /api/issuer/audit?limit=50` | `certtrust:audit:view` or `issuer` | List recent audit trail events |
| `POST /api/issuer/ai-draft` | `certtrust:drafts:create`, `draft_agent`, or `issuer` | Draft certificate wording only (never issues); logs `ai_draft_created` |

## Student Wallet Endpoints

| Method & Path | Required Auth | Purpose |
|---|---|---|
| `GET /api/wallet/certificates` | Authenticated ThunderID user | List certificates matching `recipient_user_id` or `recipient_email`, plus their share links |
| `POST /api/wallet/shares` | Authenticated certificate owner | Create a selective-disclosure share token (`certificateId`, `label`, `disclosedFields`, optional `expiresAt`) |
| `PATCH /api/wallet/shares/[id]` | Authenticated certificate owner | Enable or disable a share link (`{ isActive: boolean }`) |
