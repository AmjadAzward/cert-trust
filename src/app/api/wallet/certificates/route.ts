import { NextResponse } from 'next/server';
import { canAccessStudentWallet, getAuthenticatedSession } from '@/lib/auth';
import { listHolderCertificates } from '@/lib/certificates';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!canAccessStudentWallet(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const certificates = await listHolderCertificates({
    userId: session.sub,
    email: session.email,
  });

  // Never expose raw field_salts unnecessarily to list view; keep fields for student wallet display
  const safeCertificates = certificates.map(({ field_salts: _salts, ...rest }) => rest);

  return NextResponse.json({ certificates: safeCertificates });
}
