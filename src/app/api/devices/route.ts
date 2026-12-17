import { getAuthenticatedSession } from '@/lib/auth';
import { query } from '@/lib/db';
import { z } from 'zod';
export async function GET() {
  const u = await getAuthenticatedSession();
  if (!u) return new Response(null, { status: 401 });
  const { rows } = await query(
    'SELECT id,device,started,seen,revoked,unfamiliar,id=$2 AS current FROM workspace_sessions WHERE subject=$1 ORDER BY seen DESC LIMIT 40',
    [u.sub, u.deviceId],
  );
  return Response.json(rows);
}
export async function DELETE(request: Request) {
  const u = await getAuthenticatedSession();
  const id = new URL(request.url).searchParams.get('id');
  if (!u || !z.uuid().safeParse(id).success || id === u.deviceId)
    return new Response(null, { status: 403 });
  await query('UPDATE workspace_sessions SET revoked=now() WHERE subject=$1 AND id=$2', [u.sub, id]);
  return Response.json({ ok: true });
}
