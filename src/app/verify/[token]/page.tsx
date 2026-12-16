import { headers } from 'next/headers';
import { VerifyView } from '@/components/VerifyView';
import { verifyPublicShareToken } from '@/lib/certificates';
import { checkRateLimit, hashIpAddress } from '@/lib/rateLimit';

export const metadata = { title: 'Verification Result' };

export const dynamic = 'force-dynamic';

export default async function VerifyTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const hdrs = await headers();
  const ipHash = hashIpAddress(hdrs.get('x-forwarded-for') || hdrs.get('x-real-ip'));
  const rate = checkRateLimit(`verify-page:${ipHash}`, 40, 60_000);

  if (!rate.allowed) {
    return (
      <VerifyView
        result={{ state: 'not_found' }}
        rateLimited
        retryAfterSeconds={rate.retryAfterSeconds}
      />
    );
  }

  const { token } = await params;
  const trimmed = token?.trim() ?? '';
  if (!trimmed || trimmed.length > 128 || !/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    return <VerifyView result={{ state: 'not_found' }} />;
  }

  const result = await verifyPublicShareToken(trimmed, {
    recordAudit: true,
    ipHash,
  });

  return <VerifyView result={result} />;
}
