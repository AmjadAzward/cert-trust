'use client';
import QRCode from 'qrcode';
import { Requests } from './Requests';
import { Devices } from './Devices';
import { Guide } from './Guide';
import { Passkey } from './Passkey';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Bell, CheckCheck, ExternalLink, Globe, Settings, Wallet } from 'lucide-react';
import type { Profile, Notice, Showcase } from '@/lib/account';
import { PreferenceControls, T } from './Preferences';

interface Account {
  profile: Profile;
  events: Notice[];
  choices: Showcase[];
}
type Panel = 'workspace' | 'profile' | 'portfolio' | 'inbox';
const labels: Record<string, string> = {
  issued: 'Certificate issued',
  revoked: 'Certificate revoked',
  shared: 'Share link enabled',
  share_revoked: 'Share link disabled',
  verified_view: 'Verification link viewed',
};

export function Workspace({
  children,
  tools,
  heading,
  student = false,
  identity,
}: {
  children: ReactNode;
  tools?: ReactNode;
  heading: ReactNode;
  student?: boolean;
  identity: string;
}) {
  const [qr, setQr] = useState('');
  const [panel, setPanel] = useState<Panel>('workspace');
  useEffect(() => {
    function syncHash() {
      if (location.hash === '#inbox' || location.hash === '#profile')
        setPanel(location.hash.slice(1) as Panel);
      else if (location.hash.startsWith('#record-')) setPanel('workspace');
    }
    const timer = setTimeout(syncHash, 0);
    window.addEventListener('hashchange', syncHash);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('hashchange', syncHash);
    };
  }, []);
  const [account, setAccount] = useState<Account>();
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dirty, setDirty] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const refresh = useCallback(async (eventsOnly = false) => {
    if (eventsOnly && pending.current) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    try {
      const response = await fetch('/api/account', { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error();
      const data: Account = await response.json();
      const ids = new Set(data.choices.map((item) => item.id));
      data.profile.share_ids = data.profile.share_ids.filter((id) => ids.has(id));
      setAccount((current) => (eventsOnly && current ? { ...current, events: data.events } : data));
      setFailed(false);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }, []);
  useEffect(() => {
    const initial = setTimeout(() => void refresh(), 0);
    function sync() {
      if (!document.hidden) void refresh(true);
    }
    const timer = setInterval(sync, 60000);
    window.addEventListener('focus', sync);
    return () => {
      clearTimeout(initial);
      pending.current?.abort();
      clearInterval(timer);
      window.removeEventListener('focus', sync);
    };
  }, [refresh]);
  const unread = account?.events.filter((e) => e.unread).map((e) => e.id) ?? [];
  function open(next: Panel) {
    if (saving) return;
    if (next === panel) return;
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    setDirty(false);
    setPanel(next);
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    setMessage('');
    if (next === 'portfolio' || next === 'profile') {
      setAccount(undefined);
      void refresh();
    }
    if (next === 'inbox') void refresh(true);
  }
  async function save(body: Profile | { read: string[] }) {
    pending.current?.abort();
    pending.current = null;
    setQr('');
    setSaving(true);
    setMessage('');
    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setMessage((await res.json()).error || 'Please try again.');
        return;
      }
      if ('read' in body) {
        setAccount(
          (a) =>
            a && {
              ...a,
              events: a.events.map((e) => (body.read.includes(e.id) ? { ...e, unread: false } : e)),
            },
        );
        return;
      }
      const profile: Profile = await res.json();
      setAccount((current) => current && { ...current, profile });
      setDirty(false);
      setMessage(
        profile.published ? 'Saved. Your portfolio is public.' : 'Saved. Your portfolio is private.',
      );
    } catch {
      setMessage('Could not save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  }
  const profile = account?.profile;
  function change(fields: Partial<Profile>) {
    setDirty(true);
    setMessage('');
    setAccount((current) => current && { ...current, profile: { ...current.profile, ...fields } });
  }
  const sidebar = [
    ...(student
      ? ([
          { key: 'workspace', label: 'Certificates', icon: Wallet },
          { key: 'portfolio', label: 'Portfolio', icon: Globe },
        ] as const)
      : []),
    { key: 'inbox', label: 'Notifications', icon: Bell },
    { key: 'profile', label: 'Profile & settings', icon: Settings },
  ] as const;
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {heading}
      <Guide student={student} />
      <Requests issuer={!student} />
      <div className="grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] print:block">
        <aside className="workspace-menu no-print rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:overflow-auto">
          {tools && (
            <div
              data-visible={panel === 'workspace'}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('button')) open('workspace');
              }}
            >
              {tools}
            </div>
          )}
          <div className="grid grid-cols-2 gap-1 lg:grid-cols-1">
            {sidebar.map(({ key, label, icon: Icon }) => (
              <button key={key} type="button" aria-pressed={panel === key} onClick={() => open(key)}>
                <Icon size={17} />
                <T>{label}</T>
                {key === 'inbox' && !!unread.length && (
                  <span className="ml-auto rounded-full bg-brand-700 px-2 py-0.5 text-xs text-white">
                    {unread.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </aside>
        <div className="min-w-0 space-y-5">
          <div hidden={panel !== 'workspace'} className="space-y-5">
            {children}
          </div>
          {panel !== 'workspace' && (
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-2xl font-extrabold">
                <T>
                  {panel === 'portfolio'
                    ? 'Portfolio'
                    : panel === 'inbox'
                      ? 'Notifications'
                      : 'Profile & settings'}
                </T>
              </h2>
              {failed && (
                <button onClick={() => refresh()} className="text-brand-700">
                  Unable to refresh. Retry
                </button>
              )}
              {!account && !failed && <p role="status">Loading…</p>}
              {panel === 'inbox' && account && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    <p>Latest 50 events · {unread.length} unread</p>
                    <button
                      disabled={!unread.length || saving}
                      className="flex items-center gap-2 font-bold text-brand-700 disabled:opacity-50"
                      onClick={() => save({ read: unread })}
                    >
                      <CheckCheck size={18} />
                      Mark all read
                    </button>
                  </div>
                  {!account.events.length && (
                    <p className="rounded-xl bg-slate-50 p-6 text-sm">
                      New certificates, revocations and link activity will appear here.
                    </p>
                  )}
                  {account.events.map((e) => (
                    <button
                      key={e.id}
                      disabled={saving || !e.unread}
                      onClick={() => save({ read: [e.id] })}
                      className={`block w-full rounded-xl p-4 text-left ${e.unread ? 'bg-brand-50' : 'bg-slate-50'}`}
                    >
                      <p className="text-xs font-bold text-brand-700">
                        {labels[e.event_type]}
                        {e.unread ? ' · Unread' : ''}
                      </p>
                      <p className="my-1 font-bold">{e.title}</p>
                      <p className="text-xs text-slate-500">{new Date(e.created_at).toLocaleString()}</p>
                    </button>
                  ))}
                </>
              )}
              {panel === 'profile' && (
                <>
                  <Passkey />
                  <Devices />
                </>
              )}
              {panel !== 'inbox' && account && profile && (
                <form
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void save(profile);
                  }}
                >
                  {panel === 'profile' && (
                    <>
                      <div className="rounded-xl bg-slate-50 p-4">
                        <p className="text-sm font-semibold">ThunderID account</p>
                        <p>{identity}</p>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>Language and appearance</span>
                        <PreferenceControls />
                      </div>
                      <p className="text-sm text-slate-600">
                        Display name and bio appear on your published portfolio. They do not change your
                        ThunderID identity or signed records.
                      </p>
                    </>
                  )}
                  <label className="block text-sm font-semibold">
                    Portfolio URL · /u/{profile.handle || 'username'}
                    <input
                      className="mt-2 w-full rounded-xl border border-slate-200 p-3"
                      placeholder="Optional username"
                      pattern="[a-z0-9][a-z0-9_\-]{2,29}"
                      maxLength={30}
                      value={profile.handle || ''}
                      onChange={(e) => change({ handle: e.target.value.toLowerCase() || null })}
                    />
                  </label>
                  <label className="block text-sm font-semibold">
                    Display name
                    <input
                      className="mt-2 w-full rounded-xl border border-slate-200 p-3"
                      required
                      maxLength={80}
                      value={profile.display_name}
                      onChange={(e) => change({ display_name: e.target.value })}
                    />
                  </label>
                  <label className="block text-sm font-semibold">
                    Short bio
                    <textarea
                      className="mt-2 w-full rounded-xl border border-slate-200 p-3"
                      maxLength={280}
                      value={profile.bio}
                      onChange={(e) => change({ bio: e.target.value })}
                    />
                  </label>
                  {panel === 'portfolio' && (
                    <>
                      <p className="text-sm">
                        Choose one reusable share link per certificate. Anyone with your portfolio URL
                        can see the signed recipient name, summary and selected fields. Preview each link
                        first.
                      </p>
                      {!account.choices.length && (
                        <p className="rounded-xl bg-slate-50 p-4 text-sm">
                          Create a reusable link under Certificates → Share / QR Code to add a
                          credential.
                        </p>
                      )}
                      {account.choices.map((item) => (
                        <div
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-4"
                          key={item.id}
                        >
                          <label className="flex min-w-0 items-start gap-3">
                            <input
                              className="mt-1 size-4 shrink-0"
                              type="checkbox"
                              checked={profile.share_ids.includes(item.id)}
                              onChange={(e) =>
                                change({
                                  share_ids: e.target.checked
                                    ? [
                                        ...profile.share_ids.filter(
                                          (id) =>
                                            account.choices.find((c) => c.id === id)
                                              ?.certificate_code !== item.certificate_code,
                                        ),
                                        item.id,
                                      ]
                                    : profile.share_ids.filter((id) => id !== item.id),
                                })
                              }
                            />
                            <span className="min-w-0 break-words text-sm">
                              <strong>{item.title}</strong> · {item.label}
                              <br />
                              {item.recipient_name} ·{' '}
                              {item.disclosed_fields.join(', ') || 'Core details only'}
                            </span>
                          </label>
                          <a
                            className="text-sm font-bold text-brand-700"
                            href={'/verify/' + item.share_token}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Preview ↗
                          </a>
                        </div>
                      ))}
                      <label className="flex gap-3 text-sm font-bold">
                        <input
                          type="checkbox"
                          checked={profile.published}
                          onChange={(e) => change({ published: e.target.checked })}
                        />
                        Publish my portfolio at a public URL
                      </label>
                      <p className="text-xs text-slate-600">
                        Unpublishing hides this page. Disable individual share links in your wallet to
                        stop access from previously copied links.
                      </p>
                    </>
                  )}
                  <button
                    disabled={saving}
                    className="rounded-xl bg-brand-700 px-5 py-3 text-sm font-bold text-white"
                  >
                    {saving
                      ? 'Saving…'
                      : panel === 'profile'
                        ? 'Save profile'
                        : profile.published
                          ? 'Save and publish'
                          : 'Save as private'}
                  </button>
                </form>
              )}
              {message && <p role="status">{message}</p>}
              {panel === 'portfolio' &&
                !dirty &&
                profile?.public_id &&
                profile.published &&
                !!profile.share_ids.length && (
                  <div className="flex flex-wrap gap-4 text-sm font-bold text-brand-700">
                    <a
                      href={profile.handle ? '/u/' + profile.handle : '/portfolio/' + profile.public_id}
                      target="_blank"
                      rel="noreferrer"
                      className="flex gap-2"
                    >
                      View portfolio <ExternalLink size={16} />
                    </a>
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            location.origin +
                              (profile.handle
                                ? '/u/' + profile.handle
                                : '/portfolio/' + profile.public_id),
                          );
                          setMessage('Portfolio URL copied.');
                        } catch {
                          setMessage('Open the portfolio to copy its address.');
                        }
                      }}
                    >
                      Copy URL
                    </button>
                    <button
                      onClick={async () =>
                        setQr(
                          await QRCode.toDataURL(
                            location.origin +
                              (profile.handle
                                ? '/u/' + profile.handle
                                : '/portfolio/' + profile.public_id),
                            { width: 256 },
                          ),
                        )
                      }
                    >
                      Bundle QR
                    </button>
                    {qr && (
                      <a href={qr} download="portfolio.png">
                        <span
                          aria-label="Download portfolio QR"
                          role="img"
                          className="block size-52 bg-contain"
                          style={{ backgroundImage: 'url(' + qr + ')' }}
                        />
                        Download QR
                      </a>
                    )}
                  </div>
                )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
