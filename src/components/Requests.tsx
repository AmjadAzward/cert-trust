'use client';
import { useState } from 'react';
export function Requests({ id, issuer = false }: { id?: string; issuer?: boolean }) {
  const [rows, set] = useState<
    { id: string; kind: string; note: string; closed_at: string | null; certificate_code: string }[]
  >([]);
  const [msg, say] = useState('');
  async function load() {
    try {
      const r = await fetch('/api/requests' + (issuer ? '?issuer' : ''));
      if (!r.ok) throw Error();
      const items = await r.json();
      set(items);
      say(items.length ? '' : 'No requests yet.');
    } catch {
      say('Unable to load requests.');
    }
  }
  async function send(body: object) {
    try {
      const r = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw Error();
      if (id) {
        say('Request sent. Check Certificate requests for updates.');
      } else await load();
    } catch {
      say('Could not save. Check for an existing request.');
    }
  }
  return (
    <details
      className="rounded-2xl bg-white p-4 border border-slate-200 text-sm no-print"
      onToggle={(e) => {
        if (!id && e.currentTarget.open) void load();
      }}
    >
      <summary className="font-bold cursor-pointer">
        {id ? 'Request a change' : 'Certificate requests'}
      </summary>
      {id ? (
        <form
          className="mt-3 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send({ id, ...Object.fromEntries(new FormData(e.currentTarget)) });
          }}
        >
          <select aria-label="Request type" name="kind">
            <option>Correction</option>
            <option>Renewal</option>
            <option>Replacement</option>
          </select>
          <textarea
            required
            maxLength={400}
            className="p-3 rounded-lg border"
            name="note"
            placeholder="What should the issuer review?"
          />
          <button className="font-bold text-brand-700">Send request</button>
        </form>
      ) : (
        <>
          <button onClick={load} className="my-2 text-brand-700">
            Refresh
          </button>
          {rows.map((r) => (
            <div key={r.id} className="border-t py-3 break-words">
              <strong>
                {r.certificate_code} · {r.kind} · {r.closed_at ? 'Closed' : 'Open'}
              </strong>
              <p>{r.note}</p>
              {issuer && !r.closed_at && (
                <button
                  className="text-brand-700 font-bold"
                  onClick={() => send({ kind: 'Close', id: r.id })}
                >
                  Mark reviewed and close
                </button>
              )}
            </div>
          ))}
        </>
      )}
      <p aria-live="polite">{msg}</p>
    </details>
  );
}
