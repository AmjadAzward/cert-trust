# CertTrust Test Plan

## 1. Automated Unit Tests (`npm test`)

Executed with Vitest (`tests/`):

| Test Suite | Coverage |
|---|---|
| `tests/crypto.test.ts` | Canonical JSON determinism (key order independence, `undefined` stripping, non-finite number rejection), Ed25519 keypair generation & JWK roundtrip, salted field commitments, Ed25519 signature verification & tamper rejection. |
| `tests/auth-rbac.test.ts` | ThunderID JWT verification against JWKS (`jose`), issuer permission grants, student denial on issuer/revoke/template routes, draft-only AI agent isolation (`certtrust:drafts:create` allowed to draft, denied from issuing/revoking), untrusted issuer rejection. |
| `tests/verifier-and-ratelimit.test.ts` | Selective-disclosure verification (hidden fields + salts stripped from verifier payload), revoked certificate status, tampered field commitment & signature detection, disabled/missing share (`not_found`), expired share (`expired`), sliding-window rate limiter enforcement. |

## 2. Typecheck & Production Build

```bash
npm run typecheck
npm run build
```

## 3. End-to-End Integration Checklist (with Docker Compose)

1. Start stack: `docker compose up -d`, confirm `https://localhost:8090/console` is reachable.
2. Configure ThunderID application, Resource Server, Roles (`Issuer`, `Student`, `DraftAgent`), and Groups.
3. Run `npm run keygen`, `npm run db:migrate`, `npm run db:seed`, `npm run dev`.
4. **Auth & RBAC test:**
   - Sign in as Student -> visit `/issuer` -> verify HTTP 403 UI & `POST /api/issuer/certificates` returns `403`.
   - Sign in as Issuer -> visit `/issuer` -> issue a certificate to the Student's email -> verify certificate appears with Ed25519 hash.
5. **Selective Disclosure & QR test:**
   - Sign in as Student -> visit `/wallet` -> create share link with `grade` toggled OFF -> open `/verify/<token>` in an incognito window.
   - Confirm green **Verified & Authentic** banner, `grade` is absent, hidden field count displays `1`, and clicking **Verify Ed25519 Signature in Browser** returns `PASS`.
6. **Revocation & Audit test:**
   - As Issuer, revoke the certificate -> refresh `/verify/<token>` -> confirm red **Certificate Revoked** banner and reason.
   - Check `/issuer` Audit Trail tab for `issued`, `shared`, `verified_view`, and `revoked` entries.
7. **Rate Limit test:**
   - Send > 40 rapid requests to `GET /api/verify/<token>` and verify HTTP `429` with `Retry-After` header.
