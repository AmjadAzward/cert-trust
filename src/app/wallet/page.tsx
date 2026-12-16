import { T } from '@/components/Preferences';
import { Wallet } from 'lucide-react';
import { SignInButton } from '@thunderid/nextjs';
import { StudentWallet } from '@/components/StudentWallet';
import { getAuthenticatedSession } from '@/lib/auth';

export const metadata = { title: 'Student Wallet' };

export const dynamic = 'force-dynamic';

export default async function WalletPage() {
  const session = await getAuthenticatedSession();

  if (!session) {
    return (
      <div className="access text-center space-y-5">
        <Wallet className="mx-auto rounded-2xl p-3 bg-brand-50 text-brand-700" size={56} />
        <h1 className="text-2xl font-bold text-slate-900">
          <T>{'Student wallet'}</T>
        </h1>
        <p className="text-sm text-slate-600">
          <T>
            {'Sign in with ThunderID to view your verifiable certificates and choose what to share.'}
          </T>
        </p>
        <SignInButton className="rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 cursor-pointer">
          <T>{'Sign in with ThunderID'}</T>
        </SignInButton>
      </div>
    );
  }

  return (
    <StudentWallet
      studentName={session.name || session.email || 'Student'}
      studentEmail={session.email}
      studentSub={session.sub}
    />
  );
}
