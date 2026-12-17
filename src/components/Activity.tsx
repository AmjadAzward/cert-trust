import { T } from '@/components/Preferences';
import { useState } from 'react';

export interface Day {
  day: string;
  issued: number;
  views: number;
  revoked: number;
}
const metrics = { issued: 'Issued', views: 'Verification requests', revoked: 'Revoked' };

export function Activity({ days }: { days: Day[] }) {
  const [metric, select] = useState<keyof typeof metrics>('issued');
  const [interval, change] = useState(7);
  const [from, start] = useState(''),
    [to, end] = useState('');
  const period =
    from || to
      ? days.filter((d) => (!from || d.day >= from) && (!to || d.day <= to))
      : days.slice(-interval);
  const max = Math.max(1, ...period.map((d) => d[metric]));
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">
          <T>{'Certificate activity'}</T>
        </h2>
        <select
          aria-label="Report period"
          className="rounded-lg border border-slate-200 p-2 text-sm"
          value={interval}
          onChange={(e) => {
            start('');
            end('');
            change(Number(e.target.value));
          }}
        >
          <option value="7">
            <T>{'Last 7 days'}</T>
          </option>
          <option value="30">
            <T>{'Last 30 days'}</T>
          </option>
        </select>
      </div>
      <div className="mt-4 flex gap-3 flex-wrap items-center text-sm">
        <label>
          From{' '}
          <input
            type="date"
            min={days[0]?.day}
            max={to || days.at(-1)?.day}
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          To{' '}
          <input
            type="date"
            min={from || days[0]?.day}
            max={days.at(-1)?.day}
            value={to}
            onChange={(e) => end(e.target.value)}
          />
        </label>
        <a
          className="text-brand-700 font-bold"
          download="activity.csv"
          href={
            'data:text/csv;charset=utf-8,' +
            encodeURIComponent(
              [
                'date,issued,views,revoked',
                ...period.map((d) => [d.day, d.issued, d.views, d.revoked].join(',')),
              ].join('\n'),
            )
          }
        >
          Export CSV ↓
        </a>
      </div>
      <div className="my-5 grid gap-2 sm:grid-cols-3">
        {(Object.keys(metrics) as (keyof typeof metrics)[]).map((key) => (
          <button
            key={key}
            aria-pressed={metric === key}
            onClick={() => select(key)}
            className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-4 text-sm font-semibold aria-pressed:bg-brand-50 aria-pressed:text-brand-800"
          >
            <T>{metrics[key]}</T>
            <strong className="text-xl">{period.reduce((sum, d) => sum + d[key], 0)}</strong>
          </button>
        ))}
      </div>
      <div key={metric + interval} className="flex h-48 items-end gap-1 border-b border-slate-200">
        {period.map((d) => (
          <div
            className="activity-bar flex-1 rounded-t bg-brand-600"
            key={d.day}
            title={d.day + ' · ' + d[metric]}
            style={{ height: d[metric] ? (d[metric] / max) * 100 + '%' : 0 }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-slate-500">
        <span>{period[0]?.day}</span>
        <span>UTC</span>
        <span>{period.at(-1)?.day}</span>
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-bold">
          <T>{'Daily counts'}</T>
        </summary>
        {period.map((d) => (
          <p key={d.day}>
            {d.day} · {d[metric]} {metrics[metric].toLowerCase()}
          </p>
        ))}
      </details>
    </section>
  );
}
