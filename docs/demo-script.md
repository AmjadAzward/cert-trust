# CertTrust — 2-Minute Demo Video Script

**Target Duration:** 1:55 – 2:00

## 0:00 – 0:20 | The Problem & What CertTrust Is
- **Visual:** Home page (`http://localhost:3000`) + brief architecture diagram.
- **Narration:** "Graduates still prove academic and club achievements by emailing PDFs that anyone can Photoshop, forcing employers to wait days for registrar email replies. I built **CertTrust** with **ThunderID** so institutes can issue cryptographically signed certificates, students control what they share, and employers verify credentials in one click."

## 0:20 – 0:50 | Issuer Flow & ThunderID RBAC (`/issuer`)
- **Visual:** Sign in via ThunderID (`/signin`), open `/issuer`, click **AI Draft Wording** (draft-only), fill in student email, click **Sign with Ed25519 & Issue Certificate**.
- **Narration:** "Staff sign in through **ThunderID** using `@thunderid/nextjs`. Permissions come from ThunderID's Resource Server and Roles, verified server-side via JWKS. Even our optional AI wording helper runs under a draft-only permission—it can suggest text, never issue. When the registrar clicks Issue, CertTrust salts every field with a random 128-bit salt, canonicalizes the payload, and signs it with Ed25519."

## 0:50 – 1:20 | Student Wallet & Selective Disclosure (`/wallet`)
- **Visual:** Switch to Student session, open `/wallet`, click **Share / QR Code**, toggle OFF `grade`, generate link + QR code.
- **Narration:** "Next, the student signs in with ThunderID and sees their certificates in the Wallet. Before sharing with a recruiter, they toggle off sensitive fields like `grade` while keeping the course and credits visible, generating an unguessable share link and QR code."

## 1:20 – 1:55 | Zero-Account Public Verification & Revocation (`/verify/[token]`)
- **Visual:** Open share link in an incognito browser, click **Verify in Browser (WebCrypto)**, switch language toggle (`EN` -> `සිංහල` -> `தமிழ்`), then revoke a certificate in `/issuer` and refresh `/verify/demo-kasun-revoked`.
- **Narration:** "An employer opens the link or scans the QR with zero account needed. They get an instant green Verified status, trilingual English/Sinhala/Tamil labels, and can even click Verify in Browser to check the Ed25519 signature directly against `/.well-known/certtrust-keys.json`—while `grade` stays completely hidden. And if the institute revokes a certificate, the verification page flips immediately to red Revoked, with every event logged in the audit trail."

## 1:55 – 2:00 | Wrap-up
- **Visual:** GitHub repo README + ThunderID Console.
- **Narration:** "One `docker compose up` starts ThunderID and Postgres locally. Check out the repo and blog post linked in the description!"
