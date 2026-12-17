'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, House, Wallet, ScanLine, Search, Landmark } from 'lucide-react';
import { usePathname } from 'next/navigation';
const pages = [
  ['Home', '/', House],
  ['Issuer', '/issuer', Landmark],
  ['Wallet', '/wallet', Wallet],
  ['Verify', '/verify', ScanLine],
] as const;
type Row = { title: string; href: string };
const shortcuts: Row[] = [
  ...pages.map(([title, href]) => ({ title, href })),
  { title: 'Challenge walkthrough', href: '/challenge' },
  { title: 'Profile credential', href: '/credentials' },
  { title: 'Interactive demo', href: '/demo' },
  { title: 'Agent playground', href: '/demo#agent' },
  { title: 'Build story', href: '/blog' },
];
export function QuickActions() {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, search] = useState(''),
    [results, set] = useState<Row[]>([]),
    [alerts, notify] = useState<Row[]>([]),
    [inbox, show] = useState(false);
  const open = useCallback(async (notifications = false) => {
    search('');
    show(notifications);
    set([]);
    dialog.current?.showModal();
    if (notifications) return;
    try {
      const me = await (await fetch('/api/me')).json();
      if (!me.signedIn) return;
      const sources = me.user.isIssuer ? ['wallet', 'issuer'] : ['wallet'];
      const groups = await Promise.all(
        sources.map(async (s) => {
          const data = await (await fetch('/api/' + s + '/certificates')).json();
          return (data.certificates || []).map(
            (c: { id: string; title: string; certificate_code: string }) => ({
              title: s + ' · ' + c.title + ' · ' + c.certificate_code,
              href:
                s === 'wallet' ? '/wallet#record-' + c.id : '/issuer?certificate=' + c.certificate_code,
            }),
          );
        }),
      );
      if (dialog.current?.open) set(groups.flat());
    } catch {}
  }, []);
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    function hot(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        void open();
      }
    }
    async function refresh() {
      if (document.hidden) return;
      try {
        const r = await fetch('/api/alerts');
        notify(r.ok ? await r.json() : []);
      } catch {
        notify([]);
      }
    }
    const timer = setInterval(refresh, 60000),
      first = setTimeout(refresh, 500);
    window.addEventListener('keydown', hot);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      clearTimeout(first);
      window.removeEventListener('keydown', hot);
      window.removeEventListener('focus', refresh);
    };
  }, [open, path]);
  const rows = inbox
    ? alerts
    : [...shortcuts, ...results]
        .filter((r) => r.title.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 40);
  const bell = (
    <button
      aria-label={'Notifications, ' + alerts.length + ' unread'}
      className="relative p-2"
      onClick={() => open(true)}
    >
      <Bell size={19} />
      {alerts.length > 0 && (
        <span className="absolute top-0 right-0 rounded-full bg-brand-700 px-1 text-[10px] text-white">
          {alerts.length}
        </span>
      )}
    </button>
  );
  return (
    <>
      <nav
        aria-label="Mobile shortcuts"
        className="mobile-dock no-print fixed inset-x-0 bottom-0 z-20 flex justify-around bg-white shadow-xl border-t border-slate-200 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] md:hidden"
      >
        {pages.map(([label, url, Icon]) => (
          <a
            key={url}
            href={url}
            className={
              'flex flex-col items-center gap-1 text-[11px] font-bold ' +
              (path === url ? 'text-brand-700' : 'text-slate-600')
            }
          >
            <Icon size={20} />
            {label}
          </a>
        ))}
        <button aria-label="Search" onClick={() => open()}>
          <Search size={19} />
        </button>
        {bell}
      </nav>
      <div
        className={
          'no-print fixed bottom-5 right-5 z-20 hidden items-center rounded-full border border-slate-200 bg-white p-1 shadow-lg ' +
          (path === '/challenge' ? '2xl:flex' : 'md:flex')
        }
      >
        <button
          onClick={() => open()}
          aria-label="Search"
          className="flex items-center gap-2 px-3 text-xs font-bold"
        >
          <Search size={17} />⌘ K
        </button>
        {bell}
      </div>
      <dialog
        ref={dialog}
        onClose={() => set([])}
        className="m-auto w-[92vw] max-w-lg rounded-3xl bg-white p-5 text-slate-900"
        aria-label={inbox ? 'Notifications' : 'Search'}
      >
        <div className="mb-4 flex justify-between items-center">
          <strong>{inbox ? 'Unread notifications' : 'Find a page or certificate'}</strong>
          <button onClick={() => dialog.current?.close()} className="text-sm font-bold">
            Close ×
          </button>
        </div>
        {!inbox && (
          <input
            className="w-full rounded-xl border border-slate-200 p-3"
            aria-label="Search by name or code"
            placeholder="Search by name or code…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        )}
        <div className="mt-3 max-h-[50dvh] overflow-auto">
          {!rows.length && <p>{inbox ? 'You’re all caught up.' : 'No matches.'}</p>}
          {rows.map((r, i) => (
            <a
              key={i}
              className="block p-3 rounded-xl hover:bg-brand-50"
              href={r.href}
              onClick={(e) => {
                dialog.current?.close();
                if (r.href.startsWith('/wallet#record-') && path === '/wallet') {
                  e.preventDefault();
                  location.hash = r.href.split('#')[1];
                  location.reload();
                }
              }}
            >
              {r.title}
            </a>
          ))}
        </div>
      </dialog>
    </>
  );
}
