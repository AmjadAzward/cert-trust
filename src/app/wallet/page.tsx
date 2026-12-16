import { SignInButton } from '@thunderid/nextjs';
import { StudentWallet } from '@/components/StudentWallet';
import { getAuthenticatedSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function WalletPage() {
  const session = await getAuthenticatedSession();

  if (!session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Student Wallet Sign-In Required</h1>
        <p className="text-sm text-slate-600">
          Sign in with ThunderID to view your verifiable certificates and manage selective-disclosure
          share links.
        </p>
        <SignInButton className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer">
          Sign in with ThunderID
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
