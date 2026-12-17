'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BadgeCheck, CircleX, Landmark, RotateCcw, ScanLine, Wallet } from 'lucide-react';
import { T } from '@/components/Preferences';

const bytes = (text: string) => new TextEncoder().encode(text);
async function commitGrade(salt: string, grade: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(salt + grade))))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('');
}

async function sign(course: string) {
  const keys = (await crypto.subtle.generateKey('Ed25519', false, ['sign', 'verify'])) as CryptoKeyPair;
  const salt = crypto.randomUUID();
  const record = { name: 'Alex Lee', course, grade: await commitGrade(salt, 'A') };
  const signature = await crypto.subtle.sign('Ed25519', keys.privateKey, bytes(JSON.stringify(record)));
  return { record, signature, salt, publicKey: keys.publicKey };
}
const steps = [
  ['Issuer', Landmark],
  ['Wallet', Wallet],
  ['Verify', ScanLine],
] as const;

export function Demo() {
  const [step, setStep] = useState(0);
  const [course, setCourse] = useState('Data Science');
  const [sample, setSample] = useState<Awaited<ReturnType<typeof sign>>>();
  const [showGrade, setShowGrade] = useState(false);
  const [tamper, setTamper] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const shownCourse = step === 2 && tamper ? 'Altered course' : course;

  async function advance() {
    setBusy(true);
    setResult('');
    try {
      if (step === 0) {
        setSample(await sign(course));
        setStep(1);
      } else if (step === 1) setStep(2);
      else if (sample) {
        const presented = { ...sample.record, course: shownCourse };
        const valid = await crypto.subtle.verify(
          'Ed25519',
          sample.publicKey,
          sample.signature,
          bytes(JSON.stringify(presented)),
        );
        const matches = !showGrade || presented.grade === (await commitGrade(sample.salt, 'A'));
        setResult(
          !valid || !matches
            ? 'Invalid signature. The course was changed after signing.'
            : revoked
              ? 'Revoked. The signature is authentic but the issuer withdrew the certificate.'
              : 'Verified. The signature and disclosed details match.',
        );
      }
    } catch {
      setResult('This demo requires a browser with Ed25519 WebCrypto support.');
    } finally {
      setBusy(false);
    }
  }
  function reset() {
    setStep(0);
    setSample(undefined);
    setShowGrade(false);
    setTamper(false);
    setRevoked(false);
    setResult('');
    setCourse('Data Science');
  }
  const valid = result.startsWith('Verified.');
  return (
    <div className="space-y-5">
      <ol className="grid grid-cols-3 gap-2">
        {steps.map(([name, Icon], index) => (
          <li
            key={name}
            aria-current={index === step ? 'step' : undefined}
            className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white px-1 py-3 text-xs font-bold aria-[current=step]:border-brand-300 aria-[current=step]:bg-brand-50 aria-[current=step]:text-brand-800 sm:flex-row sm:justify-center sm:text-sm"
          >
            <Icon size={18} />
            <T>{name}</T>
          </li>
        ))}
      </ol>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-3xl bg-linear-to-br from-indigo-950 to-violet-700 p-7 text-white">
          <p className="flex items-center gap-2 text-sm font-bold">
            <Landmark size={22} /> Sample University
          </p>
          <div className="my-9">
            <p className="text-xs uppercase tracking-widest text-violet-200">Sample certificate</p>
            <h2 className="my-2 font-serif text-4xl">Alex Lee</h2>
            <p>
              {shownCourse} · <T>{step === 2 && !showGrade ? 'Grade hidden' : 'Grade A'}</T>
            </p>
          </div>
          <p className="border-t border-white/20 pt-4 font-mono text-xs">
            {sample
              ? 'Original signature · ' +
                Array.from(new Uint8Array(sample.signature).slice(0, 6), (n) =>
                  n.toString(16).padStart(2, '0'),
                ).join('')
              : 'Unsigned preview'}
          </p>
        </div>
        <fieldset
          disabled={busy}
          className="min-w-0 space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          {step === 0 && (
            <>
              <h2 className="text-xl font-bold">
                <T>Issue a sample</T>
              </h2>
              <p className="text-sm text-slate-600">
                Pick a course. Signing locks in the course and creates a salted commitment to the grade.
              </p>
              <select
                aria-label="Course"
                className="w-full rounded-xl border border-slate-200 p-3"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
              >
                <option>Data Science</option>
                <option>Digital Design</option>
                <option>Robotics</option>
              </select>
            </>
          )}
          {step === 1 && (
            <>
              <h2 className="text-xl font-bold">
                <T>02 · Choose what to share</T>
              </h2>
              <label className="flex gap-3">
                <input
                  type="checkbox"
                  checked={showGrade}
                  onChange={(e) => setShowGrade(e.target.checked)}
                />
                <T>Include grade</T>
              </label>
              <p className="rounded-xl bg-slate-50 p-4 text-sm">
                Verifier sees Alex Lee · {course} · <T>{showGrade ? 'Grade A' : 'Grade hidden'}</T>
              </p>
            </>
          )}
          {step === 2 && (
            <>
              <h2 className="text-xl font-bold">
                <T>03 · Test verification</T>
              </h2>
              <p className="text-sm text-slate-600">
                Try the original, then change a detail and verify again using the same signature.
              </p>
              <label className="flex gap-3">
                <input
                  type="checkbox"
                  checked={tamper}
                  onChange={(e) => {
                    setTamper(e.target.checked);
                    setResult('');
                  }}
                />
                <T>Change the course after signing</T>
              </label>
              <label className="flex gap-3">
                <input
                  type="checkbox"
                  checked={revoked}
                  onChange={(e) => {
                    setRevoked(e.target.checked);
                    setResult('');
                  }}
                />
                <T>Simulate issuer revocation</T>
              </label>
            </>
          )}
          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 p-3 font-bold text-white"
            onClick={advance}
          >
            <T>{['Sign sample', 'Share sample', 'Verify sample'][step]}</T>
            <ArrowRight size={17} />
          </button>
          {step > 0 && (
            <button className="flex items-center gap-2 text-sm font-bold text-slate-600" onClick={reset}>
              <RotateCcw size={15} />
              <T>Start over</T>
            </button>
          )}
        </fieldset>
      </div>
      <div role="status">
        {result && (
          <div
            className={`flex items-center gap-3 rounded-2xl p-5 font-bold ${valid ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'}`}
          >
            {valid ? <BadgeCheck /> : <CircleX />}
            <T>{result}</T>
          </div>
        )}
      </div>
      {sample && (
        <details className="rounded-2xl bg-white border border-slate-200 p-5">
          <summary className="cursor-pointer font-bold text-brand-700">
            Explore the cryptographic proof
          </summary>
          <ol className="grid gap-3 mt-4 text-sm sm:grid-cols-3">
            {[
              [
                '1 · SHA-256',
                showGrade ? 'Grade A + salt disclosed' : 'Grade and salt hidden',
                sample.record.grade,
              ],
              [
                '2 · Ed25519',
                shownCourse,
                Array.from(new Uint8Array(sample.signature), (b) =>
                  b.toString(16).padStart(2, '0'),
                ).join(''),
              ],
              [
                '3 · Verification',
                result || 'Run Verify sample to test this proof.',
                revoked ? 'Issuer status: revoked' : 'Issuer status: active',
              ],
            ].map(([label, description, data]) => (
              <li key={label} className="rounded-xl p-3 bg-brand-50 space-y-2">
                <strong>{label}</strong>
                <p>{description}</p>
                <code className="break-all text-xs">{data}</code>
              </li>
            ))}
          </ol>
          <p className="text-sm mt-3">
            The signature covers the name, course and grade hash. Edit the course and verify again to
            see why the same signature fails.
          </p>
          {showGrade && <code className="text-xs break-all">Salt: {sample.salt}</code>}
        </details>
      )}
      <Link className="block font-bold text-brand-700" href="/verify">
        <T>Verify a real certificate →</T>
      </Link>
    </div>
  );
}
