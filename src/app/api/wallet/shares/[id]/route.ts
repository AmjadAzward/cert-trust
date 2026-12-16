import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { canAccessStudentWallet, getAuthenticatedSession } from '@/lib/auth';
import { setShareActiveStatus } from '@/lib/certificates';
import { toggleShareSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!canAccessStudentWallet(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid share ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = toggleShareSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const share = await setShareActiveStatus({
    shareId: id,
    holderUserId: session.sub,
    holderEmail: session.email || '',
    isActive: parsed.data.isActive,
  });

  if (!share) {
    return NextResponse.json({ error: 'Share link not found in your wallet' }, { status: 404 });
  }

  return NextResponse.json({ share });
}
