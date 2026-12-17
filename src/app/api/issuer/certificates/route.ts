import { queueMail } from '@/lib/mail';
import { query } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedSession, isIssuerSession } from '@/lib/auth';
import { getDefaultInstitute, issueCertificateRecord, listIssuedCertificates } from '@/lib/certificates';
import { issueCertificateSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!isIssuerSession(session)) {
    return NextResponse.json({ error: 'Forbidden: issuer permissions required' }, { status: 403 });
  }

  const institute = await getDefaultInstitute(session);
  const certificates = await listIssuedCertificates(institute.id);
  return NextResponse.json({ institute, certificates });
}

export async function POST(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!isIssuerSession(session)) {
    return NextResponse.json(
      { error: 'Forbidden: certtrust:certificates:issue permission required' },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = issueCertificateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const institute = await getDefaultInstitute(session);
  if (
    parsed.data.templateId &&
    !(
      await query('SELECT 1 FROM certificate_templates WHERE id=$1 AND institute_id=$2', [
        parsed.data.templateId,
        institute.id,
      ])
    ).rows.length
  )
    return NextResponse.json({ error: 'Unknown template' }, { status: 400 });
  const certificate = await issueCertificateRecord({
    institute,
    templateId: parsed.data.templateId ?? null,
    title: parsed.data.title,
    category: parsed.data.category,
    summary: parsed.data.summary,
    issuerUserId: session.sub,
    issuerName: session.name || session.email || 'Authorized Issuer',
    issuerEmail: session.email,
    recipientEmail: parsed.data.recipientEmail,
    recipientName: parsed.data.recipientName,
    recipientUserId: parsed.data.recipientUserId ?? null,
    expiresAt: parsed.data.expiresAt ?? null,
    fields: parsed.data.fields,
  });

  queueMail(certificate.recipient_email, 'issued', certificate.id);
  return NextResponse.json({ certificate }, { status: 201 });
}
