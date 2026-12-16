'use client';
import { T } from '@/components/Preferences';

import { useState } from 'react';
import Link from 'next/link';

const bytes = (text: string) => new TextEncoder().encode(text);
const hash = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(text)))).join('-');

export function Demo() {
  const [showGrade, setShowGrade] = useState(false);
  const [tamper, setTamper] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  async function verify() {
    setBusy(true);
    try {
      const key = (await crypto.subtle.generateKey('Ed25519', false, [
        'sign',
        'verify',
      ])) as CryptoKeyPair;
      const salt = crypto.randomUUID();
      const data = { name: 'Alex Lee', course: 'Data Science', grade: await hash(salt + 'A') };
      const signature = await crypto.subtle.sign('Ed25519', key.privateKey, bytes(JSON.stringify(data)));
      const presented = { ...data, course: tamper ? 'Computer Science' : data.course };
      const valid = await crypto.subtle.verify(
        'Ed25519',
        key.publicKey,
        signature,
        bytes(JSON.stringify(presented)),
      );
      const matches = !showGrade || presented.grade === (await hash(salt + 'A'));
      setResult(
        !valid || !matches
          ? 'Invalid signature. The course was changed after signing.'
          : revoked
            ? 'Revoked. The signature is authentic but the issuer withdrew the certificate.'
            : 'Verified. The signature and disclosed details match.',
      );
    } catch {
      setResult('This demo requires a browser with Ed25519 WebCrypto support.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-linear-to-br from-indigo-950 to-violet-700 p-8 text-white">
        <p className="text-xs uppercase tracking-widest">01 · Issuer · Sample University</p>
        <h2 className="my-3 font-serif text-4xl">Alex Lee</h2>
        <p>Data Science · Grade A</p>
      </div>
      <fieldset
        disabled={busy}
        onChange={() => setResult('')}
        className="space-y-4 rounded-2xl bg-white p-6 shadow-sm"
      >
        <h2 className="font-bold">
          <T>{'02 · Choose what to share'}</T>
        </h2>
        <label className="flex gap-3">
          <input type="checkbox" checked={showGrade} onChange={(e) => setShowGrade(e.target.checked)} />
          <T>{'Include grade'}</T>
        </label>
        <h2 className="font-bold">
          <T>{'03 · Test verification'}</T>
        </h2>
        <label className="flex gap-3">
          <input type="checkbox" checked={tamper} onChange={(e) => setTamper(e.target.checked)} />
          <T>{'Change the course after signing'}</T>
        </label>
        <label className="flex gap-3">
          <input type="checkbox" checked={revoked} onChange={(e) => setRevoked(e.target.checked)} />
          <T>{'Simulate issuer revocation'}</T>
        </label>
        <p className="rounded-xl bg-slate-50 p-4 text-sm">
          Verifier sees Alex Lee · {tamper ? 'Computer Science' : 'Data Science'} ·{' '}
          <T>{showGrade ? 'Grade A' : 'Grade hidden'}</T>
        </p>
        <button className="rounded-xl bg-brand-700 px-5 py-3 font-bold text-white" onClick={verify}>
          <T>{'Verify sample'}</T>
        </button>
        <p role="status" className="font-bold">
          <T>{result}</T>
        </p>
      </fieldset>
      <Link className="block font-bold text-brand-700" href="/verify">
        <T>{'Verify a real certificate →'}</T>
      </Link>
    </div>
  );
}
