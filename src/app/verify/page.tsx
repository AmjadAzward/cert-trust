'use client';

import { ArrowRight, CheckCircle2, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function VerifyLookupPage() {
  const router = useRouter();
  const [input, setInput] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = input.trim();
    if (!raw) return;

    // Support pasting either full URL (https://.../verify/<token>) or raw token
    const match = raw.match(/\/verify\/([A-Za-z0-9_-]+)/);
    const token = match ? match[1] : raw;
    router.push(`/verify/${encodeURIComponent(token)}`);
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-16 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-5">
        <div className="flex items-center gap-2 text-teal-700 font-semibold text-sm">
          <CheckCircle2 className="h-5 w-5" />
          Employer &amp; Public Verification
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Verify a Certificate</h1>
        <p className="text-sm text-slate-600">
          Paste a CertTrust verification URL or share token received from a candidate. No account
          is required.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              required
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste share link or token (e.g. demo-nimali-ml-selective)"
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
          >
            Verify Credential
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="border-t border-slate-100 pt-4 space-y-2 text-xs text-slate-500">
          <div className="font-semibold text-slate-700">Seeded Demo Tokens (after running seed):</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => router.push('/verify/demo-nimali-ml-selective')}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              Valid (Selective Disclosure)
            </button>
            <button
              type="button"
              onClick={() => router.push('/verify/demo-kasun-revoked')}
              className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-red-800 hover:bg-red-100 cursor-pointer"
            >
              Revoked Certificate
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
