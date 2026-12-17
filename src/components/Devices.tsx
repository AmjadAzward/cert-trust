'use client';
import { useState } from 'react';
export function Devices() {
  const [rows, set] = useState<
    {
      device: string;
      current: boolean;
      id: string;
      revoked: string;
      seen: string;
      started: string;
      unfamiliar: boolean;
    }[]
  >([]);
  const [msg, say] = useState('');
  async function load(id?: string) {
    try {
      if (id && !(await fetch('/api/devices?id=' + id, { method: 'DELETE' })).ok) throw Error();
      const r = await fetch('/api/devices');
      if (!r.ok) throw Error();
      set(await r.json());
      say('');
    } catch {
      say('Unable to update device history.');
    }
  }
  return (
    <details
      className="rounded-xl border border-slate-200 p-4 text-sm"
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary className="font-bold cursor-pointer">Devices & sign-in history</summary>
      <p className="my-3">
        Revoke access to CertTrust on another device. ThunderID sign-in remains separate. Browser names
        are estimates.
      </p>
      {rows.map((d) => (
        <div className="border-t py-3" key={d.id}>
          <strong>
            {d.device} {d.current ? '· This device' : d.revoked ? '· Revoked' : ''}
          </strong>
          {d.unfamiliar && <p>Unfamiliar browser or device. Review this sign-in.</p>}
          <p>
            First seen {new Date(d.started).toLocaleString()} · Last used{' '}
            {new Date(d.seen).toLocaleString()}
          </p>
          {!d.current && !d.revoked && (
            <button className="font-bold text-red-700" onClick={() => load(d.id)}>
              Revoke access
            </button>
          )}
        </div>
      ))}
      {msg}
    </details>
  );
}
