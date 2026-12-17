import { NextRequest, NextResponse } from 'next/server';
import { canViewAudit, getAuthenticatedSession } from '@/lib/auth';
import { query } from '@/lib/db';
import { getDefaultInstitute, listAuditEvents } from '@/lib/certificates';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!canViewAudit(session)) {
    return NextResponse.json({ error: 'Forbidden: certtrust:audit:view required' }, { status: 403 });
  }

  const limitParam = Number(request.nextUrl.searchParams.get('limit') || '50');
  const limit = Number.isFinite(limitParam) ? limitParam : 50;
  const org = (await getDefaultInstitute(session)).id;
  const events = await listAuditEvents(limit, org);
  const { rows: days } = await query(
    `
    WITH dates AS (
      SELECT (now() AT TIME ZONE 'UTC')::date - n AS d FROM generate_series(0,29) AS n
    )
    SELECT to_char(d, 'YYYY-MM-DD') AS day,
      count(*) FILTER (WHERE event_type = 'issued')::int AS issued,
      count(*) FILTER (WHERE event_type = 'verified_view')::int AS views,
      count(*) FILTER (WHERE event_type = 'revoked')::int AS revoked
    FROM dates LEFT JOIN audit_events ON certificate_id IN (SELECT id FROM certificates WHERE institute_id=$1) AND created_at >= (d::timestamp AT TIME ZONE 'UTC')
      AND created_at < ((d + 1)::timestamp AT TIME ZONE 'UTC')
    GROUP BY d ORDER BY d`,
    [org],
  );
  const { rows: drafts } = await query(
    `SELECT id, actor_id, actor_role, created_at, metadata
    FROM audit_events WHERE event_type='ai_draft_created' AND metadata->>'instituteId'=$1 ORDER BY created_at DESC LIMIT 100`,
    [org],
  );
  return NextResponse.json({ events, days, drafts });
}
