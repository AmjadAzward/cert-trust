import { Passkey } from '@/components/Passkey';
import { passkeyFor } from '@/lib/passkeys';
import { T } from '@/components/Preferences';
import { Landmark } from 'lucide-react';
import { SignInButton } from '@thunderid/nextjs';
import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { IssuerDashboard } from '@/components/IssuerDashboard';
import { thunderSession, isIssuerSession } from '@/lib/auth';
import { getDefaultInstitute } from '@/lib/certificates';

export const metadata = { title: 'Issuer Console' };

export const dynamic = 'force-dynamic';

export default async function IssuerPage() {
  const session = await thunderSession();

  if (session && (await passkeyFor(session)).locked) return <Passkey locked />;
  if (!session) {
    return (
      <div className="access text-center space-y-5">
        <Landmark className="mx-auto rounded-2xl p-3 bg-brand-50 text-brand-700" size={56} />
        <h1 className="text-2xl font-bold text-slate-900">
          <T>{'Issuer console'}</T>
        </h1>
        <p className="text-sm text-slate-600">
          Sign in with your issuer account to manage templates and issue certificates.
        </p>
        <SignInButton className="rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 cursor-pointer">
          <T>{'Sign in with ThunderID'}</T>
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
              permissions: {session.permissions.length ? session.permissions.join(', ') : 'none'}
            </div>
          </div>
          <div className="flex gap-3">
            <Link
              href="/wallet"
              className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800"
            >
              <T>{'Go to Student Wallet'}</T>
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
            >
              <T>{'Back Home'}</T>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const institute = await getDefaultInstitute(session).catch((e) => {
    if (e.message?.startsWith('No institution assigned')) return null;
    throw e;
  });
  if (!institute)
    return (
      <div className="access">
        <h1 className="text-xl font-bold">Institution access required</h1>
        <p>Ask your administrator to connect your ThunderID organization.</p>
      </div>
    );

  return (
    <IssuerDashboard
      issuerName={session.name || session.email || 'Authorized Issuer'}
      issuerEmail={session.email}
      instituteName={institute.name}
    />
  );
}
