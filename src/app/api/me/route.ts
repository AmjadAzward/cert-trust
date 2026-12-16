import { NextResponse } from 'next/server';
import {
  canUseAiDraftHelper,
  getAuthenticatedSession,
  isIssuerSession,
} from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ signedIn: false }, { status: 200 });
  }

  return NextResponse.json({
    signedIn: true,
    user: {
      sub: session.sub,
      email: session.email,
      name: session.name,
      roles: session.roles,
      groups: session.groups,
      permissions: session.permissions,
      ouId: session.ouId,
      actorSub: session.actorSub,
      isIssuer: isIssuerSession(session),
      canDraftAi: canUseAiDraftHelper(session),
    },
  });
}
