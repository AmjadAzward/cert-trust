import { SignInButton } from '@thunderid/nextjs';
import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { IssuerDashboard } from '@/components/IssuerDashboard';
import { getAuthenticatedSession, isIssuerSession } from '@/lib/auth';
import { getDefaultInstitute } from '@/lib/certificates';

export const dynamic = 'force-dynamic';

export default async function IssuerPage() {
  const session = await getAuthenticatedSession();

  if (!session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Issuer Sign-In Required</h1>
        <p className="text-sm text-slate-600">
          Please sign in with an authorized ThunderID Issuer account to manage templates and issue
          certificates.
        </p>
        <SignInButton className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer">
          Sign in with ThunderID
        </SignInButton>
      </div>
    );
  }

  if (!isIssuerSession(session)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 space-y-4">
          <div className="flex items-center gap-2 text-red-800">
            <ShieldAlert className="h-6 w-6" />
            <h1 className="text-xl font-bold">403 — Issuer Permission Required</h1>
          </div>
          <p className="text-sm text-red-900">
            Your ThunderID session is authenticated, but your token does not carry the{' '}
            <code className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-xs">
              certtrust:certificates:issue
            </code>{' '}
            permission or an <code className="font-mono text-xs">issuer</code> role.
          </p>
          <div className="rounded-lg border border-red-200 bg-white p-4 text-xs text-slate-700 space-y-1 font-mono">
            <div>sub: {session.sub}</div>
            <div>email: {session.email ?? 'none'}</div>
            <div>roles: {session.roles.length ? session.roles.join(', ') : 'none'}</div>
            <div>groups: {session.groups.length ? session.groups.join(', ') : 'none'}</div>
            <div>
              permissions:{' '}
              {session.permissions.length ? session.permissions.join(', ') : 'none'}
            </div>
          </div>
          <div className="flex gap-3">
            <Link
              href="/wallet"
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Go to Student Wallet
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Back Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const institute = await getDefaultInstitute();

  return (
    <IssuerDashboard
      issuerName={session.name || session.email || 'Authorized Issuer'}
      issuerEmail={session.email}
      instituteName={institute.name}
    />
  );
}
