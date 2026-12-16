import { Award, CheckCircle2, KeyRound, Lock, ShieldCheck, Wallet } from 'lucide-react';
import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 space-y-16">
      {/* Hero */}
      <section className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-teal-50/40 to-slate-50 p-8 md:p-12 shadow-sm">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Powered by ThunderID IAM + Ed25519 Selective Disclosure
          </div>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-slate-900">
            Tamper-proof certificates verified in seconds.
          </h1>
          <p className="text-base md:text-lg text-slate-600 leading-relaxed">
            CertTrust lets institutes issue cryptographically signed digital credentials, gives
            students full control over what fields they disclose, and lets employers verify
            authenticity and revocation status instantly without creating an account.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/issuer"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
            >
              <Award className="h-4 w-4" />
              Open Issuer Console
            </Link>
            <Link
              href="/wallet"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <Wallet className="h-4 w-4" />
              Open Student Wallet
            </Link>
            <Link
              href="/verify"
              className="inline-flex items-center gap-2 rounded-lg border border-teal-300 bg-teal-50 px-5 py-2.5 text-sm font-semibold text-teal-900 hover:bg-teal-100 transition-colors"
            >
              <CheckCircle2 className="h-4 w-4" />
              Verify a Certificate
            </Link>
          </div>
        </div>
      </section>

      {/* Three Roles */}
      <section className="grid gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-100 text-teal-800">
            <Award className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">1. Issuer (Institute Staff)</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Signs in through ThunderID with server-enforced RBAC permissions. Creates certificate
            templates, signs canonical payloads with Ed25519, and revokes compromised or
            superseded records immediately.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-100 text-sky-800">
            <Wallet className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">2. Holder (Student)</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Signs in to view all issued certificates, choose exactly which fields to reveal (e.g.,
            hide grades while proving course completion), and generate unguessable share links, QR
            codes, or printable PDFs.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">3. Verifier (Employer)</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Needs no account. Opens a shared link or scans a QR code to see instant green/red
            verification status, issuer identity, disclosed attributes, and browser-verifiable
            Ed25519 proof.
          </p>
        </div>
      </section>

      {/* Architecture Highlights */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-teal-700" />
              Cryptographic Integrity &amp; Zero-Trust Authorization
            </h2>
            <p className="text-sm text-slate-600">
              Every certificate is committed per-field with 128-bit salts, canonicalized, and
              signed with Ed25519. Public keys are published at{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                /.well-known/certtrust-keys.json
              </code>{' '}
              and every protected endpoint verifies ThunderID JWTs via JWKS.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/.well-known/certtrust-keys.json"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Lock className="h-3.5 w-3.5" />
              Inspect Public JWKS
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
