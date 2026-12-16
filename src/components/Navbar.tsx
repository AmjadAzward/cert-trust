'use client';
import { T, PreferenceControls } from '@/components/Preferences';

import { SignInButton, SignOutButton, SignedIn, SignedOut, UserDropdown } from '@thunderid/nextjs';
import { ChevronRight, House, Landmark, Menu, ScanLine, Wallet, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const destinations = [
  { href: '/', label: 'Home', icon: House },
  { href: '/issuer', label: 'Issuer', icon: Landmark },
  { href: '/wallet', label: 'Wallet', icon: Wallet },
  { href: '/verify', label: 'Verify', icon: ScanLine },
];

export function Navbar() {
  const pathname = usePathname();

  const [open, setOpen] = useState(false);

  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const background = document.querySelectorAll<HTMLElement>('main:not([inert]), footer:not([inert])');
    background.forEach(element => { element.inert = true; });
    toggle.current?.focus({ preventScroll: true });
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    const desktop = window.matchMedia('(min-width: 64rem)');
    const close = () => setOpen(false);
    desktop.addEventListener('change', close);
    document.addEventListener('keydown', escape);
    return () => {
      desktop.removeEventListener('change', close);
      background.forEach(element => { element.inert = false; });
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <header
      data-menu-open={open || undefined}
      className="no-print sticky top-3 z-30 mx-auto my-3 w-[calc(100%-1.5rem)] max-w-6xl"
    >
      <div
        role={open ? 'dialog' : undefined}
        aria-modal={open || undefined}
        aria-label={open ? 'Navigation' : undefined}
        className="grid grid-cols-[1fr_auto] items-center rounded-[1.9rem] border border-slate-200 bg-white/95 px-2 py-2 shadow-[0_6px_24px_#1710390d] backdrop-blur-xl lg:grid-cols-[1fr_auto_1fr] lg:rounded-full lg:px-4 lg:py-3">
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="ml-2 flex items-center gap-2 justify-self-start text-xl font-extrabold tracking-tight"
        >
          <span aria-hidden="true" className="size-9 bg-[url('/icon.svg')] bg-cover" />
          CertTrust
        </Link>
        <button
          type="button"
          ref={toggle}
          aria-controls="site-menu"
          aria-expanded={open}
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen(!open)}
          className="grid size-11 place-items-center rounded-full bg-slate-100 text-slate-900 hover:bg-brand-50 lg:hidden"
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <div
          id="site-menu"
          className={open ? "mobile-panel lg:contents" : "hidden lg:contents"}
        >
          <nav aria-label="Main" className="grid gap-1 lg:flex">
            {destinations.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(href + '/');
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-xl px-4 text-sm font-bold transition-colors lg:gap-2 lg:rounded-full lg:px-2 xl:px-4 ${
                    active
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-brand-800'
                  }`}
                >
                  <Icon aria-hidden="true" size={17} />
                  <T>{label}</T>
                  <ChevronRight aria-hidden="true" className="ml-auto opacity-60 lg:hidden" size={19} />
                </Link>
              );
            })}
          </nav>

          <div className="account-controls mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 lg:mt-0 lg:justify-self-end lg:border-0 lg:pt-0">
            <PreferenceControls />
            <SignedIn>
              <UserDropdown />
              <SignOutButton className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                <T>{'Sign out'}</T>
              </SignOutButton>
            </SignedIn>
            <SignedOut>
              <SignInButton className="rounded-full bg-slate-900 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-800 cursor-pointer">
                <T>{'Sign in'}</T>
              </SignInButton>
            </SignedOut>
          </div>
        </div>
      </div>
    </header>
  );
}
