import { queueMail } from '@/lib/mail';
import { getAuthenticatedSession, isIssuerSession } from '@/lib/auth';
import { getDefaultInstitute, issueCertificateRecord } from '@/lib/certificates';
import { withTransaction } from '@/lib/db';
import { batchSchema } from '@/lib/validation';

export const maxDuration = 300;

export async function POST(request: Request) {
  const user = await getAuthenticatedSession();
  if (!user || !isIssuerSession(user))
    return Response.json({ error: 'Issuer access required' }, { status: 403 });
  const parsed = batchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const institute = await getDefaultInstitute(user);
  const codes = await withTransaction(async (client) => {
    const issued = [];
    for (const row of parsed.data) {
      const cert = await issueCertificateRecord(
        {
          ...row,
          templateId: null,
          institute,
          issuerUserId: user.sub,
          issuerEmail: user.email,
          issuerName: user.name || user.email || 'Authorized Issuer',
        },
        client,
      );
      issued.push(cert.certificate_code);
    }
    return issued;
  });
  parsed.data.forEach((row, i) => queueMail(row.recipientEmail, 'issued', codes[i]));
  return Response.json({ codes }, { status: 201 });
}
