import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  Building2,
  FileBadge,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  ScanLine,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
export const metadata = {
  title: 'ThunderID Community Challenge',
  description:
    'Explore CertTrust in two minutes. Sign a sample, test the drafting agent and verify a selective presentation.',
};
const flows = [
  [
    'Who can issue a certificate?',
    [
      [Building2, 'Registrar', 'Signs in with ThunderID using an authorization code and PKCE.'],
      [KeyRound, 'ThunderID', 'Issues an access token with the account’s roles and permissions.'],
      [
        ShieldCheck,
        'CertTrust API',
        'Validates the token with ThunderID’s public keys, then checks issuer access and organization.',
      ],
      [
        FileBadge,
        'Certificate',
        'Signs the record and salted field commitments with Ed25519. PostgreSQL tracks revocation.',
      ],
    ],
  ],
  [
    'What can the assistant do?',
    [
      [
        Bot,
        'Draft assistant',
        'Uses its own OAuth client credentials. No registrar password is shared.',
      ],
      [KeyRound, 'ThunderID', 'Grants the service a single scope, certtrust:drafts:create.'],
      [
        LockKeyhole,
        'Permission check',
        'CertTrust verifies the service token, its audience and its exact scope.',
      ],
      [
        Building2,
        'Human review',
        'The issuer checks the proposed text and signs under their own account.',
      ],
    ],
  ],
  [
    'How does a profile presentation work?',
    [
      [
        Fingerprint,
        'Browser wallet',
        'Generates a holder key and signs a fresh nonce. The private key stays in the browser.',
      ],
      [
        FileBadge,
        'OpenID4VCI',
        'ThunderID issues a short-lived SD-JWT with separately disclosable first and family names.',
      ],
      [
        Wallet,
        'OpenID4VP',
        'The holder approves the first name. The wallet binds the proof to the challenge and encrypts it.',
      ],
      [
        ScanLine,
        'Result',
        'ThunderID verifies the presentation. CertTrust checks the signed result and transaction ID.',
      ],
    ],
  ],
] as const;
export default function Challenge() {
  return (
    <>
      <section className="hero text-white">
        <div className="relative mx-auto max-w-6xl px-5 py-14 grid items-center gap-9 lg:grid-cols-[.9fr_1.1fr]">
          <div>
            <p className="mb-5 text-sm font-bold text-violet-200">ThunderID Community Challenge</p>
            <h1 className="font-extrabold text-white">
              Prove the course.
              <br />
              <span>Keep the grade private.</span>
            </h1>
            <p className="mt-5 max-w-md leading-7 text-violet-100">
              A recruiter needs proof of completion. A student wants to keep their results private. Try
              both sides of the exchange in CertTrust.
            </p>
            <Link
              className="mt-7 inline-flex justify-center items-center gap-2 rounded-full bg-[#fff] px-6 py-3 font-bold text-indigo-950"
              href="/demo"
            >
              Start the demo <ArrowRight size={17} />
            </Link>
          </div>
          <div>
            <video
              className="aspect-video w-full rounded-2xl border border-white/25 bg-indigo-950 shadow-2xl"
              controls
              playsInline
              preload="metadata"
              poster="/walkthrough.jpg"
              src="/certtrust-demo.mp4"
              aria-label="Two-minute narrated CertTrust walkthrough"
            >
              <track kind="captions" src="/walkthrough.vtt" srcLang="en" label="English" />
            </video>
            <p className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-violet-100">
              <span>02:00 · English narration</span>
              <a className="underline" href="/transcript.txt">
                Read transcript
              </a>
            </p>
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-5 py-12 space-y-12">
        <section>
          <h2 className="text-3xl font-extrabold mb-6">Three things to try</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {(
              [
                [
                  '01',
                  'Test a signature',
                  'Sign Robotics, hide the grade and verify. Change the course and try again.',
                  '/demo',
                  'No account',
                ],
                [
                  '02',
                  'Check agent permissions',
                  'Run the live ThunderID check. Compare Draft and Issue without changing a record.',
                  '/demo#agent',
                  'No account',
                ],
                [
                  '03',
                  'Present a first name',
                  'Use your ThunderID profile to collect a credential and present just one name.',
                  '/credentials',
                  'Account required',
                ],
              ] as const
            ).map(([n, title, copy, href, tag]) => (
              <Link
                className="group rounded-3xl border border-slate-200 bg-white p-6 hover:shadow-md"
                key={n}
                href={href}
              >
                <div className="flex items-center justify-between text-brand-700 text-sm font-bold">
                  {n} · {tag}
                  <ArrowRight size={18} />
                </div>
                <h3 className="mt-6 text-xl font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p>
              </Link>
            ))}
          </div>
        </section>
        <section id="architecture" className="scroll-mt-32 space-y-6">
          <h2 className="text-3xl font-extrabold">Where ThunderID fits</h2>
          {flows.map(([title, steps]) => (
            <figure key={title} className="rounded-3xl border border-slate-200 bg-white p-6">
              <figcaption className="font-bold text-xl mb-6">{title}</figcaption>
              <ol className="grid gap-8 md:grid-cols-4">
                {steps.map(([Icon, name, copy], i) => (
                  <li key={name} className="relative rounded-2xl bg-brand-50 p-4">
                    <Icon className="text-brand-700" size={24} />
                    <h3 className="mt-3 font-bold">{name}</h3>
                    <p className="mt-2 text-sm text-slate-600 leading-6 [overflow-wrap:anywhere]">
                      {copy}
                    </p>
                    {i < 3 && (
                      <ArrowRight
                        aria-hidden
                        className="absolute left-1/2 -bottom-7 rotate-90 text-brand-700 md:left-auto md:-right-7 md:top-1/2 md:rotate-0"
                        size={21}
                      />
                    )}
                  </li>
                ))}
              </ol>
            </figure>
          ))}
          <p className="text-sm text-slate-600">
            The profile credential proves an account attribute only. Course certificates use a separate
            signing key and live revocation checks.
          </p>
        </section>
        <div className="flex flex-wrap gap-6 font-bold text-brand-700">
          <Link href="/blog">Build story →</Link>
          <a href="https://github.com/AmjadAzward/cert-trust">Source code →</a>
          <a href="https://github.com/AmjadAzward/cert-trust/blob/main/docs/architecture.md">
            Sequence diagrams →
          </a>
        </div>
      </div>
    </>
  );
}
