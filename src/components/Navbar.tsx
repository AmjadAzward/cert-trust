'use client';

import {
  SignInButton,
  SignOutButton,
  SignedIn,
  SignedOut,
  UserDropdown,
} from '@thunderid/nextjs';
import { House, Landmark, ScanLine, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const destinations = [
  { href: '/', label: 'Home', icon: House },
  { href: '/issuer', label: 'Issuer', icon: Landmark },
  { href: '/wallet', label: 'Wallet', icon: Wallet },
  { href: '/verify', label: 'Verify', icon: ScanLine },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xl">
      <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto] items-center gap-y-2 px-3 py-2.5 sm:px-5 lg:grid-cols-[1fr_auto_1fr] lg:py-3">
        <Link href="/" className="flex items-center gap-2 justify-self-start text-lg font-extrabold tracking-tight sm:text-xl">
          <span aria-hidden="true" className="size-8 bg-[url('/icon.svg')] bg-cover sm:size-9" />
          CertTrust
        </Link>

        <nav aria-label="Main" className="order-last col-span-2 grid w-full max-w-lg grid-cols-4 justify-self-center rounded-2xl border border-slate-200 bg-slate-100/80 p-1 lg:order-none lg:col-span-1 lg:flex lg:rounded-full">
          {destinations.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + '/');
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl text-xs font-bold transition-colors sm:flex-row sm:gap-2 sm:text-sm lg:rounded-full lg:px-5 ${
                  active
                    ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-600 hover:bg-white/70 hover:text-brand-800'
                }`}
              >
                <Icon aria-hidden="true" size={17} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="account-controls flex items-center justify-self-end gap-2">
          <SignedIn>
            <UserDropdown />
            <SignOutButton className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
              Sign out
            </SignOutButton>
          </SignedIn>
          <SignedOut>
            <SignInButton className="rounded-full bg-slate-900 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-800 cursor-pointer">
              Sign in
            </SignInButton>
          </SignedOut>
        </div>
      </div>
    </header>
  );
}
