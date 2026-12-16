import { ArrowRight, Check, Plus, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { T } from './Preferences';

const questions = [
  [
    'Do I need an account to verify a certificate?',
    'No. Paste a CertTrust link or scan its QR code to check the signature and current status.',
  ],
  [
    'Can I prove completion without sharing my grade?',
    'Yes. When you create a wallet link, leave the grade hidden. The signed name, course and public summary remain visible.',
  ],
  [
    'What happens if I disable a link?',
    'Future checks through that link stop working. Copies already downloaded or saved by recipients remain with them.',
  ],
  [
    'Can the drafting assistant issue certificates?',
    'No. The assistant suggests wording. Issuing and revoking credentials require separate issuer permissions.',
  ],
];

export function LandingSections() {
  return (
    <div className="mx-auto max-w-6xl space-y-16 px-5 pb-16">
      <section className="grid items-center gap-9 rounded-[2rem] border border-slate-200 bg-white p-6 sm:p-10 lg:grid-cols-2 lg:p-12">
        <div>
          <p className="mb-4 text-xs font-extrabold uppercase tracking-widest text-brand-700">
            <T>How it works</T>
          </p>
          <h2 className="text-3xl font-extrabold sm:text-4xl">
            <T>Share the course. Keep the grade private.</T>
          </h2>
          <ol className="my-7 space-y-5">
            {[
              'An institute signs the certificate.',
              'The student chooses which fields to share.',
              'The recipient checks the signature and status.',
            ].map((line, i) => (
              <li key={line} className="flex items-center gap-3 text-sm font-semibold text-slate-600">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-800">
                  0{i + 1}
                </span>
                <T>{line}</T>
              </li>
            ))}
          </ol>
          <Link href="/demo" className="inline-flex items-center gap-2 font-bold text-brand-700">
            <T>Explore all three roles</T> <ArrowRight size={17} />
          </Link>
        </div>
        <div className="rounded-3xl bg-linear-to-br from-indigo-950 via-violet-800 to-violet-600 p-4 text-white sm:p-9">
          <p className="mb-6 flex items-center gap-2 text-sm font-bold">
            <ShieldCheck /> <T>Sample disclosure</T>
          </p>
          {['Alex Lee', 'Data Science', 'Grade hidden'].map((field, index) => (
            <div
              key={field}
              className="mt-2 flex items-center justify-between rounded-xl border border-white/15 bg-white/10 p-4 text-sm"
            >
              <span className={index === 2 ? 'text-violet-200' : ''}>
                <T>{field}</T>
              </span>
              {index === 2 ? (
                <span className="tracking-widest">••••</span>
              ) : (
                <Check size={19} className="text-emerald-200" />
              )}
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-6 lg:grid-cols-[1fr_1.7fr]">
        <h2 className="text-3xl font-extrabold">
          <T>Common questions</T>
        </h2>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question} className="group border-b border-slate-200">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-5 font-bold">
                <T>{question}</T>
                <Plus size={20} className="shrink-0 text-brand-700 group-open:rotate-45" />
              </summary>
              <p className="pb-6 text-sm leading-relaxed text-slate-600">
                <T>{answer}</T>
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
