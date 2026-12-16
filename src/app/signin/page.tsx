'use client';

import { SignIn, SignedIn } from '@thunderid/nextjs';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function SignInPage() {
  const router = useRouter();

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md flex-col items-center justify-center px-4 py-10">
      <div className="w-full space-y-4">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">Sign in to CertTrust</h1>
          <p className="text-sm text-slate-600">
            Authenticated via ThunderID IAM (Issuers &amp; Students)
          </p>
        </div>

        <SignedIn>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center text-sm text-emerald-900 space-y-3">
            <p>You are already signed in.</p>
            <div className="flex justify-center gap-3">
              <Link
                href="/wallet"
                className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800"
              >
                Student Wallet
              </Link>
              <Link
                href="/issuer"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Issuer Console
              </Link>
            </div>
          </div>
        </SignedIn>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <SignIn onSuccess={() => router.push('/')} />
        </div>

        <p className="text-center text-xs text-slate-500">
          Need an account?{' '}
          <Link href="/signup" className="font-semibold text-brand-700 hover:underline">
            Sign up with ThunderID
          </Link>
        </p>
      </div>
    </div>
  );
}
