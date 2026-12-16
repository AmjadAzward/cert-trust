'use client';

import { ArrowRight, CheckCircle2, ImageUp, Search } from 'lucide-react';
import { verificationToken } from '@/lib/certificateLookup';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function VerifyLookupPage() {
  const router = useRouter();
  const [input, setInput] = useState('');

  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);

  function verify(value: string) {
    const token = verificationToken(value, window.location.origin);
    if (!token) {
      setError('Use a share token or a verification link from this CertTrust site.');
      return;
    }
    setError('');
    router.push(`/verify/${token}`);
  }

  async function readImage(file: File) {
    if (file.size > 10 * 1024 * 1024) {
      setError('Choose an image smaller than 10 MB.');
      return;
    }
    setReading(true);
    setError('');
    let bitmap: ImageBitmap | undefined;
    try {
      bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext('2d');
      if (!context) throw new Error();
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      const { default: decode } = await import('jsqr');
      const qr = decode(pixels.data, pixels.width, pixels.height);
      if (!qr) throw new Error();
      verify(qr.data);
    } catch {
      setError('Could not read a QR code. Try a clearer image or paste the link above.');
    } finally {
      bitmap?.close();
      setReading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-16 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm space-y-5">
        <div className="flex items-center gap-2 text-brand-700 font-semibold text-sm">
          <CheckCircle2 className="h-5 w-5" />
          Public verification
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Verify a Certificate</h1>
        <p className="text-sm text-slate-600">
          Paste a CertTrust verification URL or share token received from a candidate. No account
          is required.
        </p>

        <form onSubmit={e => { e.preventDefault(); verify(input); }} className="space-y-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              aria-label="Verification link or token"
              required
              value={input}
              onChange={(e) => { setInput(e.target.value); setError(''); }}
              placeholder="Paste a link or token"
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit" disabled={reading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 cursor-pointer"
          >
            Verify Credential
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="space-y-2">
          <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-brand-300 bg-brand-50 text-sm font-bold text-brand-800 hover:bg-brand-100 focus-within:ring-2">
            <ImageUp size={18} />
            {reading ? 'Reading QR code…' : 'Choose a QR image'}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
              disabled={reading} onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void readImage(file);
              }} />
          </label>
          <p className="text-center text-xs text-slate-500">Images stay on your device. PNG, JPEG or WebP up to 10 MB.</p>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-2 text-xs text-slate-500">
          <div className="font-semibold text-slate-700">Try a demo certificate</div>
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
