import { getAuthenticatedSession } from '@/lib/auth';
import { portfolioChoices } from '@/lib/account';
import { checkRateLimit } from '@/lib/rateLimit';
import { z } from 'zod';

const services = ['apple', 'google', 'openid4vci', 'openid4vp'] as const;
function config(service: string) {
  const url = process.env['CERTTRUST_' + service.toUpperCase() + '_URL'];
  const token = process.env['CERTTRUST_' + service.toUpperCase() + '_TOKEN'];
  if (!url || !token || !url.startsWith('https://')) return null;
  return { url, token };
}
export function GET() {
  return Response.json(services.filter(config));
}
export async function POST(request: Request) {
  const input = z
    .object({ service: z.enum(services), id: z.uuid().optional() })
    .safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  const { service, id } = input.data;
  const settings = config(service);
  if (!settings) return new Response(null, { status: 503 });
  if (request.headers.get('origin') !== new URL(process.env.NEXT_PUBLIC_APP_URL!).origin)
    return new Response(null, { status: 403 });
  const user = await getAuthenticatedSession();
  if (!user) return new Response(null, { status: 401 });
  if (!checkRateLimit('connect:' + user.sub, 10).allowed) return new Response(null, { status: 429 });
  const share = service === 'openid4vp' ? null : (await portfolioChoices(user)).find((s) => s.id === id);
  if (service !== 'openid4vp' && !share) return new Response(null, { status: 403 });
  const verificationUrl = share
    ? new URL('/verify/' + share.share_token, process.env.NEXT_PUBLIC_APP_URL).href
    : undefined;
  try {
    const res = await fetch(settings.url, {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(9000),
      headers: { Authorization: 'Bearer ' + settings.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ service, verificationUrl }),
    });
    if (!res.ok) throw Error();
    if (service === 'apple') {
      if (!res.headers.get('content-type')?.startsWith('application/vnd.apple.pkpass')) throw Error();
      return new Response(res.body, {
        headers: {
          'Content-Type': 'application/vnd.apple.pkpass',
          'Content-Disposition': 'attachment; filename="CertTrust.pkpass"',
          'Cache-Control': 'no-store',
        },
      });
    }
    const link = new URL((await res.json()).url);
    if (link.username || link.password) throw Error();
    if (
      service === 'google'
        ? link.origin !== 'https://pay.google.com' || !link.pathname.startsWith('/gp/v/save/')
        : link.protocol !== (service === 'openid4vci' ? 'openid-credential-offer:' : 'openid4vp:') &&
          link.origin !== new URL(settings.url).origin
    )
      throw Error();
    return Response.json({ url: link.href }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return new Response(null, { status: 502 });
  }
}
