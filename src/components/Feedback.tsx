import { useEffect, useState } from 'react';

export function Toast({ children }: { children: string }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timeout = setTimeout(() => setVisible(false), 5500);
    return () => clearTimeout(timeout);
  }, []);
  return (
    visible && (
      <div
        role="status"
        className="no-print fixed bottom-5 left-1/2 z-[60] flex w-[min(92%,28rem)] -translate-x-1/2 items-center justify-between gap-4 rounded-2xl bg-slate-900 px-5 py-3 text-sm text-white shadow-xl"
      >
        {children}
        <button
          aria-label="Dismiss"
          onClick={() => setVisible(false)}
          className="cursor-pointer text-xl"
        >
          ×
        </button>
      </div>
    )
  );
}

export function Skeleton() {
  return (
    <div role="status" className="space-y-3 motion-safe:animate-pulse">
      <span className="sr-only">Loading…</span>
      <div className="h-16 rounded-xl bg-slate-200" />
      <div className="h-44 rounded-xl bg-slate-100" />
    </div>
  );
}
