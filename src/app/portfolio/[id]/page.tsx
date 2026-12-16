import { notFound } from 'next/navigation';
import { ArrowUpRight, GraduationCap } from 'lucide-react';
import { z } from 'zod';
import { publicPortfolio } from '@/lib/account';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Certificate Portfolio',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
};

export default async function Portfolio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const { rows } = await publicPortfolio(id);
  if (!rows.length) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-10">
      <div className="rounded-3xl bg-linear-to-br from-indigo-950 to-violet-700 p-8 text-white">
        <GraduationCap size={38} />
        <p className="mt-6 text-sm text-violet-200">Public certificate portfolio</p>
        <h1 className="my-2 break-words text-4xl font-bold">{rows[0].display_name}</h1>
        <p>{rows[0].bio}</p>
      </div>
      <p className="text-sm text-slate-600">
        The holder writes this profile. Open each certificate to check the signed recipient name, issuer
        and current status.
      </p>
      {rows.map((row) => (
        <a
          key={row.share_token}
          href={'/verify/' + row.share_token}
          className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-brand-300"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-brand-700">{row.institute_name}</p>
            <h2 className="my-2 break-words text-xl font-bold">{row.title}</h2>
            <p className="text-sm">
              Issued {new Date(row.issued_at).toLocaleDateString('en-GB', { timeZone: 'UTC' })}
            </p>
          </div>
          <span className="flex items-center gap-1 text-sm font-bold text-brand-700">
            Verify <ArrowUpRight size={16} />
          </span>
        </a>
      ))}
    </div>
  );
}
