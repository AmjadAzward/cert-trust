<div align="center">

<img src="docs/assets/banner.svg" alt="Digital Certificates | CertTrust" width="100%" />

[**Open CertTrust**](https://cert-trust.vercel.app) · [Verify a certificate](https://cert-trust.vercel.app/verify) · [Local setup](#quick-start-local-development)


[![Next.js](https://img.shields.io/badge/Next.js-16_App_Router-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![ThunderID](https://img.shields.io/badge/ThunderID-IAM_%2B_JWKS-0F766E?style=for-the-badge&logo=shield&logoColor=white)](https://thunderid.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16_%2B_PGlite-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Ed25519](https://img.shields.io/badge/Crypto-Ed25519_EdDSA-059669?style=for-the-badge&logo=letsencrypt&logoColor=white)](https://datatracker.ietf.org/doc/html/rfc8032)
[![Vitest](https://img.shields.io/badge/Tests-29_Passing-16A34A?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge)](LICENSE)

</div>

---

**CertTrust** lets educational institutes issue tamper-proof digital certificates to students, gives students a selective-disclosure wallet to choose exactly what they share, and lets employers verify authenticity and revocation status in one click without creating an account.

Built for the **ThunderID Community Challenge**.

[![CertTrust homepage showing a verified sample certificate and shortcuts to the issuer console, student wallet, and certificate verification](docs/assets/interface.png)](https://cert-trust.vercel.app)

> [!IMPORTANT]
> **Security & Verification Model:** Each protected API verifies ThunderID access tokens against `/oauth2/jwks` on the server, while every certificate payload is salted per-field, canonicalized, and signed with **Ed25519** (`EdDSA`) with public keys published at `/.well-known/certtrust-keys.json`.

---

## OpenID4VC profile wallet

Sign in to [the browser wallet](https://cert-trust.vercel.app/credentials) with a ThunderID profile containing first and family names. Authorize the same account, collect a ten-minute SD-JWT and choose whether to present just the first name. This built-in flow uses the deployed ThunderID issuer and verifier directly. External gateway adapters are optional. See [configuration and limits](docs/operations.md) and [sequence diagrams](docs/architecture.md).

## Workspace tools

- Press **Ctrl/⌘ + K** to search pages and accessible certificates. The bell shows unread activity and recent unfamiliar devices.
- **Issuer** has a draggable template editor with keyboard controls, English, Sinhala and Tamil draft options, CSV hints, date filters and report downloads. Design changes apply to wallet PDFs. The optional QR opens the verification page.
- **Wallet** supports correction, replacement and renewal requests. Issuers review requests before making changes. Publish selected reusable links as a QR bundle with an optional `/u/username` address.
- **Offline wallet** saves an encrypted snapshot of titles, institutions and codes. Choose a separate passphrase, then reopen the installed app offline. The snapshot stays on this device after sign-out. Remove it from the offline page. Live verification always requires a connection.
- **Profile & settings** lists device history, remote CertTrust session revocation and passkeys.

[Configure institutions, provider gateways, mail, monitoring and backups](docs/operations.md) · [Privacy](https://cert-trust.vercel.app/privacy) · [Terms](https://cert-trust.vercel.app/terms)

## Using CertTrust

| Navigation | What you can do | Access |
| --- | --- | --- |
| [Home](https://cert-trust.vercel.app/) | Choose a workflow and preview a sample certificate. | Public |
| [Issuer](https://cert-trust.vercel.app/issuer) | Manage templates, issue or revoke certificates and review the audit trail. | Authorized issuer |
| [Wallet](https://cert-trust.vercel.app/wallet) | Select what to disclose and share a certificate by link or QR code. | Signed-in student |
| [Verify](https://cert-trust.vercel.app/verify) | Paste a share link or token to check a certificate. | Public |

Sign in through ThunderID before opening Issuer or Wallet. On phones and tablets, tap the menu icon beside the CertTrust logo to open navigation and account controls. The active page is highlighted, and browser tabs use the format `Student Wallet | CertTrust`. Verification result titles omit the recipient’s name and share token.

### Workspace guide

Both workspaces have a sidebar on desktop and a compact menu on mobile. **Profile & settings** lets you change your display name, bio, theme and language without changing your ThunderID identity or signed records. **Notifications** shows your latest 50 relevant events and keeps read status across devices. It refreshes on focus and once a minute.

- **Wallet → Portfolio** starts private. Select a reusable share link per certificate, preview it and explicitly publish. Visitors can open the selected links and see the signed recipient name, summary and any fields you disclosed. One-time, inactive, expired and revoked records stay off the page. To withdraw access, unpublish and disable any previously shared links separately.
- **Wallet → Certificates → Add to LinkedIn** opens a prefilled certification form for an active reusable link. Review the information on LinkedIn before saving. LinkedIn receives the link and certificate details when you confirm the handoff.
- **Issuer → Draft assistant** shows the latest 100 audit entries for drafting, with actor and local or cloud source where recorded. A draft is not an issued credential.

### Finding and sharing certificates

- In **Issuer → Issued** or **Wallet**, search by title or certificate code. Issuers can also search by recipient name or email. Students can search by issuer or institution. Filter by status and sort by date or title.
- In **Wallet**, open a share link’s **QR** action and choose **Download QR code**. Anyone with that image can access the disclosed details while the link is active.
- On **Verify**, choose a saved QR image or screenshot up to 10 MB. Your browser extracts the verification token locally and requests the result from CertTrust. Links from another installation must be opened on that site.

## Try the new workflows

[Explore the challenge entry](https://cert-trust.vercel.app/challenge) · [Read the challenge blog](https://cert-trust.vercel.app/blog) · [Watch the narrated two-minute walkthrough](https://cert-trust.vercel.app/certtrust-demo.mp4) · [Check the agent’s permissions](https://cert-trust.vercel.app/demo#agent)

The agent playground starts in sample mode. The live check uses the configured ThunderID draft client and returns four permission decisions without exposing its token or writing certificates. Expand the cryptographic proof after signing to inspect the commitment, signature and verification result.

The issuer and wallet show a replayable tour on first use in each browser. Switch between Gallery and List in the wallet. Badges reflect active certificates (one, three, or course completion) and are private wallet milestones.

**Optional two-step verification** lives in Profile & settings. Run `npm run db:migrate` and set `NEXT_PUBLIC_APP_URL` to the exact HTTPS origin (localhost for development). Register a primary passkey and up to five additional keys after ThunderID sign-in. Save the one-time recovery code offline. It can remove the passkey after signing in if you lose your device. Only the latest verified access token is unlocked. After renewal, revisit the workspace to verify again. This is app-level protection for CertTrust workspaces and session APIs.

[Run the interactive demo](https://cert-trust.vercel.app/demo) in a browser with Ed25519 support. Choose a course as the issuer and sign the sample. Switch to the student wallet, decide whether to reveal the grade, then verify the share. Change the course or simulate revocation and verify again against the original signature. All demo data and keys are temporary.

| Where | Workflow |
| --- | --- |
| Issuer → Analytics | Switch between 7 and 30 UTC days. Select issued certificates, verification requests or revocations to update the chart and daily counts. Requests can include repeat visits. |
| Issuer → Templates | Preview a classic or modern layout, add a logo, choose the accent color and enter a signer name. Select the saved template during issuance to style the wallet PDF. The signer name is decorative. The Ed25519 signature authenticates the record. |
| Issuer → Bulk CSV | Download the [sample file](public/certificates.csv), replace the sample recipients and review the preview. Confirm once to sign up to 200 records in one transaction. Use an ISO timestamp with timezone in an optional `expiresAt` column. Other custom column names must use lowercase snake case. |
| Issuer → Issued → Renew | Review the prefilled record and choose a future expiry. Signing creates a replacement with a new ID. Revoke the original separately if appropriate. |
| Wallet | View the signed-in account card, print the detailed record or download a styled PDF. The account card does not establish enrollment. |
| Wallet → Share | Set a link expiry or allow one verification. A preview does not spend the link. The first confirmed opening does. Recent views lists the last ten verification timestamps for the link. |
| Verify | Scan with the camera, read an image or paste a token. Camera access requires permission and HTTPS or localhost. |

Use the navigation controls to switch English, Sinhala and Tamil or cycle system, dark and light themes. Some technical feedback and provider screens use their own language settings. Install from your browser’s install or Add to Home Screen menu where supported. The app requires a connection for accounts and verification.

### Draft assistant

Drafting uses local wording templates by default. Optional cloud wording requires `OPENAI_API_KEY` and explicit opt-in for the individual draft. Only the certificate title and category go to OpenAI. Keep private information out of titles and public summaries.

For a ThunderID service identity, assign only `certtrust:drafts:create`, enable client credentials, and configure `THUNDERID_DRAFT_CLIENT_ID` and `THUNDERID_DRAFT_CLIENT_SECRET` on the server. The API verifies the resulting token against the CertTrust audience. A draft-only bearer token can also call `POST /api/issuer/ai-draft` directly. Issuance requires a separate issuer session.

Existing deployments must run `npm run db:migrate` before enabling these features. The migration adds template designs and one-time share state without changing existing link behavior.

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
| **Framework** | Next.js 16 (App Router) + TypeScript | Full-stack SSR, server-side authorization, and REST API routes |
| **Styling** | Tailwind CSS v4 + Lucide Icons | Responsive UI + print-ready PDF stylesheet |
| **Identity & Access** | ThunderID (`@thunderid/nextjs`, `@thunderid/node`) | OIDC / Flow auth, encrypted HttpOnly session cookies, Resource Server RBAC |
| **Cryptography** | Node `crypto` + WebCrypto + `jose` | Ed25519 (`EdDSA`) signatures, 128-bit salted field commitments, JWKS verification |
| **Database** | PostgreSQL 16 (`pg`) + PGlite fallback | Neon Postgres in production, Docker Postgres or PGlite locally |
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
- Local demo accounts only (`registrar`, `nimali`, `kasun` — password `CertTrust#2026!`)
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
| **Route Proxy** | [src/proxy.ts](src/proxy.ts) | Uses `thunderIDProxy` for session handling. Workspace pages render their own sign-in prompts and verify access on the server. |
| **Auth Pages** | [src/app/signin/page.tsx](src/app/signin/page.tsx) | Hosted ThunderID sign-in and embedded registration |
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

## Production deployment

The [live app](https://cert-trust.vercel.app) runs on Vercel. Neon stores certificate records in PostgreSQL. Railway hosts [ThunderID](https://thunderid-production.up.railway.app/.well-known/openid-configuration) with a persistent volume for identity data and keys.

For a separate deployment, use [the environment example](.env.example) as a list of settings. Its local defaults are intended for development.

1. Register the production HTTPS origin in ThunderID for sign-in and sign-out. Use the same origin for `NEXT_PUBLIC_APP_URL` and both `NEXT_PUBLIC_THUNDERID_AFTER_*` URLs.
2. Set the ThunderID base URL, application ID, client ID, client secret, scopes and a fresh session secret in Vercel. Keep TLS verification enabled.
3. Configure the hosted PostgreSQL `DATABASE_URL`. Run `npm run db:migrate` with that URL in the shell environment. Reserve `npm run db:seed` and the demo passwords for local development.
4. For a new installation, run `npm run keygen` once and store the signing key ID and key pair in Vercel. Keep the private key secret and preserve the keys across deployments.
5. Deploy and check [database health](https://cert-trust.vercel.app/api/health) and the [public signing keys](https://cert-trust.vercel.app/.well-known/certtrust-keys.json). Test issuer and student access separately.

---

## Roadmap

- [ ] Optional ThunderID OpenID4VCI Student Identity Pass alongside per-certificate credentials
- [ ] Multi-institute onboarding and key rotation management (`/.well-known/certtrust-keys.json` multi-key JWKS)
- [ ] Redis-backed distributed rate limiting for multi-region serverless deployments

---

## License

Released under the [MIT License](LICENSE).

### ThunderID callback storage

Use `npm run dev` or `npm run build`. The pre-script applies an idempotent workaround to the installed ThunderID Next 1.33.1 server client. Next.js instrumentation makes the PostgreSQL sign-in state adapter available even when a callback starts on a new worker before the provider renders. The adapter expires entries after 15 minutes and prunes them on writes. Recheck the workaround on SDK upgrades and remove it when the SDK supports configuring cold server actions directly.
