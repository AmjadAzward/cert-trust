import { queueMail } from '@/lib/mail';
import { getDefaultInstitute } from '@/lib/certificates';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { canRevokeCertificates, getAuthenticatedSession } from '@/lib/auth';
import { revokeCertificate } from '@/lib/certificates';
import { revokeCertificateSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!canRevokeCertificates(session)) {
    return NextResponse.json(
      { error: 'Forbidden: certtrust:certificates:revoke permission required' },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid certificate ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = revokeCertificateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const certificate = await revokeCertificate({
    certificateId: id,
    instituteId: (await getDefaultInstitute(session)).id,
    reason: parsed.data.reason,
    actorId: session.sub,
    actorEmail: session.email,
  });

  if (!certificate) {
    return NextResponse.json({ error: 'Certificate not found' }, { status: 404 });
  }

  queueMail(certificate.recipient_email, 'revoked', certificate.id);
  return NextResponse.json({ certificate });
}
