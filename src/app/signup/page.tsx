'use client';
import { T } from '@/components/Preferences';

import { SignUp } from '@thunderid/nextjs';
import Link from 'next/link';

export default function SignUpPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md flex-col items-center justify-center px-4 py-10">
      <div className="w-full space-y-4">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">
            <T>{'Create your ThunderID account'}</T>
          </h1>
          <p className="text-sm text-slate-600">
            <T>{'Sign up to access your CertTrust student wallet or issuer role'}</T>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <SignUp afterSignUpUrl="/" />
        </div>

        <p className="text-center text-xs text-slate-500">
          <T>{'Already registered?'}</T>{' '}
          <Link href="/signin" className="font-semibold text-brand-700 hover:underline">
            <T>{'Sign in'}</T>
          </Link>
        </p>
      </div>
    </div>
  );
}
