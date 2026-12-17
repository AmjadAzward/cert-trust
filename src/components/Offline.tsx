'use client';
import { useState } from 'react';
export function Offline({ items }: { items: string[][] }) {
  const [message, say] = useState('');
  return (
    <details className="no-print rounded-2xl border border-slate-200 bg-white p-4 text-sm">
      <summary className="font-bold cursor-pointer">Offline wallet</summary>
      <p className="my-3">
        Install CertTrust from your browser menu. Saving replaces the encrypted copy on this device.
        Titles, institutions and codes remain after sign-out until removed. Use a unique passphrase.
      </p>
      <form
        className="flex gap-3 flex-wrap"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          try {
            if (!navigator.serviceWorker) throw Error();
            await navigator.serviceWorker.ready;
            const salt = crypto.getRandomValues(new Uint8Array(16)),
              iv = crypto.getRandomValues(new Uint8Array(12));
            const encode = (s: string) => new TextEncoder().encode(s);
            const material = await crypto.subtle.importKey(
              'raw',
              encode(String(new FormData(form).get('phrase'))),
              'PBKDF2',
              false,
              ['deriveKey'],
            );
            const key = await crypto.subtle.deriveKey(
              { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
              material,
              { name: 'AES-GCM', length: 256 },
              false,
              ['encrypt'],
            );
            const data = await crypto.subtle.encrypt(
              { name: 'AES-GCM', iv },
              key,
              encode(JSON.stringify({ time: Date.now(), items })),
            );
            localStorage.setItem(
              'ct-offline',
              JSON.stringify({ salt: [...salt], iv: [...iv], data: [...new Uint8Array(data)] }),
            );
            form.reset();
            say('Saved. Reopen the app offline to unlock.');
          } catch {
            say('Could not save the wallet on this browser.');
          }
        }}
      >
        <input
          name="phrase"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          aria-label="Offline passphrase"
          placeholder="At least 12 characters"
          className="border rounded-xl p-2 max-w-full"
        />
        <button className="font-bold text-brand-700">Save offline</button>
        <a className="self-center underline" href="/offline.html">
          View or remove copy
        </a>
      </form>
      <p role="status">{message}</p>
    </details>
  );
}
