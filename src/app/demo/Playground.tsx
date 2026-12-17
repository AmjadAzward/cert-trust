'use client';
import { useState } from 'react';
import { Bot } from 'lucide-react';
const scopes = {
  Draft: 'drafts:create',
  Issue: 'certificates:issue',
  Revoke: 'certificates:revoke',
  Templates: 'templates:manage',
};
export function Playground() {
  const [action, select] = useState<keyof typeof scopes>('Draft');
  const [live, setLive] = useState<Record<string, boolean>>();
  const [status, setStatus] = useState('');
  async function check() {
    setStatus('Checking…');
    try {
      const res = await fetch('/api/playground', { method: 'POST' });
      if (!res.ok) throw Error();
      setLive(await res.json());
      setStatus('ThunderID token verified for this snapshot.');
    } catch {
      setLive(undefined);
      setStatus('Live check unavailable. Showing sample permissions.');
    }
  }
  const allowed = live ? live[action] : action === 'Draft';
  return (
    <section className="bg-white border border-slate-200 p-6 rounded-3xl space-y-4" id="agent">
      <h2 className="text-2xl flex items-center gap-3 font-bold">
        <Bot /> Agent playground
      </h2>
      <p className="text-sm text-slate-600">
        The drafting assistant has its own identity. Pick an action to test its permissions. This check
        never changes a certificate.
      </p>
      <div className="flex gap-2 flex-wrap">
        {(Object.keys(scopes) as (keyof typeof scopes)[]).map((key) => (
          <button
            key={key}
            aria-pressed={action === key}
            onClick={() => select(key)}
            className="px-4 py-2 rounded-full font-bold bg-slate-100 aria-pressed:bg-brand-700 aria-pressed:text-white"
          >
            {key}
          </button>
        ))}
      </div>
      <div
        aria-live="polite"
        className={
          'rounded-xl p-4 break-words ' +
          (allowed ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900')
        }
      >
        <strong>
          {live ? 'Live snapshot' : 'Example'} · {allowed ? 'Allowed' : 'Denied'}
        </strong>
        <p className="text-sm mt-1">
          Requires <code>certtrust:{scopes[action]}</code>
        </p>
      </div>
      <button className="text-brand-700 font-bold" disabled={status === 'Checking…'} onClick={check}>
        Check live ThunderID permissions →
      </button>
      <p className="text-sm" aria-live="polite">
        {status}
      </p>
    </section>
  );
}
