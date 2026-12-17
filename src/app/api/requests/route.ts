import { getAuthenticatedSession, isIssuerSession } from '@/lib/auth';
import { getDefaultInstitute } from '@/lib/certificates';
import { query } from '@/lib/db';
import { z } from 'zod';
const denied = () => new Response(null, { status: 403 });
export async function GET(request: Request) {
  const user = await getAuthenticatedSession();
  if (!user) return denied();
  const issuer = new URL(request.url).searchParams.has('issuer');
  if (issuer && !isIssuerSession(user)) return denied();
  const { rows } = await query(
    `SELECT r.id,r.kind,r.note,r.closed_at,c.certificate_code FROM certificate_requests r JOIN certificates c ON r.certificate_id=c.id WHERE ${issuer ? 'c.institute_id' : 'r.requester'}=$1 ORDER BY r.closed_at NULLS FIRST,r.created_at DESC LIMIT 100`,
    [issuer ? (await getDefaultInstitute(user)).id : user.sub],
  );
  return Response.json(rows);
}
export async function POST(req: Request) {
  const user = await getAuthenticatedSession();
  if (!user) return denied();
  const data = z
    .object({
      id: z.uuid(),
      kind: z.enum(['Correction', 'Renewal', 'Replacement', 'Close']),
      note: z.string().trim().max(400).default(''),
    })
    .safeParse(await req.json().catch(() => null));
  if (!data.success) return denied();
  const { id, kind, note } = data.data;
  if (kind === 'Close') {
    if (!isIssuerSession(user)) return denied();
    const result = await query(
      'UPDATE certificate_requests r SET closed_at=now() FROM certificates c WHERE c.id=r.certificate_id AND r.id=$1 AND c.institute_id=$2 AND r.closed_at IS NULL RETURNING r.id',
      [id, (await getDefaultInstitute(user)).id],
    );
    return result.rows.length ? Response.json({ ok: true }) : denied();
  }
  const result = await query(
    `INSERT INTO certificate_requests(certificate_id,requester,kind,note) SELECT id,$2,$3,$4 FROM certificates WHERE id=$1 AND (recipient_user_id=$2 OR (recipient_user_id IS NULL AND lower(recipient_email)=lower($5::text))) ON CONFLICT DO NOTHING RETURNING id`,
    [id, user.sub, kind, note, user.email],
  );
  return result.rows.length ? Response.json({ ok: true }) : new Response(null, { status: 409 });
}
