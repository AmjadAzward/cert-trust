'use client';
import { Connections } from '@/components/Connections';
import { T, usePreferences } from '@/components/Preferences';

import { ArrowRight, CheckCircle2, ImageUp, Search } from 'lucide-react';
import { verificationToken } from '@/lib/certificateLookup';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Camera } from '@/components/Camera';
import { useCallback, useState } from 'react';

export default function VerifyLookupPage() {
  const { translate } = usePreferences();
  const router = useRouter();
  const [input, setInput] = useState('');

  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);

  const verify = useCallback(
    (value: string) => {
      if (URL.canParse(value, location.origin)) {
        const target = new URL(value, location.origin);
        if (
          target.origin === location.origin &&
          !target.username &&
          !target.password &&
          /^\/(u\/[a-z0-9_-]{3,30}|portfolio\/[a-f0-9-]{36})$/i.test(target.pathname)
        ) {
          router.push(target.pathname);
          return;
        }
      }
      const token = verificationToken(value, window.location.origin);
      if (!token) {
        setError('Use a share token or a verification link from this CertTrust site.');
        return;
      }
      setError('');
      router.push(`/verify/${token}`);
    },
    [router],
  );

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
          <T>{'Public verification'}</T>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          <T>{'Verify a Certificate'}</T>
        </h1>
        <Connections />
        <p className="text-sm text-slate-600">
          <T>
            {
              'Paste a CertTrust verification URL or share token received from a candidate. No account is required.'
            }
          </T>
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            verify(input);
          }}
          className="space-y-3"
        >
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              aria-label="Verification link or token"
              required
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setError('');
              }}
              placeholder={translate('Paste a link or token')}
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={reading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 cursor-pointer"
          >
            <T>{'Verify Credential'}</T>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
        <Camera onRead={verify} />

        <div className="space-y-2">
          <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-brand-300 bg-brand-50 text-sm font-bold text-brand-800 hover:bg-brand-100 focus-within:ring-2">
            <ImageUp size={18} />
            <T>{reading ? 'Reading QR code…' : 'Choose a QR image'}</T>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              disabled={reading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void readImage(file);
              }}
            />
          </label>
          <p className="text-center text-xs text-slate-500">
            <T>{'Images stay on your device. PNG, JPEG or WebP up to 10 MB.'}</T>
          </p>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {translate(error)}
            </p>
          )}
        </div>

        <Link href="/demo" className="block text-center text-sm font-bold text-brand-700">
          <T>{'Try the interactive verification demo →'}</T>
        </Link>
      </div>
    </div>
  );
}
