import { notFound } from 'next/navigation';
import { query } from '@/lib/db';
import Portfolio from '@/app/portfolio/[id]/page';
export { metadata } from '@/app/portfolio/[id]/page';
export default async function Handle({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const {
    rows: [profile],
  } = await query('SELECT public_id FROM account_profiles WHERE handle=$1 AND published', [
    handle.toLowerCase(),
  ]);
  if (!profile) notFound();
  return <Portfolio params={Promise.resolve({ id: profile.public_id })} />;
}
