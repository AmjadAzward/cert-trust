import { LandingSections } from '@/components/LandingSections';
import { T } from '@/components/Preferences';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BadgeCheck,
  Landmark,
  ScanLine,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';

const roles = [
  {
    href: '/issuer',
    icon: Landmark,
    title: 'Issuer console',
    description: 'Create templates, issue signed certificates and revoke credentials when needed.',
  },
  {
    href: '/wallet',
    icon: Wallet,
    title: 'Student wallet',
    description: 'Keep your certificates together and choose which details to share by link or QR code.',
  },
  {
    href: '/verify',
    icon: ScanLine,
    title: 'Verify a certificate',
    description: 'Check a certificate’s signature and revocation status without signing in.',
  },
];

function SampleCertificate() {
  return (
    <div className="sample" aria-hidden="true">
      <svg className="orbit" viewBox="0 0 600 600" fill="none">
        {[194, 232, 270].map((r) => (
          <circle key={r} cx="300" cy="300" r={r} stroke="white" strokeOpacity=".18" />
        ))}
        <g fill="#dacaff">
          <circle cx="300" cy="68" r="4" />
          <circle cx="68" cy="300" r="3" />
          <circle cx="462" cy="516" r="4" />
        </g>
      </svg>
      <div className="paper">
        <svg viewBox="0 0 400 260" fill="none" className="absolute inset-0">
          {Array.from({ length: 38 }, (_, i) => (
            <path
              key={i}
              stroke="#8662ef"
              opacity=".32"
              strokeWidth=".65"
              d={`M-5 ${177 + i * 2.8} C150 ${310 - i * 4},230 ${100 + i * 7},410 ${210 - i * 3}`}
            />
          ))}
        </svg>
        <div className="flex items-center gap-2 font-extrabold text-brand-700">
          <Landmark size="1.5em" /> Westbridge University
        </div>
        <p className="mt-[8%] uppercase tracking-[.19em] text-[.76em] font-bold text-slate-500">
          Certificate of completion
        </p>
        <p className="font-serif text-[2.45em] tracking-tight">Amelia Chen</p>
        <p className="font-semibold text-slate-600">Applied Data Science</p>
        <Award className="seal" strokeWidth={1.5} />
        <svg
          viewBox="0 0 100 34"
          className="absolute bottom-[10%] w-1/4"
          fill="none"
          stroke="currentColor"
        >
          <path d="M2 30Q54 -22 32 20T44 12Q40 30 56 14T60 19L92 12M6 23L75 18" />
        </svg>
      </div>
      <div className="verified">
        <BadgeCheck fill="#0b9977" color="white" size="1.8em" />
        Verified
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="mx-auto max-w-6xl px-5 grid items-center gap-10 lg:grid-cols-[1.2fr_1fr] py-12 lg:py-24">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-violet-100 text-xs font-semibold">
              <ShieldCheck size={16} className="text-violet-300" /> <T>{'Secured by ThunderID'}</T>
            </div>
            <h1 className="mt-6 text-white font-extrabold">
              <T>{'Digital certificates.'}</T>
              <br />
              <span className="text-violet-300">
                <T>{'Instant trust.'}</T>
              </span>
            </h1>
            <p className="mt-6 max-w-lg text-slate-300 sm:text-lg leading-relaxed">
              <T>
                {
                  'Issue signed credentials, share only what you choose and verify any CertTrust certificate in seconds.'
                }
              </T>
            </p>
            <div className="flex flex-wrap gap-3 mt-8 text-sm font-bold">
              <Link
                href="/verify"
                className="inline-flex gap-3 items-center rounded-full bg-brand-600 hover:bg-brand-700 text-white px-5 py-3.5"
              >
                <T>{'Verify a certificate'}</T> <ArrowRight size={17} />
              </Link>
              <Link
                href="/wallet"
                className="inline-flex gap-2 items-center rounded-full border border-white/25 bg-white/5 text-white hover:bg-white/15 px-5 py-3.5"
              >
                <Wallet size={17} />
                <T>{'Open wallet'}</T>
              </Link>
            </div>
            <Link
              href="/demo"
              className="mt-5 inline-block text-sm font-bold text-violet-200 hover:text-white"
            >
              <T>{'Try the interactive demo →'}</T>
            </Link>
            <Link
              className="mt-4 inline-block text-sm font-bold text-violet-200 hover:text-white sm:ml-5"
              href="/challenge"
            >
              Challenge walkthrough →
            </Link>
          </div>
          <SampleCertificate />
        </div>
      </section>
      <section
        aria-label="CertTrust tools"
        className="relative mx-auto max-w-6xl px-5 -mt-6 pb-14 grid gap-5 md:grid-cols-3"
      >
        {roles.map(({ href, icon: Icon, title, description }) => (
          <Link
            key={href}
            href={href}
            className="role rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <Icon size={46} className="rounded-xl p-2.5" />
              <ArrowUpRight
                className="text-slate-500 rounded-full border border-slate-200 p-2"
                size={36}
              />
            </div>
            <h2 className="mt-5 mb-2 text-xl font-extrabold">
              <T>{title}</T>
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              <T>{description}</T>
            </p>
          </Link>
        ))}
      </section>
      <LandingSections />
    </>
  );
}
