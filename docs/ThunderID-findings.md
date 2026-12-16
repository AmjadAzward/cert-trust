# ThunderID Research Findings (Phase 0)

> **Sources inspected:** [`thunder-id/thunderid`](https://github.com/thunder-id/thunderid) (core Go runtime, `docs/content/`, `install/`, `backend/internal/openid4vci/`, `backend/internal/authn/openid4vp/`, `backend/cmd/server/deployment.yaml`) and [`thunder-id/javascript-sdks`](https://github.com/thunder-id/javascript-sdks) (`packages/nextjs`, `packages/javascript`, `playgrounds/nextjs`).

---

## 1. How to Run ThunderID Locally (Docker / Compose)

ThunderID ships an official quick-start Docker Compose setup in `install/quick-start/docker-compose.yml` (and OCI artifact `oci://ghcr.io/thunder-id/thunderid-quick-start:latest`) using the `ghcr.io/thunder-id/thunderid-gateway:latest` image.

### Quick-Start Compose Architecture
The official Compose file defines three services sharing named Docker volumes:

1. **`thunderid-db-init`** (`restart: "no"`): copies initial SQLite databases from `/opt/thunderid/database/*` into the `thunderid-db` volume.
2. **`thunderid-setup`** (`restart: "no"`, depends on `thunderid-db-init`): runs `./setup.sh` once to bootstrap default resources (admin user, sample apps, default OUs) and generate deployment-specific key material into:
   - `thunderid-certs` (`/opt/thunderid/config/certs`): TLS cert/key (`server.cert`, `server.key`), JWT signing keys (`signing.cert`/`signing.key`, `ecdsa-signing.cert`/`ecdsa-signing.key`), and encryption key (`crypto.key`).
   - `thunderid-secrets` (`/opt/thunderid/config/secrets`): `direct_auth_secret`.
3. **`thunderid`** (depends on `thunderid-setup`): runs the ThunderID gateway on port **`8090`** (`https://localhost:8090`, Console at `https://localhost:8090/console`).

### Credentials & TLS Notes
- **Admin login:** Username is `admin`; password is generated during `thunderid-setup` and printed in its container logs (`docker compose logs thunderid-setup`).
- **Self-signed HTTPS:** Quick-start serves HTTPS on `https://localhost:8090` with a self-signed cert. For local Next.js server-to-ThunderID calls in development only, ThunderID's quickstarts use `NODE_TLS_REJECT_UNAUTHORIZED=0` (never in production).
- **Database options:** ThunderID uses four internal databases (`config`, `runtime_transient`, `entity`, `runtime_persistent`). By default in `deployment.yaml`, all four use embedded SQLite (`database/configdb.db`, etc.). PostgreSQL is supported via `database.<store>.type: "postgres"` (with `hostname`, `port`, `name`, `username`, `password`, `sslmode`) and SQL init scripts in `backend/dbscripts/`. For our repo's local Compose file, running ThunderID with its quick-start SQLite volumes alongside a dedicated `postgres:16-alpine` service for CertTrust's own app tables (mirroring Supabase Postgres in production) avoids managing four separate ThunderID DB schemas locally while still giving one-command startup.

---

## 2. How to Register an Application

Applications are registered in the ThunderID Console (`https://localhost:8090/console` → **Applications** → **Add application**) or via the management REST API / declarative YAML (`POST /applications`).

ThunderID supports two Next.js integration modes, and both can be active on the same application if needed:

1. **Embedded / "Bring Your Own UI" (default for Next.js):**
   - Uses the Flow Execution API via `<SignIn />` and `<SignUp />` components inside your own Next.js routes (`/signin`, `/signup`).
   - Requires **Application ID** (`NEXT_PUBLIC_THUNDERID_APPLICATION_ID`) and **Flow Secret** (`THUNDERID_FLOW_SECRET`, shown once on creation and sent in the `Flow-Secret` header by the Next.js server).
2. **Redirect-based OIDC (`authorization_code`):**
   - Redirects to ThunderID's hosted Gate login UI and handles the OAuth callback automatically via `ThunderIDProvider`.
   - Requires **Client ID** (`NEXT_PUBLIC_THUNDERID_CLIENT_ID`), **Client Secret** (`THUNDERID_CLIENT_SECRET`), and registered **Redirect URI** (e.g., `http://localhost:3000`).

### Token Attributes & Scopes Configuration
By default, ThunderID access tokens carry standard claims (`sub`, `iss`, `aud`, `exp`, `iat`, `scope`) and **do not** automatically include user profile attributes or roles unless configured on the application:
- **Access Token claims:** Configure `token.accessToken.userConfig.attributes` (e.g., `["email", "roles", "groups", "ouId", "ouHandle"]`) in the Console (**Token** → **User** sub-tab) or API. Access tokens do not require a scope to include listed user attributes.
- **Permission scopes:** Scopes granted to an access token come from the **Resource Server → Roles → Groups/Users** assignments (see Section 3).
- **ID Token / UserInfo:** Configure `token.idToken.userAttributes`, `userInfo.userAttributes`, and `scopeClaims` mapping. Note from `playgrounds/nextjs/README.md`: `@thunderid/nextjs` stores the **access token** in the encrypted HttpOnly session cookie and **does not** expose an ID token on the server (`getIdToken()` does not exist).

---

## 3. How Roles, Groups, and Permissions Work

ThunderID uses a layered RBAC model scoped by **Organization Units (OUs)**:

1. **Resource Servers (`POST /resource-servers`):**
   - Define an application/API boundary (`identifier`, e.g., `https://certtrust.local/api`, `delimiter: ":"`, optional `hierarchicalPermissions: true`).
   - Declare **Resources** and **Actions**, which combine into permission strings such as `certtrust:certificates:issue`, `certtrust:certificates:revoke`, `certtrust:templates:manage`, `certtrust:wallet:read`.
   - If `hierarchicalPermissions: true`, holding `certtrust:certificates` authorizes `certtrust:certificates:issue` and any descendant action.
2. **Roles (`POST /roles`):**
   - Named collections of permissions drawn from resource servers visible to the role's OU.
   - Assignable to `user`, `group`, `app`, or `agent` principals (personal agents cannot be assigned roles directly).
3. **Groups (`POST /groups`):**
   - Named collections of members (`user`, `app`, `agent`, or nested `group`) within an OU.
   - Group role inheritance is **transitive** across nested groups (within the same source: runtime vs declarative).
4. **How Permissions Reach Next.js Server Code:**
   - When a user signs in, ThunderID evaluates their direct + group-inherited role assignments and emits granted permission strings in the access token's `scope` (space-delimited) or `scopes` (array) claim.
   - `@thunderid/node` (re-exported from `@thunderid/javascript`) provides:
     - `getTokenPermissions(accessToken)` — extracts `scope` / `scopes` from a JWT payload (for UI gating; **does not verify the signature**).
     - `hasPermission(granted, required, { hierarchical, delimiter })` — checks hierarchical permission matching.
   - **Server-side enforcement requirement:** For API routes and Server Actions, we must verify the JWT signature against ThunderID's JWKS endpoint (`GET /oauth2/jwks` using `jose`'s `createRemoteJWKSet` + `jwtVerify`), or rely on the `THUNDERID_SESSION_SECRET`-encrypted HttpOnly session cookie verified by `@thunderid/nextjs/server` *plus* JWKS signature verification on the access token, before trusting `sub`, `scope`, `roles`, or `groups`.
5. **AI Agent Identities (for Stretch Goal):**
   - ThunderID supports first-class `agent` principals (`POST /agents` / Console).
   - An agent can operate autonomously (`client_credentials`) or in **Delegated mode** (`authorization_code` + PKCE), producing tokens with the user in `sub` and the agent in the `act` (actor) claim. Assigning the AI helper to a restricted `Draft-Only Agent` role with `certtrust:drafts:create` (and never `certtrust:certificates:issue`) enforces least privilege at the IAM layer.

---

## 4. Which Sign-In SDK to Use with Next.js

Use **`@thunderid/nextjs`** (inspected at `v1.33.1` in `thunder-id/javascript-sdks`).

### Verified Compatibility & Architecture
- **Peer dependencies:** `next >= 16.0.0`, `react >= 16.8.0` (App Router).
- **Server-first session model:** Access tokens are kept in an encrypted HttpOnly cookie (encrypted with `THUNDERID_SESSION_SECRET`, >= 32 bytes; replaces deprecated `THUNDERID_SECRET`) and never exposed to client JS.
- **Root Layout (`app/layout.tsx`):** Wrap with `ThunderIDProvider` imported from `@thunderid/nextjs/server` (not `@thunderid/nextjs`).
- **Route Protection & Token Refresh (`src/proxy.ts`):** Next.js 16 uses `proxy.ts` with `thunderIDProxy()` and `createRouteMatcher()` from `@thunderid/nextjs/server`. Unauthenticated requests to protected matchers call `return thunderid.protectRoute()`. Tokens within 25 seconds of expiry are refreshed automatically.
- **Client UI Components (`@thunderid/nextjs`):**
  - `<SignIn onSuccess={...} />`, `<SignUp afterSignUpUrl={...} />` (used on `/signin` and `/signup` in embedded Flow Execution mode)
  - `<SignedIn>`, `<SignedOut>`, `<SignInButton>`, `<SignOutButton>`, `<UserDropdown>`
  - `useThunderID()`, `useGrantedPermissions()` (calls a server action so the token stays on the server)
- **Server Helpers (`@thunderid/nextjs/server`):**
  - `thunderid()` → `{ getSessionId(), getAccessToken(sessionId), exchangeToken(), getAccessibleOrganizationUnits(), reInitialize() }`
  - Server Actions: `isSignedIn()`, `getSessionId()`, `getSessionPayload()`, `getAccessToken()`, `getUserAction(sessionId)`, `signInAction()`, `signOutAction()`

### Required Environment Variables
```env
NEXT_PUBLIC_THUNDERID_BASE_URL=https://localhost:8090
NEXT_PUBLIC_THUNDERID_APPLICATION_ID=<application-id>
THUNDERID_FLOW_SECRET=<flow-secret>
NEXT_PUBLIC_THUNDERID_CLIENT_ID=<client-id>
THUNDERID_CLIENT_SECRET=<client-secret>
NEXT_PUBLIC_THUNDERID_SIGN_IN_URL=/signin
NEXT_PUBLIC_THUNDERID_SIGN_UP_URL=/signup
NEXT_PUBLIC_THUNDERID_AFTER_SIGN_IN_URL=http://localhost:3000
NEXT_PUBLIC_THUNDERID_AFTER_SIGN_OUT_URL=http://localhost:3000
NEXT_PUBLIC_THUNDERID_SCOPES=openid profile email roles
THUNDERID_SESSION_SECRET=<at-least-32-byte-secret>
# Local dev only (self-signed ThunderID cert):
NODE_TLS_REJECT_UNAUTHORIZED=0
```

### Documented SDK Gaps (from `playgrounds/nextjs/README.md`)
- No `getIdToken()` / `getDecodedIdToken()` on the server; only the access token is stored in the session cookie.
- `getSession()` (with refresh token presence) is only exposed inside `thunderIDProxy()`; pages/API routes use `thunderid()` (`getSessionId()` + `getAccessToken(sessionId)`) or `getSessionPayload()`.
- No organization-switching API (`useOrganization`) in the Next.js SDK yet (`getAccessibleOrganizationUnits()` exists on `thunderid()`).
- `next build` emits a warning about `jose` importing `CompressionStream` when bundled for Edge; keeping `proxy.ts` or Node runtime cleanly configured handles this.

---

## 5. Maturity of OpenID4VCI & OpenID4VP Credential Features

Both **OpenID4VCI** (`backend/internal/openid4vci/`) and **OpenID4VP** (`backend/internal/authn/openid4vp/`) are genuinely implemented in ThunderID's Go backend — not stubs — and follow recent OpenID specifications:

### What Exists Today
- **OpenID4VCI (`dc+sd-jwt` / SD-JWT VC):**
  - Issuer metadata at `GET /.well-known/openid-credential-issuer`
  - Credential configurations (`POST /openid4vci/credential-configurations`) specifying `handle`, `vct`, `claims`, `display`, and `validity`
  - Nonce (`POST /openid4vci/nonce`), issuer-initiated offer (`GET /openid4vci/offer`, `GET /openid4vci/credential-offer/{id}`), and credential issuance (`POST /openid4vci/credential`) with holder proof JWT (`openid4vci-proof+jwt`) and ES256 signing (`x5c` cert chain)
- **OpenID4VP (`dc+sd-jwt` + `kb+jwt`):**
  - Presentation definitions (`POST /openid4vp/presentation-definitions`) specifying `vct`, `mandatoryClaims`, `optionalClaims`, `claimValues`, and `trustedIssuers`
  - Credential Issuer Connections (`POST /connections/vc-issuer`) acting as trust anchors (`credentialIssuer` URL + PEM X.509 certificates + `subjectClaim`)
  - Verification lifecycle: `POST /openid4vp/initiate` → QR/deep link `wallet_url` → `GET /openid4vp/request` (signed JAR) → `POST /openid4vp/response` (`direct_post.jwt` encrypted JWE) → `GET /openid4vp/status/{txn_id}` returning a signed `result_token` JWT with `verified_claims`.

### Critical Gaps for CertTrust's Use Case
Inspected directly in `backend/internal/openid4vci/service.go` and `docs/content/guides/protocols/openid4vc/`:

1. **Claims are sourced exclusively from the authenticated holder's ThunderID user profile (`s.resolveClaims(ctx, subject, cred.SDClaims)`):**
   - `POST /openid4vci/credential` requires an OAuth 2.1 access token belonging to a client with `template` in `["wallet", "wallet-embedded"]`, authenticates the **holder**, and reads attributes from that user's own ThunderID user profile.
   - An **institute staff Issuer** cannot call OpenID4VCI to mint distinct, immutable certificates (e.g., 3 separate course/club certificates with unique IDs, courses, grades, and issue dates) to a student. A user profile only stores one flat set of user attributes, not a collection of issued certificates.
2. **Requires an external mobile digital wallet (e.g., Heidi or Lissi) & synchronous holder presence:**
   - OpenID4VCI issues into an external wallet via `openid-credential-offer://`.
   - OpenID4VP verification requires the student's mobile wallet to scan a live `openid4vp://` QR code at the exact time the verifier checks, and post an ECDH-ES encrypted `direct_post.jwt` back to ThunderID.
   - In CertTrust, **employers (Verifiers)** need instant, asynchronous verification from a shared link or printed/PDF QR code **without** an account and **without** the student standing by with a mobile EUDI wallet.
3. **No per-credential revocation / Status List for issued SD-JWT VCs:**
   - `sdjwt.Issue` embeds `iat` and `exp`, and ThunderID supports OAuth token/session revocation, **but there is no SD-JWT VC Token Status List / Bitstring Status List** or endpoint to revoke an individual issued credential after issuance. Immediate certificate revocation is an MVP requirement for CertTrust.
4. **Local TLS / mobile wallet friction in a 2-minute demo:**
   - Mobile wallets against `https://localhost:8090` trigger untrusted self-signed certificate warnings and require tunneling or LAN IP overrides (`deployment.yaml`, `console-config.js`, `gate-config.js`) for live demos.

---

## 6. Go / No-Go Recommendation

### Recommendation: **GO with Plan B** (No-Go on Plan A for the core certificate engine)

| Aspect | Plan A (ThunderID OpenID4VCI / OpenID4VP) | Plan B (ThunderID IAM + App Ed25519 Signed Certificates) |
|---|---|---|
| **Sign-in & Sign-up** | ThunderID (`@thunderid/nextjs`) | ThunderID (`@thunderid/nextjs`) |
| **Role & Permission Enforcement** | ThunderID Resource Server + Roles + Groups | ThunderID Resource Server + Roles + Groups (verified server-side via JWKS) |
| **Multi-certificate issuance by Staff to Students** | **Blocked / awkward** (VCI pulls single flat user-profile claims from holder's own auth session) | **Native** (Issuer creates templates & issues immutable per-certificate records signed with institute Ed25519 key) |
| **Selective disclosure by Student** | Requires external mobile wallet (Heidi/Lissi) | **Native web wallet** (student toggles fields like `grade` per share link / QR) |
| **Zero-account Employer Verification** | **Blocked** (requires live OpenID4VP wallet scan per check) | **Instant** (public `/verify/[token]` page verifies Ed25519 signature + public key at `/.well-known/certtrust-keys.json` + DB revocation status) |
| **Revocation** | **Not available** for issued SD-JWT VCs | **Immediate** (DB revocation status + audit log + cryptographically verifiable state) |
| **5-week solo feasibility & 2-min demo** | High risk (mobile wallet + cert SAN + tunnel friction) | **High confidence** (one-command local Compose, clean Vercel + Supabase deploy, rock-solid 2-min demo) |

### Proposed Architecture under Plan B
1. **Identity & Authorization (100% ThunderID):**
   - Users (Issuers & Students) authenticate via `@thunderid/nextjs` (`ThunderIDProvider`, `thunderIDProxy` in `src/proxy.ts`, `/signin`, `/signup`).
   - ThunderID manages OUs, Groups (`issuers`, `students`), a `certtrust` Resource Server (`certtrust:templates:manage`, `certtrust:certificates:issue`, `certtrust:certificates:revoke`, `certtrust:wallet:read`, `certtrust:audit:view`), and Roles.
   - Every Next.js API route verifies the ThunderID access token against `GET /oauth2/jwks` (`jose`) and checks permissions via `getTokenPermissions` / `hasPermission`.
2. **Cryptographic Certificate Engine (App-level Ed25519):**
   - Canonical JSON serialization (RFC 8785-style deterministic key sorting) of certificate payloads (`certId`, `templateId`, `issuerId`, `issuerName`, `recipientEmail`, `recipientName`, `title`, `fields`, `issuedAt`, `expiresAt`).
   - Signed with the institute's Ed25519 private key (`node:crypto` / `jose`), storing `signature`, `keyId`, and `payloadHash`.
   - Public verification key(s) published at `GET /.well-known/certtrust-keys.json` (standard JWK Set with `kty: "OKP"`, `crv: "Ed25519"`, `kid`).
3. **Selective Disclosure & Public Verification:**
   - Students create share tokens (`shares` table) specifying `disclosedFields` (e.g., hiding `grade` while revealing `course`, `gpa_band`, or `status`).
   - Public `/verify/[shareToken]` verifies the canonical certificate payload signature against the institute's Ed25519 public key (and checks revocation status in Postgres), displaying a clear green (**Verified**) or red (**Revoked / Invalid / Not Found**) state with an audit trail.
   - *(Optional future enhancement / blog talking point):* We can document how ThunderID's OpenID4VCI/VP stack can complement this by issuing a "Verified Student Identity" wallet pass (`dc+sd-jwt`) to bind student accounts, while keeping Plan B as the core certificate issuance & verification system.
