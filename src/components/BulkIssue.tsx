import { T } from '@/components/Preferences';
import { useState } from 'react';
import { batchSchema } from '@/lib/validation';
import type { z } from 'zod';

export function BulkIssue({ done }: { done: (count: number) => void }) {
  const [rows, setRows] = useState<z.infer<typeof batchSchema>>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function preview(file: File) {
    setBusy(true);
    setRows([]);
    setMessage('');
    try {
      if (file.size > 1_000_000) throw new Error('Choose a CSV under 1 MB.');
      const { default: Papa } = await import('papaparse');
      const csv = Papa.parse<Record<string, string>>(await file.text(), {
        header: true,
        skipEmptyLines: 'greedy',
        transformHeader: (key) => key.trim(),
      });
      if (csv.errors.length || Object.keys(csv.meta.renamedHeaders ?? {}).length) {
        throw new Error('Check for duplicate headers or inconsistent column counts.');
      }
      const parsed = batchSchema.safeParse(
        csv.data.map(
          ({ recipientName, recipientEmail, title, category, summary, expiresAt, ...fields }) => ({
            recipientName,
            recipientEmail: recipientEmail?.trim(),
            title,
            category: category || 'course_completion',
            summary,
            expiresAt: expiresAt || null,
            fields,
          }),
        ),
      );
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const [row, ...path] = issue.path;
        throw new Error(
          typeof row === 'number'
            ? `Row ${row + 2} · ${path.join(' ')} · ${issue.message} ${path[0] === 'recipientEmail' ? 'Use name@example.org.' : path[0] === 'expiresAt' ? 'Use an ISO timestamp like 2028-01-01T00:00:00Z.' : 'Check spelling and required columns.'}`
            : issue.message,
        );
      }
      setRows(parsed.data);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not parse the file.');
    } finally {
      setBusy(false);
    }
  }

  async function issue() {
    setBusy(true);
    try {
      const response = await fetch('/api/issuer/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rows),
      });
      if (!response.ok) throw new Error();
      const { codes } = await response.json();
      done(codes.length);
    } catch {
      setMessage('Could not confirm issuance. Check Issued before retrying.');
      setRows([]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold">
        <T>{'Issue from CSV'}</T>
      </h2>
      <p className="text-sm">
        <T>
          {
            'Upload up to 200 rows. Extra columns become certificate fields. Use lowercase field names with underscores.'
          }
        </T>
      </p>
      <a href="/certificates.csv" download className="block text-sm font-bold text-brand-700 underline">
        <T>{'Download example CSV'}</T>
      </a>
      <input
        type="file"
        disabled={busy}
        aria-label="Certificate CSV"
        accept=".csv"
        className="max-w-full text-sm file:mr-3 file:rounded-xl file:bg-brand-50 file:p-3"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void preview(file);
        }}
      />
      {message && (
        <p role="alert" className="text-red-700">
          {message}
        </p>
      )}
      {!!rows.length && (
        <>
          <div className="max-h-80 divide-y divide-slate-200 overflow-auto text-sm">
            {rows.map((row) => (
              <details key={JSON.stringify([row.recipientEmail, row.title])} className="py-3">
                <summary className="cursor-pointer">
                  {row.recipientName} · {row.recipientEmail} · {row.title}
                </summary>
                <p>
                  {row.category} · {row.summary} {row.expiresAt}
                </p>
                {Object.entries(row.fields).map(([k, v]) => (
                  <p key={k}>
                    {k} · {String(v)}
                  </p>
                ))}
              </details>
            ))}
          </div>
          <button
            disabled={busy}
            onClick={issue}
            className="rounded-xl bg-brand-700 px-5 py-3 font-bold text-white"
          >
            {busy ? 'Issuing…' : `Confirm and sign ${rows.length} certificates`}
          </button>
        </>
      )}
    </section>
  );
}
