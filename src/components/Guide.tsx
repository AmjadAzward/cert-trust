'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
export function Guide({ student }: { student: boolean }) {
  const key = 'certtrust.tour.v1.' + (student ? 'wallet' : 'issuer');
  const [step, set] = useState(-1);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (!localStorage.getItem(key)) set(0);
      } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, [key]);
  const steps = student
    ? [
        [
          'Find your achievements',
          'Open a card in the gallery to see details. Valid certificates earn badges automatically.',
        ],
        [
          'Choose what to share',
          'Create a link with just the fields a verifier needs. Set an expiry or limit it to one use.',
        ],
        [
          'Check your link',
          'Open Verify and scan your QR code. A one-time link is consumed when you claim it.',
        ],
      ]
    : [
        [
          'Choose a template',
          'Start with the type of achievement you want to recognize. Mark sensitive fields private by default.',
        ],
        [
          'Review the draft',
          'Try the local drafting assistant. Check the recipient address and every field before issuing.',
        ],
        [
          'Manage certificates',
          'Find the record in your issued list. If a mistake slips through, revoke it and issue a corrected certificate.',
        ],
      ];
  function end() {
    set(-1);
    try {
      localStorage.setItem(key, 'done');
    } catch {}
  }
  return (
    <div className="no-print">
      {step < 0 ? (
        <button className="text-sm font-bold text-brand-700" onClick={() => set(0)}>
          Quick tour →
        </button>
      ) : (
        <section
          aria-live="polite"
          className="rounded-3xl bg-linear-to-br from-indigo-950 to-violet-700 p-6 text-white space-y-3"
        >
          <div className="flex justify-between text-sm">
            <span>Quick tour · {step + 1} / 3</span>
            <button onClick={end}>Skip tour</button>
          </div>
          <h2 className="text-2xl font-bold">{steps[step][0]}</h2>
          <p>{steps[step][1]}</p>
          <div className="flex items-center gap-4 flex-wrap">
            <button
              className="rounded-full border px-5 py-2 font-bold"
              onClick={() => (step === 2 ? end() : set(step + 1))}
            >
              {step === 2 ? 'Finish' : 'Next'}
            </button>
            {step > 0 && <button onClick={() => set(step - 1)}>Back</button>}
            <Link href="/demo">Practice with a sample →</Link>
          </div>
        </section>
      )}
    </div>
  );
}
