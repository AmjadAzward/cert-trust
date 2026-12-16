import { NextRequest, NextResponse } from 'next/server';
import { canViewAudit, getAuthenticatedSession } from '@/lib/auth';
import { listAuditEvents } from '@/lib/certificates';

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
  const events = await listAuditEvents(limit);
  return NextResponse.json({ events });
}
