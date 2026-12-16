import { Bot, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

export interface DraftEvent {
  id: string;
  actor_id: string;
  actor_role: string;
  created_at: string;
  metadata: { title: string; source?: string };
}

export function AgentActivity({ events }: { events: DraftEvent[] }) {
  const [filter, setFilter] = useState('all');
  const shown = events.filter((e) => filter === 'all' || e.metadata.source === filter);
  return (
    <section className="space-y-5">
      <div className="rounded-2xl bg-linear-to-br from-indigo-950 to-violet-700 p-6 text-white">
        <Bot size={32} />
        <h2 className="my-3 text-2xl font-bold">Draft assistant</h2>
        <p className="text-sm text-violet-100">
          The assistant proposes wording. An issuer reviews the text and signs the certificate.
        </p>
        <div className="mt-4 flex items-center gap-2 text-xs">
          <ShieldCheck size={17} />
          Draft permission · certtrust:drafts:create
        </div>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold">Latest draft requests</h3>
          <select
            className="rounded-xl border border-slate-200 p-2 text-sm"
            aria-label="Draft source"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All sources ({events.length})</option>
            <option value="template">
              Local ({events.filter((e) => e.metadata.source === 'template').length})
            </option>
            <option value="openai">
              OpenAI ({events.filter((e) => e.metadata.source === 'openai').length})
            </option>
          </select>
        </div>
        <p className="my-3 text-xs text-slate-500">
          Up to 100 entries. Older requests may lack a recorded source.
        </p>
        {!shown.length && (
          <p className="rounded-xl bg-slate-50 p-5 text-sm">
            No matching drafts. Use the wording assistant in Issue Certificate to create a draft.
          </p>
        )}
        {shown.map((e) => (
          <article key={e.id} className="border-t border-slate-200 py-4">
            <p className="font-bold">{e.metadata.title}</p>
            <p className="mt-1 text-sm text-slate-600">
              {e.metadata.source === 'openai'
                ? 'OpenAI'
                : e.metadata.source === 'template'
                  ? 'Local template'
                  : 'Source unavailable'}{' '}
              · {new Date(e.created_at).toLocaleString()}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-500">
              {e.actor_role} · {e.actor_id}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
