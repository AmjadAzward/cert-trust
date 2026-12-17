'use client';
import { T } from '@/components/Preferences';

import { SignInButton, SignedIn, SignedOut } from '@thunderid/nextjs';
import Link from 'next/link';

export default function SignInPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md flex-col items-center justify-center px-4 py-10">
      <div className="w-full space-y-4">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">
            <T>{'Sign in to CertTrust'}</T>
          </h1>
          <p className="text-sm text-slate-600">
            <T>{'Authenticated via ThunderID IAM (Issuers &amp; Students)'}</T>
          </p>
        </div>

        <SignedIn>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center text-sm text-emerald-900 space-y-3">
            <p>
              <T>{'You are already signed in.'}</T>
            </p>
            <div className="flex justify-center gap-3">
              <Link
                href="/wallet"
                className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800"
              >
                <T>{'Student Wallet'}</T>
              </Link>
              <Link
                href="/issuer"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <T>{'Issuer Console'}</T>
              </Link>
            </div>
          </div>
        </SignedIn>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <SignedOut>
            <SignInButton className="w-full bg-brand-700 text-white rounded-full p-3">
              Sign in with ThunderID
            </SignInButton>
          </SignedOut>
        </div>

        <p className="text-center text-xs text-slate-500">
          <T>{'Need an account?'}</T>{' '}
          <Link href="/signup" className="font-semibold text-brand-700 hover:underline">
            <T>{'Sign up with ThunderID'}</T>
          </Link>
        </p>
      </div>
    </div>
  );
}
