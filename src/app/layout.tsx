import { signinStorage } from '@/lib/signinStorage';
import { T } from '@/components/Preferences';
import { cookies } from 'next/headers';
import { PreferencesProvider } from '@/components/Preferences';
import { ThunderIDProvider } from '@thunderid/nextjs/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { QuickActions } from '@/components/QuickActions';
import { Navbar } from '@/components/Navbar';
import '@fontsource-variable/manrope';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  openGraph: {
    title: 'CertTrust | Digital certificates',
    description: 'Issue, share and verify digital certificates with ThunderID.',
    images: ['/preview.png'],
  },
  twitter: { card: 'summary_large_image', images: ['/preview.png'] },
  title: { default: 'Digital Certificates | CertTrust', template: '%s | CertTrust' },
  description:
    'Issue tamper-proof Ed25519-signed digital certificates, manage selective-disclosure student wallets, and verify credentials instantly with ThunderID.',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const lang = jar.get('ct-lang')?.value ?? 'en';
  const theme = jar.get('ct-theme')?.value ?? 'system';
  return (
    <html lang={['si', 'ta'].includes(lang) ? lang : 'en'} data-theme={theme}>
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased">
        <PreferencesProvider language={lang} mode={theme}>
          <ThunderIDProvider storage={signinStorage}>
            <Navbar />
            <QuickActions />
            <main className="flex-1">{children}</main>
            <footer className="no-print border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
              <div className="mx-auto max-w-6xl px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
                <span>CertTrust &bull; Ed25519 signatures &amp; ThunderID IAM</span>
                <div className="flex flex-wrap justify-center items-center gap-4">
                  <Link href="/challenge">Challenge</Link>
                  <Link href="/privacy">Privacy</Link>
                  <Link href="/terms">Terms</Link>
                  <Link href="/blog" className="underline">
                    Build story
                  </Link>
                  <a href="/.well-known/certtrust-keys.json" className="hover:text-brand-700 underline">
                    Public JWKS Keys
                  </a>
                  <Link href="/verify" className="hover:text-brand-700 underline">
                    <T>{'Verify a Certificate'}</T>
                  </Link>
                </div>
              </div>
            </footer>
          </ThunderIDProvider>
        </PreferencesProvider>
      </body>
    </html>
  );
}
