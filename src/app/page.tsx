import { ArrowRight, ArrowUpRight, Award, BadgeCheck, Landmark, ScanLine, ShieldCheck, Wallet } from 'lucide-react';
import Link from 'next/link';

const roles = [
  { href: '/issuer', icon: Landmark, title: 'Issuer console', description: 'Create templates, issue signed certificates and revoke credentials when needed.' },
  { href: '/wallet', icon: Wallet, title: 'Student wallet', description: 'Keep your certificates together and choose which details to share by link or QR code.' },
  { href: '/verify', icon: ScanLine, title: 'Verify a certificate', description: 'Check a certificate’s signature and revocation status without signing in.' },
];

function SampleCertificate() {
  return (
    <div className="sample" aria-hidden="true">
      <div className="paper">
        <svg viewBox="0 0 400 260" fill="none" className="absolute inset-0">
          {Array.from({ length: 38 }, (_, i) => (
            <path key={i} stroke="#8662ef" opacity=".32" strokeWidth=".65"
              d={`M-5 ${177 + i * 2.8} C150 ${310 - i * 4},230 ${100 + i * 7},410 ${210 - i * 3}`} />
          ))}
        </svg>
        <div className="flex items-center gap-2 font-extrabold text-brand-700">
          <Landmark size="1.5em" /> Westbridge University
        </div>
        <p className="mt-[8%] uppercase tracking-[.19em] text-[.76em] font-bold text-slate-500">Certificate of completion</p>
        <p className="font-serif text-[2.45em] tracking-tight">Amelia Chen</p>
        <p className="font-semibold text-slate-600">Applied Data Science</p>
        <Award className="seal" strokeWidth={1.5} />
        <svg viewBox="0 0 100 34" className="absolute bottom-[10%] w-1/4" fill="none" stroke="currentColor">
          <path d="M2 30Q54 -22 32 20T44 12Q40 30 56 14T60 19L92 12M6 23L75 18" />
        </svg>
      </div>
      <div className="verified"><BadgeCheck fill="#0b9977" color="white" size="1.8em"/>Verified</div>
    </div>
  );
}

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="mx-auto max-w-6xl px-5 grid items-center gap-10 lg:grid-cols-[1.2fr_1fr] py-14 lg:py-24">
          <div>
            <div className="inline-flex items-center gap-2 text-brand-800 text-sm font-bold">
              <ShieldCheck size={18} /> Secured by ThunderID
            </div>
            <h1 className="mt-5 font-extrabold">Digital certificates.<br/><span className="text-brand-700">Instant trust.</span></h1>
            <p className="mt-6 max-w-lg text-slate-600 text-lg leading-relaxed">
              Issue signed credentials, share only what you choose and verify any CertTrust certificate in seconds.
            </p>
            <div className="flex flex-wrap gap-3 mt-8 text-sm font-bold">
              <Link href="/verify" className="inline-flex gap-3 items-center rounded-lg bg-brand-700 hover:bg-brand-800 text-white px-5 py-3.5">Verify a certificate <ArrowRight size={17}/></Link>
              <Link href="/wallet" className="inline-flex gap-2 items-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-5 py-3.5"><Wallet size={17}/>Open wallet</Link>
            </div>
          </div>
          <SampleCertificate />
        </div>
      </section>
      <section aria-label="CertTrust tools" className="mx-auto max-w-6xl px-5 py-12 grid gap-5 md:grid-cols-3">
        {roles.map(({ href, icon: Icon, title, description }) => (
          <Link key={href} href={href} className="role rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <Icon size={46} className="rounded-xl p-2.5" />
              <ArrowUpRight className="text-slate-500" size={20}/>
            </div>
            <h2 className="mt-5 mb-2 text-xl font-extrabold">{title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
          </Link>
        ))}
      </section>
    </>
  );
}
