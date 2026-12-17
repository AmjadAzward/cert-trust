import { getAuthenticatedSession } from '@/lib/auth';
import { notices } from '@/lib/account';
import { query } from '@/lib/db';
export async function GET() {
  const user = await getAuthenticatedSession();
  if (!user) return Response.json([]);
  const items = (await notices(user))
    .filter((n) => n.unread)
    .map((n) => ({ title: n.title + ' · ' + n.event_type.replaceAll('_', ' '), href: '/wallet#inbox' }));
  const { rows } = await query(
    "SELECT device FROM workspace_sessions WHERE subject=$1 AND unfamiliar AND revoked IS NULL AND started>now()-interval '1 day'",
    [user.sub],
  );
  return Response.json([
    ...rows.map((r) => ({ title: 'New device · ' + r.device, href: '/wallet#profile' })),
    ...items,
  ]);
}
