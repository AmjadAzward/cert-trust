'use client';
import { useEffect, useState } from 'react';
const names = {
  apple: 'Apple Wallet',
  google: 'Google Wallet',
  openid4vci: 'Collect credential',
  openid4vp: 'Present a credential',
};
type Service = keyof typeof names;
let available: Promise<Service[]> | undefined;
export function Connections({ id }: { id?: string }) {
  const [options, set] = useState<Service[]>([]),
    [message, say] = useState('');
  useEffect(() => {
    available ??= fetch('/api/connections')
      .then(async (r) => {
        const data = await r.json();
        return Array.isArray(data) ? data : [];
      })
      .catch(() => []);
    available.then(set);
  }, []);
  async function start(service: Service) {
    if (
      id &&
      !confirm('Send this verification link and its disclosed details to the configured wallet service?')
    )
      return;
    say('Connecting…');
    try {
      const r = await fetch('/api/connections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service, id }),
      });
      if (!r.ok) throw Error();
      if (service === 'apple') {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(await r.blob());
        link.download = 'CertTrust.pkpass';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      } else location.assign((await r.json()).url);
      say('');
    } catch {
      say('Check your sign-in and try again.');
    }
  }
  return (
    <>
      {options
        .filter((k) => (id ? k !== 'openid4vp' : k === 'openid4vp'))
        .map((k) => (
          <button
            key={k}
            type="button"
            className="text-brand-700 font-bold text-sm"
            onClick={() => start(k)}
          >
            {names[k]}
          </button>
        ))}
      {message && <p role="status">{message}</p>}
    </>
  );
}
