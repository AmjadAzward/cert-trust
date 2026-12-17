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

## What the assistant can do

```mermaid
sequenceDiagram
  autonumber
  actor Registrar
  participant App as CertTrust API
  participant ID as ThunderID
  participant Agent as Draft engine
  participant DB as PostgreSQL
  Registrar->>App: Request wording with a verified session
  App->>App: Check session, device, optional passkey and permission
  App->>ID: Client credentials, resource and drafts:create scope
  ID-->>App: Signed service token
  App->>App: Check issuer, audience and exact draft permission
  alt Cloud selected for this English draft and configured
    App->>Agent: Title and category
  else Local template
    App->>Agent: Compose text locally
  end
  Agent-->>App: Suggested wording
  App->>DB: Record draft activity
  App-->>Registrar: Editable draft
  Registrar->>App: Separate request to issue
  App->>App: Require issuer privileges and matching institution
```

## Browser wallet and selective presentation

```mermaid
sequenceDiagram
  autonumber
  actor H as Holder
  participant W as Browser wallet
  participant C as CertTrust
  participant D as Encrypted transaction store
  participant T as ThunderID
  H->>C: Authorize with an unlocked CertTrust session
  C->>D: Save PKCE verifier bound to state and session for five minutes
  W->>T: OAuth authorization request with S256 challenge
  T-->>W: Return authorization code and state
  W->>C: Resume on same origin with strict session cookie
  C->>D: Atomically consume state and verifier
  C->>T: Redeem authorization code with PKCE
  C->>C: Verify token issuer, subject and wallet client
  C->>D: Seal short-lived grant for one use
  W->>W: Generate non-exportable ES256 private key
  W->>C: Ask for issuer nonce
  C->>T: POST /openid4vci/nonce
  T-->>W: Nonce via CertTrust
  W->>C: Signed proof of key possession
  C->>T: Redeem grant and submit holder proof
  T-->>C: Signed SD-JWT with two disclosures
  C->>C: Check signature, type, expiry, holder binding and first-name hash
  C-->>W: Credential held in page memory
  H->>W: Approve first name
  C->>T: Initiate first-name presentation and fetch signed request
  C->>C: Check key, response URI, state and requested claim
  C->>D: Save session-bound transaction
  C-->>W: Nonce, client ID and encryption key
  W->>W: Omit family disclosure, sign binding and encrypt presentation
  W->>C: Encrypted direct_post.jwt response
  C->>D: Consume challenge once
  C->>T: Submit encrypted response and check status
  T-->>C: Signed result token
  C->>C: Check signature, audience, issuer, expiry, transaction and definition
  C-->>H: Verified first name
```

The deployed verifier identifies itself as `x509_san_dns:localhost`. The integrated wallet verifies the signed request against the configured ThunderID JWKS and restricts requests and responses to that deployment. External wallets may reject the certificate name. This is a same-deployment demonstration, not a claim of independent wallet conformance. A profile name can be user-supplied. It does not prove legal identity or enrollment. CertTrust uses the result for display only.
