<div align="center">

<img src="docs/assets/banner.svg" alt="CertTrust — Verifiable Certificates with ThunderID" width="100%" />

<br />
<br />

[![Next.js](https://img.shields.io/badge/Next.js-16_App_Router-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![ThunderID](https://img.shields.io/badge/ThunderID-IAM_%2B_JWKS-0F766E?style=for-the-badge&logo=shield&logoColor=white)](https://thunderid.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16_%2B_PGlite-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Ed25519](https://img.shields.io/badge/Crypto-Ed25519_EdDSA-059669?style=for-the-badge&logo=letsencrypt&logoColor=white)](https://datatracker.ietf.org/doc/html/rfc8032)
[![Vitest](https://img.shields.io/badge/Tests-12_Passing-16A34A?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge)](LICENSE)

</div>

---

**CertTrust** lets educational institutes issue tamper-proof digital certificates to students, gives students a selective-disclosure wallet to choose exactly what they share, and lets employers verify authenticity and revocation status in one click without creating an account.

Built for the **ThunderID Community Challenge**.

> [!IMPORTANT]
> **Security & Verification Model:** Every protected route verifies ThunderID access tokens against `/oauth2/jwks` on the server, while every certificate payload is salted per-field, canonicalized, and signed with **Ed25519** (`EdDSA`) with public keys published at `/.well-known/certtrust-keys.json`.

---

## Core Capabilities

| Role | Route | What It Does |
| :--- | :--- | :--- |
| **Issuer (Institute Staff)** | `/issuer` | Signs in via ThunderID (`issuer` role / `certtrust:certificates:issue`). Creates reusable certificate templates, drafts wording with an isolated draft-only AI helper, signs & issues certificates, revokes compromised/superseded records, and inspects the audit trail. |
| **Holder (Student)** | `/wallet` | Signs in via ThunderID (`student` role). Views issued credentials, toggles individual fields on or off (for example hiding `grade` while keeping `course` and `credits`), generates unguessable share links and QR codes, enables/disables links anytime, and prints/exports PDFs with embedded QR codes. |
| **Verifier (Employer)** | `/verify/[token]` | Requires **zero account**. Displays a clear green/red verification banner (`Valid`, `Revoked`, `Invalid Signature`, `Expired`, `Not Found`), trilingual English / සිංහල / தமிழ் labels, disclosed attributes, and an in-browser WebCrypto Ed25519 + commitment verifier. |

---

## Architecture

```mermaid
flowchart LR
  subgraph Users["Three Roles"]
    direction TB
    Issuer["Issuer (Institute Staff)"]
    Student["Holder (Student)"]
    Employer["Verifier (Employer - No Account)"]
  end

  subgraph Identity["ThunderID IAM (:8090)"]
    direction TB
    TID_Auth["Sign-In / OIDC / Flow API"]
    TID_RBAC["Resource Server, Roles & Groups"]
    TID_JWKS["GET /oauth2/jwks"]
  end

  subgraph App["CertTrust Next.js App (:3000)"]
    direction TB
    Proxy["src/proxy.ts (thunderIDProxy)"]
    API["API Routes + Server JWKS RBAC"]
    Crypto["Ed25519 Signer + Salted Field Commitments"]
    JWKS["GET /.well-known/certtrust-keys.json"]
    Verify["Public /verify/[token] (Rate Limited)"]
  end

  DB[("PostgreSQL / Supabase / PGlite")]

  Issuer --> TID_Auth
  Student --> TID_Auth
  Issuer --> Proxy --> API
  Student --> Proxy --> API
  API --> TID_JWKS
  API --> Crypto
  API --> DB
  Employer --> Verify
  Verify --> DB
  Verify --> JWKS

  style Issuer fill:#0f766e,color:#ffffff,stroke:#0d9488
  style Student fill:#0284c7,color:#ffffff,stroke:#0ea5e9
  style Employer fill:#059669,color:#ffffff,stroke:#10b981
  style TID_Auth fill:#1e293b,color:#f8fafc,stroke:#334155
  style TID_RBAC fill:#1e293b,color:#f8fafc,stroke:#334155
  style TID_JWKS fill:#1e293b,color:#f8fafc,stroke:#334155
  style Crypto fill:#065f46,color:#ffffff,stroke:#059669
  style Verify fill:#0f766e,color:#ffffff,stroke:#14b8a6
  style DB fill:#312e81,color:#ffffff,stroke:#4f46e5
```

> [!NOTE]
> **Why Ed25519 + ThunderID IAM (Plan B)?** Phase 0 research inspected `thunder-id/thunderid` and `thunder-id/javascript-sdks` in depth. See [docs/ThunderID-findings.md](docs/ThunderID-findings.md) for the full analysis of ThunderID's OpenID4VCI/OpenID4VP capabilities and why pairing ThunderID IAM with per-certificate Ed25519 selective-disclosure commitments fits asynchronous employer verification and instant revocation.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js 16 (App Router) + TypeScript | Full-stack SSR, `proxy.ts` route protection, and REST API routes |
| **Styling** | Tailwind CSS v4 + Lucide Icons | Responsive UI + print-ready PDF stylesheet |
| **Identity & Access** | ThunderID (`@thunderid/nextjs`, `@thunderid/node`) | OIDC / Flow auth, encrypted HttpOnly session cookies, Resource Server RBAC |
| **Cryptography** | Node `crypto` + WebCrypto + `jose` | Ed25519 (`EdDSA`) signatures, 128-bit salted field commitments, JWKS verification |
| **Database** | PostgreSQL 16 (`pg`) + PGlite fallback | Production Supabase/Docker Postgres with zero-config local PGlite support |
| **Validation & QR** | `zod` + `qrcode` | Strict input validation and verification QR generation |
| **Testing** | Vitest + ESLint + `tsc` | Unit tests for canonical JSON, Ed25519, RBAC, verification states, and rate limiting |

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 20+** (verified on Node 25) and **npm**
- **Docker & Docker Compose v2+** (for Option A) or **npx** only (for Option B)

### 1. Start ThunderID and Database

**Option A — Docker Compose (ThunderID + PostgreSQL 16):**
```bash
docker compose up -d
docker compose logs thunderid-setup   # copy the generated admin password
```

**Option B — Docker-Free Setup (`npx thunderid` + embedded PGlite Postgres):**
```bash
npx thunderid --plane dp            # starts ThunderID gateway on https://localhost:8090
```

### 2. Bootstrap ThunderID App, Resource Server, Roles & `.env`

Run the automated setup script with the `admin` password printed by ThunderID:
```bash
npm install
THUNDERID_ADMIN_PASSWORD=<admin-password> npm run setup:thunderid
```

This creates:
- Resource Server `CertTrust API` (`https://certtrust.local/api`) with `certtrust:*` permissions
- Roles (`issuer`, `student`, `draft_agent`) and Groups (`certtrust-issuers`, `certtrust-students`)
- Demo accounts (`registrar`, `nimali`, `kasun` — password `CertTrust#2026!`)
- Registered `CertTrust` Next.js application + `.env` with Ed25519 keys

<details>
<summary>Manual ThunderID Console configuration (alternative to setup:thunderid)</summary>

1. Open `https://localhost:8090/console` and sign in as `admin`.
2. Create an application (**Applications -> Add application -> Full-stack / Next.js**, redirect URI `http://localhost:3000`).
3. Copy `.env.example` to `.env`, run `npm run keygen`, and generate `THUNDERID_SESSION_SECRET` with `openssl rand -base64 32`.
4. Create a Resource Server (`https://certtrust.local/api`, delimiter `:`, hierarchical permissions enabled) with `certtrust` actions: `certificates:issue`, `certificates:revoke`, `templates:manage`, `audit:view`, `wallet:read`, `shares:manage`, `drafts:create`.
5. Assign permissions to `issuer`, `student`, and `draft_agent` roles, configure `token.accessToken.userConfig.attributes` with `email`, `name`, `roles`, `groups`, and `ouId`, and set **Server Configuration -> Default Resource Server** (`PUT /server-config/defaultResourceServer`) to your CertTrust Resource Server ID.

</details>

### 3. Migrate, Seed Demo Data, and Launch

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Open `http://localhost:3000` and test the seeded verification links immediately:
- **Valid (Selective Disclosure — grade hidden):** `http://localhost:3000/verify/demo-nimali-ml-selective`
- **Valid (Full Fields):** `http://localhost:3000/verify/demo-nimali-club-full`
- **Revoked (Red State):** `http://localhost:3000/verify/demo-kasun-revoked`

---

## ThunderID Integration Architecture

| Integration Point | File | Implementation |
| :--- | :--- | :--- |
| **Root Provider** | [src/app/layout.tsx](src/app/layout.tsx) | Wraps the app in `ThunderIDProvider` from `@thunderid/nextjs/server` |
| **Route Proxy** | [src/proxy.ts](src/proxy.ts) | Uses `thunderIDProxy` + `createRouteMatcher` to refresh tokens and protect `/issuer(.*)` and `/wallet(.*)` |
| **Auth Pages** | [src/app/signin/page.tsx](src/app/signin/page.tsx) | Embedded `<SignIn />` and `<SignUp />` components plus hosted OIDC redirect support |
| **Server RBAC** | [src/lib/rbac.ts](src/lib/rbac.ts) | Verifies ThunderID JWTs against `${NEXT_PUBLIC_THUNDERID_BASE_URL}/oauth2/jwks` via `jose` and enforces hierarchical permissions with `getTokenPermissions` / `hasPermission` |
| **Agent Isolation** | [src/app/api/issuer/ai-draft/route.ts](src/app/api/issuer/ai-draft/route.ts) | Accepts `certtrust:drafts:create` (including delegated `act` tokens) for wording drafts, while `POST /api/issuer/certificates` strictly requires `certtrust:certificates:issue` |

---

## Selective Disclosure Cryptography

```
Certificate Fields: { course: "Applied ML", grade: "A+ (94%)" }
        |
        +--> 128-bit random salt per field
        |       C_course = SHA-256(salt_course : "course" : canonical(value))
        |       C_grade  = SHA-256(salt_grade  : "grade"  : canonical(value))
        |
        +--> Canonical JSON Envelope (metadata + fieldCommitments)
                |
                +--> Signed with Institute Ed25519 Private Key (EdDSA)
                     Public JWK published at /.well-known/certtrust-keys.json
```

When a student shares only `["course"]`, the verifier receives **only** `course` and `salt_course`. Hidden fields (`grade`) and their salts never leave the server, and brute-forcing hidden values from `C_grade` is blocked by the 128-bit random salt.

---

## Quality Checks & Tests

```bash
npm run lint        # ESLint (0 errors)
npm run typecheck   # TypeScript strict check
npm test            # Vitest unit tests (crypto, RBAC, verification, rate limiting)
npm run build       # Production Next.js build
```

---

## Documentation

| Document | Description |
| :--- | :--- |
| [docs/ThunderID-findings.md](docs/ThunderID-findings.md) | Phase 0 research on ThunderID deployment, Next.js SDK, RBAC, and OpenID4VCI/VP evaluation |
| [docs/architecture.md](docs/architecture.md) | Sequence diagrams, selective-disclosure commitment math, schema, and security controls |
| [docs/api.md](docs/api.md) | Complete REST API reference, auth rules, and response shapes |
| [docs/test-plan.md](docs/test-plan.md) | Automated Vitest suite and end-to-end verification checklist |
| [docs/demo-script.md](docs/demo-script.md) | 2-minute walkthrough script for video submission |
| [docs/blog-notes.md](docs/blog-notes.md) | Engineering notes and lessons learned for blog publication |

---

## Deployment (Vercel + Supabase)

> [!TIP]
> **Production Checklist:** Host Postgres on **Supabase** (`DATABASE_URL`), host **ThunderID** on a container platform with valid HTTPS TLS (Fly.io / Cloud Run / VPS), and deploy the Next.js app to **Vercel**. Never set `NODE_TLS_REJECT_UNAUTHORIZED=0` in production, and always generate fresh keys with `npm run keygen`.

---

## Roadmap

- [ ] Optional ThunderID OpenID4VCI Student Identity Pass alongside per-certificate credentials
- [ ] Multi-institute onboarding and key rotation management (`/.well-known/certtrust-keys.json` multi-key JWKS)
- [ ] Batch CSV issuance for university graduation cohorts
- [ ] Redis-backed distributed rate limiting for multi-region serverless deployments

---

## License

Released under the [MIT License](LICENSE).
