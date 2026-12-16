# CertTrust Architecture

## Overview

CertTrust separates **Identity & Authorization** (delegated to ThunderID) from **Credential Signing & Selective Disclosure** (handled by CertTrust's Ed25519 engine and PostgreSQL).

```mermaid
sequenceDiagram
  autonumber
  actor Issuer as Institute Issuer
  actor Student as Student Holder
  actor Employer as Employer Verifier
  participant TID as ThunderID (:8090)
  participant App as CertTrust API
  participant DB as PostgreSQL

  Issuer->>TID: Sign in (@thunderid/nextjs)
  TID-->>Issuer: Encrypted HttpOnly session (access token w/ scopes)
  Issuer->>App: POST /api/issuer/certificates
  App->>TID: Fetch /oauth2/jwks & verify JWT + scopes
  App->>App: Salt & commit fields, canonicalize JSON, sign w/ Ed25519
  App->>DB: Store certificate + salts + 'issued' audit event

  Student->>TID: Sign in (@thunderid/nextjs)
  Student->>App: POST /api/wallet/shares (disclosedFields: ['course'])
  App->>DB: Store share_token + disclosedFields + 'shared' audit event
  App-->>Student: Share link + QR code (/verify/<share_token>)

  Employer->>App: GET /verify/<share_token> (no account)
  App->>DB: Load share + certificate
  App->>App: Verify Ed25519 signature + commitments for disclosed fields ONLY
  App->>DB: Record 'verified_view' audit event
  App-->>Employer: Green/Red status + disclosed fields (grade hidden)
```

## Selective-Disclosure Cryptographic Design

When an issuer mints a certificate with fields `F = { k_1: v_1, ..., k_n: v_n }`:

1. For each field `k_i`, the server generates a random 128-bit salt `s_i` (`crypto.randomBytes(16).toString('hex')`).
2. It computes a field commitment:
   `C_i = SHA-256(s_i + ":" + k_i + ":" + canonicalizeJson(v_i))`
3. The server constructs a `SignedCertificateEnvelope` containing metadata (`certId`, `certificateCode`, `instituteId`, `instituteName`, `title`, `category`, `issuerName`, `recipientName`, `recipientEmailHash`, `issuedAt`, `expiresAt`) and `fieldCommitments = { k_i: C_i }`.
4. `canonicalizeJson(envelope)` serializes keys in deterministic lexicographic order, hashes the canonical JSON with SHA-256 (`payload_hash`), and signs the canonical UTF-8 bytes with the institute's **Ed25519** private key (`EdDSA`).
5. When a student creates a share link selecting a subset `D ⊆ F`:
   - `evaluateShareVerification` returns **only** `{ k: v_k | k ∈ D }` and `{ k: s_k | k ∈ D }`.
   - Hidden fields (e.g., `grade`) and their salts are **never** sent to the verifier.
   - Because `C_grade` is salted with a 128-bit random value, an employer cannot brute-force a hidden grade (`A+`, `B`, `C`) from the commitment hash.
   - Any verifier (including the browser's WebCrypto verifier on `/verify/[token]`) can independently fetch the institute's public Ed25519 JWK at `GET /.well-known/certtrust-keys.json`, verify the Ed25519 signature over `canonicalPayload`, and verify each disclosed field against `fieldCommitments[k]`.

## Database Schema

Defined in [db/schema.sql](../db/schema.sql):
- `institutes`: Issuing organization metadata.
- `certificate_templates`: Reusable schemas (`fields_schema` JSONB with `defaultSensitive` flags).
- `certificates`: Immutable issued records, `fields`, `field_salts`, `canonical_payload`, `payload_hash`, `signature`, `signing_key_id`, `status` (`valid` | `revoked`), and revocation metadata.
- `certificate_shares`: Student-controlled share tokens (`share_token`, 24 random bytes base64url), `disclosed_fields`, `is_active`, and `expires_at`.
- `audit_events`: Append-only trail of `issued`, `shared`, `share_revoked`, `verified_view`, `revoked`, and `ai_draft_created`.

## Security Controls

- **Server-side RBAC:** Every `/api/issuer/*` and `/api/wallet/*` route verifies the ThunderID JWT via JWKS and checks scopes/roles on the server.
- **Draft-only Agent Isolation:** `POST /api/issuer/ai-draft` accepts `certtrust:drafts:create`, whereas `POST /api/issuer/certificates` strictly requires `certtrust:certificates:issue` / `issuer` role.
- **Rate Limiting:** `GET /api/verify/[token]` and `/verify/[token]` apply a sliding-window rate limit keyed by SHA-256-hashed client IP.
- **Input Validation:** All mutation routes validate JSON bodies with `zod` schemas.
