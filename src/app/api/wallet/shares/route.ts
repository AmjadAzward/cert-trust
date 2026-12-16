import { NextRequest, NextResponse } from 'next/server';
import { canAccessStudentWallet, getAuthenticatedSession } from '@/lib/auth';
import { createCertificateShare } from '@/lib/certificates';
import { createShareSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!canAccessStudentWallet(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = createShareSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const share = await createCertificateShare({
    certificateId: parsed.data.certificateId,
    holderUserId: session.sub,
    holderEmail: session.email || '',
    label: parsed.data.label,
    disclosedFields: parsed.data.disclosedFields,
    singleUse: parsed.data.singleUse,
    expiresAt: parsed.data.expiresAt ?? null,
  });

  if (!share) {
    return NextResponse.json({ error: 'Certificate not found in your wallet' }, { status: 404 });
  }

  return NextResponse.json({ share }, { status: 201 });
}
