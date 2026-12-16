# PROJECT: CertTrust — verifiable certificates with ThunderID

## Context
I'm entering the ThunderID Community Challenge (deadline 31 Jan 2027). The rules: build something that signs people in with ThunderID, publish a blog post about it, and submit a public repo (or short demo video) plus the blog link. ThunderID is an open-source identity and access management engine (github.com/thunder-id/thunderid) with docs, SDKs, a Docker/Compose setup, and support for agent identities and the issuer-verifier-holder credential model (OpenID4VCI / OpenID4VP).

I'm a Data Science undergraduate in Sri Lanka. I know Next.js, React, Supabase, Python and Vercel. The project must be genuinely useful, finishable by one person in about 5 weeks, and polished enough to demo in 2 minutes.

## The product
CertTrust lets institutes issue tamper-proof digital certificates to students, and lets employers verify them instantly without emailing anyone.

Three roles, all signing in through ThunderID:
1. Issuer (institute/club staff): signs in, creates certificates (course completion, results, club role) and issues them to a student.
2. Holder (student): signs in, sees a wallet of their certificates, and chooses what to share via a link or QR code.
3. Verifier (employer): opens a shared link/QR and sees at once whether the certificate is genuine, who issued it, and whether it was revoked. A verifier needs no account for basic checks.

## PHASE 0 — Research first (do this before writing any app code)
1. Read the ThunderID documentation and GitHub repos: installation, running locally with Docker/Compose, applications, users, groups, roles/permissions, sign-in flows, the JS/React/Next.js SDK or OIDC quickstarts, and the credential features (OpenID4VCI issuance, OpenID4VP verification, trust anchors).
2. Do NOT guess ThunderID APIs, endpoints, config keys or SDK names. Use only what the docs and source show. If something is unclear, say so and propose options.
3. Write `docs/ThunderID-findings.md` covering: how to run it, how to register an app, how roles/permissions work, which sign-in SDK to use with Next.js, and how mature the credential issuance/verification features are.
4. Give me a go/no-go recommendation:
   - Plan A (preferred): use ThunderID's real credential issuance and verification.
   - Plan B (fallback if Plan A is too immature or time-consuming): ThunderID handles all sign-in and role-based access; certificates are signed by the app (Ed25519 signatures over canonical JSON, public keys published at a well-known URL) and verified through a public verification page.
   Stop and show me the findings before building.

## Tech stack
- Next.js (App Router) + TypeScript + Tailwind
- ThunderID running locally via Docker Compose (include it in the repo's compose file)
- Database: Postgres (Supabase for deployment, local Postgres in Compose for development)
- QR codes via a small library; PDF export of a certificate (optional stretch)
- Deployment target: Vercel for the app (ThunderID itself may need a separate host; document the approach, and make sure the repo also runs entirely locally with one command)

## Features (MVP)
1. Sign in / sign up through ThunderID for all roles; role comes from ThunderID groups/permissions, enforced on the server, not just hidden in the UI.
2. Issuer dashboard: create a certificate template, issue to a student by email or ID, list issued certificates, revoke a certificate.
3. Student wallet: list my certificates, view details, generate a share link and QR code, and control what the verifier sees (for example hide grades).
4. Public verification page: shows status (valid / revoked / not found), issuer, issue date, and the shared fields. Clear green/red state.
5. Audit trail: record issue, share, view and revoke events.
6. Seed script with demo data: one institute, two students, three certificates, one revoked.

## Stretch (only after the MVP is solid)
- Admin-controlled AI helper that drafts certificate wording, running under its own ThunderID agent identity with limited permissions (draft only, never issue).
- PDF export with the QR code.
- Sri Lanka-friendly touches: English plus Sinhala/Tamil labels.

## Security requirements
- Never commit secrets; provide `.env.example`.
- Server-side authorization checks on every API route.
- Verification links use unguessable IDs and never expose private fields without the student's consent.
- Rate-limit the public verification endpoint.
- Validate all input.

## Deliverables
- Public GitHub repo with a clear README: what it is, a screenshot/GIF, a one-command local setup, architecture diagram (Mermaid), a ThunderID integration section, and a roadmap.
- `docs/` folder: findings, architecture, API list, test plan.
- A deployed demo link and a script for a 2-minute demo video.
- Notes I can turn into a blog post: what I built, how ThunderID fits, problems hit, and what I'd improve.
- MIT or Apache-2.0 license.

## Working rules
- Work in phases. After each phase, summarize what changed, how to run it, and what's next, then wait for my go-ahead.
- Plan: Phase 0 research → Phase 1 ThunderID running + sign-in + roles → Phase 2 issuer flow → Phase 3 wallet + share/QR → Phase 4 public verification + revoke + audit → Phase 5 seed data, README, deploy, demo script.
- Keep the code simple and readable; add tests for the signing/verification logic and the permission checks.
- Be honest about anything unfinished or faked. Don't claim a ThunderID feature works unless it was actually run.

Start with Phase 0 now.