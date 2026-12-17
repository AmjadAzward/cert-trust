import Link from 'next/link';
import { getAuthenticatedSession } from '@/lib/auth';
import { ProfileWallet } from './ProfileWallet';
export const metadata = {
  title: 'Profile credential',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
};
export default async function Credentials({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  const user = await getAuthenticatedSession();
  const { step } = await searchParams;
  return (
    <div className="max-w-2xl mx-auto px-5 py-12 space-y-6">
      <p className="font-bold text-brand-700">ThunderID · OpenID4VC</p>
      <h1 className="text-4xl font-extrabold">Prove just your first name</h1>
      <p>
        Collect a ten-minute profile credential, then choose whether to present your first name to
        ThunderID. This checks a profile attribute, not enrollment or a course award.
      </p>
      {user ? (
        <ProfileWallet step={step} />
      ) : (
        <Link
          className="inline-block rounded-full bg-brand-700 text-white px-6 py-3 font-bold"
          href="/wallet"
        >
          Sign in and unlock your wallet →
        </Link>
      )}
      <p className="text-sm text-slate-600">
        Use the same ThunderID account for both sign-ins. Your profile needs first and family names.
        Closing or refreshing the page clears the collected credential and its browser key.
      </p>
    </div>
  );
}
