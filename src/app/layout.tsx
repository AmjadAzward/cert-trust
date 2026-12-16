import { ThunderIDProvider } from '@thunderid/nextjs/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Navbar } from '@/components/Navbar';
import '@fontsource-variable/manrope';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { default: 'Digital Certificates | CertTrust', template: '%s | CertTrust' },
  description:
    'Issue tamper-proof Ed25519-signed digital certificates, manage selective-disclosure student wallets, and verify credentials instantly with ThunderID.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased">
        <ThunderIDProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="no-print border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
            <div className="mx-auto max-w-6xl px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
              <span>
                CertTrust &bull; Ed25519 signatures &amp; ThunderID IAM
              </span>
              <div className="flex items-center gap-4">
                <a href="/.well-known/certtrust-keys.json" className="hover:text-brand-700 underline">
                  Public JWKS Keys
                </a>
                <Link href="/verify" className="hover:text-brand-700 underline">
                  Verify a Certificate
                </Link>
              </div>
            </div>
          </footer>
        </ThunderIDProvider>
      </body>
    </html>
  );
}
