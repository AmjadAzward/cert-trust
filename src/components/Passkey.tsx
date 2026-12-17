'use client';
import { useState, useEffect } from 'react';
import { KeyRound } from 'lucide-react';
async function post(action: string, response?: unknown, code?: string) {
  const res = await fetch('/api/passkey', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, response, code }),
  });
  if (!res.ok) throw Error();
  return res.json();
}
export function Passkey({ locked = false }: { locked?: boolean }) {
  const [enabled, setEnabled] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [code, setCode] = useState('');
  useEffect(() => {
    if (!locked)
      post('status')
        .then((data) => setEnabled(data.enabled))
        .catch(() => setMessage('Could not check passkey settings.'));
  }, [locked]);
  async function run(action: string) {
    setBusy(true);
    try {
      if (action === 'recover') {
        await post(action, null, code);
        location.reload();
        return;
      }
      const { startRegistration, startAuthentication } = await import('@simplewebauthn/browser');
      const optionsJSON = await post(action);
      const response =
        action === 'register'
          ? await startRegistration({ optionsJSON })
          : await startAuthentication({ optionsJSON });
      const data = await post(action, response);
      if (locked) {
        location.reload();
        return;
      }
      setEnabled(!!data.recovery);
      setMessage(
        data.recovery
          ? 'Save this recovery code privately now. It is shown once. ' + data.recovery
          : 'Passkey protection disabled.',
      );
    } catch {
      setMessage('Could not complete verification. Try again on the registered device.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mx-auto max-w-xl space-y-4 rounded-3xl bg-brand-50 p-6 my-6 text-brand-900">
      <h2 className="flex items-center gap-2 font-bold">
        <KeyRound /> {locked ? 'Unlock your workspace' : 'Two-step sign-in'}
      </h2>
      <p className="text-sm">
        Use a passkey after ThunderID sign-in. Only one session stays unlocked at a time. Renewed tokens
        require another check.
      </p>
      <button
        type="button"
        disabled={busy || (!locked && enabled === undefined)}
        className="rounded-full bg-brand-700 px-5 py-3 text-white font-bold"
        onClick={() => run(locked ? 'unlock' : enabled ? 'disable' : 'register')}
      >
        {locked ? 'Verify passkey' : enabled ? 'Disable passkey' : 'Enable passkey'}
      </button>
      {locked && (
        <details>
          <summary>Lost your passkey?</summary>
          <input
            className="w-full my-3 p-3"
            type="password"
            placeholder="Recovery code"
            aria-label="Recovery code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button type="button" disabled={busy || !code} onClick={() => run('recover')}>
            Use recovery code and disable passkey
          </button>
        </details>
      )}
      <p role="status" className="break-all text-sm">
        {message}
      </p>
    </section>
  );
}
