'use client';

import {
  SignInButton,
  SignOutButton,
  SignedIn,
  SignedOut,
  UserDropdown,
} from '@thunderid/nextjs';
import { Award, CheckCircle2, ShieldCheck, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Navbar() {
  const pathname = usePathname();

  const navLink = (href: string, label: string, Icon: typeof Award) => {
    const active = pathname === href || (href !== '/' && pathname.startsWith(href));
    return (
      <Link
        href={href}
        aria-current={active ? 'page' : undefined}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
          active
            ? 'bg-brand-50 text-brand-800 border border-brand-200'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        <Icon className="h-4 w-4" />
        {label}
      </Link>
    );
  };

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 gap-2">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2 font-bold text-slate-900 text-xl tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-700 text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span>CertTrust</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navLink('/issuer', 'Issuer Console', Award)}
            {navLink('/wallet', 'Student Wallet', Wallet)}
            {navLink('/verify', 'Verify', CheckCircle2)}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <SignedIn>
            <UserDropdown />
            <SignOutButton className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
              Sign out
            </SignOutButton>
          </SignedIn>
          <SignedOut>
            <SignInButton className="rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-800 cursor-pointer">
              Sign in
            </SignInButton>
          </SignedOut>
        </div>
      </div>

      <div className="flex justify-center md:hidden border-t border-slate-100 px-1 py-2 gap-1 overflow-x-auto">
        {navLink('/issuer', 'Issuer', Award)}
        {navLink('/wallet', 'Wallet', Wallet)}
        {navLink('/verify', 'Verify', CheckCircle2)}
      </div>
    </header>
  );
}
