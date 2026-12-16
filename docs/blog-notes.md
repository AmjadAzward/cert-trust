# Blog Post Notes — Building CertTrust with ThunderID

## Working Title
**Building Tamper-Proof Student Certificates with ThunderID, Ed25519, and Selective Disclosure**

## 1. Why I Built This
- Context as a Data Science undergraduate in Sri Lanka: academic transcripts, bootcamp certificates, and university club leadership letters are still shared as static PDFs and verified manually over email.
- Goal for the ThunderID Community Challenge: build a genuinely useful, 3-role app (Issuer, Student Holder, Zero-Account Verifier) in Next.js + Postgres that demonstrates real IAM and verifiable cryptography.

## 2. How ThunderID Fits
- **Authentication:** `@thunderid/nextjs` (`ThunderIDProvider`, `thunderIDProxy` in Next.js 16's `proxy.ts`, embedded `<SignIn />` and `<SignUp />` components).
- **Authorization:** ThunderID Resource Servers (`certtrust:*`), Roles (`Issuer`, `Student`, `DraftAgent`), and Groups, with every API route verifying JWTs against `GET /oauth2/jwks` and checking permissions via `@thunderid/node`'s `getTokenPermissions` / `hasPermission`.
- **Agent Identity Angle:** Keeping AI wording assistance isolated behind `certtrust:drafts:create` (delegated `act` claim) so an AI assistant can draft citation copy but can never issue or revoke credentials.

## 3. Evaluating ThunderID OpenID4VCI / OpenID4VP (Phase 0 Research)
- Inspected `thunder-id/thunderid` source (`backend/internal/openid4vci`, `backend/internal/authn/openid4vp`) before writing app code.
- Why ThunderID's OpenID4VCI/VP stack is impressive (real `dc+sd-jwt`, `x5c` trust anchors, `direct_post.jwt` encrypted responses) **and** why I chose Plan B for CertTrust's core engine:
  1. `POST /openid4vci/credential` sources claims from the holder's own ThunderID profile attributes during a wallet auth-code flow, rather than allowing staff to mint multiple distinct per-certificate records to a student.
  2. OpenID4VP expects a live mobile EUDI wallet (Heidi/Lissi) per verification, whereas employers need zero-account, asynchronous link/QR checks.
  3. Issued SD-JWT VCs didn't yet expose a per-credential revocation Status List endpoint.
- **Takeaway:** Using ThunderID for rock-solid IAM + pairing it with app-level salted field commitments and Ed25519 signatures (published at `/.well-known/certtrust-keys.json`) gave the best UX and cryptographic guarantees.

## 4. Problems Hit & Lessons Learned
- **Next.js 16 `proxy.ts` convention & SDK details:** Checking `thunder-id/javascript-sdks` directly saved hours—confirming `THUNDERID_SESSION_SECRET`, `thunderid.protectRoute()`, and that `@thunderid/nextjs` stores the access token (not ID token) in the HttpOnly session cookie.
- **Package version alignment:** `@thunderid/nextjs` is at `1.33.1` while `@thunderid/node` is at `1.29.1` on npm.
- **Self-signed local TLS:** Local ThunderID quick-start runs HTTPS on `:8090` with self-signed certs (`NODE_TLS_REJECT_UNAUTHORIZED=0` strictly scoped to local dev, never production).
- **Selective disclosure without leaking hidden fields:** Using per-field 128-bit salted SHA-256 commitments inside the signed canonical JSON envelope lets the employer's browser verify the Ed25519 signature over the full envelope while never receiving hidden fields like `grade`.

## 5. What I Would Improve Next
- Add an optional ThunderID OpenID4VCI "Verified Student ID" pass alongside individual certificates.
- Add Redis-backed distributed rate limiting for multi-region Vercel deployments.
- Add batch CSV issuance and multi-key rotation UI.
