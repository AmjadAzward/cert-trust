import { NextRequest, NextResponse } from 'next/server';
import { verifyPublicShareToken } from '@/lib/certificates';
import { checkRateLimit, hashIpAddress } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

async function verify(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const ipHash = hashIpAddress(
    request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip'),
  );
  const rate = checkRateLimit(`verify:${ipHash}`, 40, 60_000);

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: 'Too many verification requests. Please retry shortly.',
        retryAfterSeconds: rate.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rate.retryAfterSeconds),
          'X-RateLimit-Limit': String(rate.limit),
          'X-RateLimit-Remaining': '0',
        },
      },
    );
  }

  const { token } = await context.params;
  const trimmed = token?.trim() ?? '';
  if (!trimmed || trimmed.length > 128 || !/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    return NextResponse.json({ state: 'not_found' }, { status: 404 });
  }

  const result = await verifyPublicShareToken(trimmed, {
    recordAudit: true,
    consume: request.method === 'POST' && request.headers.get('x-certtrust-confirm') === 'yes',
    ipHash,
  });

  const statusCode = result.state === 'not_found' ? 404 : 200;
  return NextResponse.json(result, {
    status: statusCode,
    headers: {
      'Cache-Control': 'no-store',
      'X-RateLimit-Limit': String(rate.limit),
      'X-RateLimit-Remaining': String(rate.remaining),
    },
  });
}

export { verify as GET, verify as POST };
