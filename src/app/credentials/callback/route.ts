import { createHash, randomBytes } from 'node:crypto';
import { EncryptJWT, jwtDecrypt, jwtVerify } from 'jose';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedSession } from '@/lib/auth';
import { issuer, provider, jwks, collect, initiate, verifyPresentation } from '@/lib/credentialServer';
import { clientId, handle, hash64, type Presentation } from '@/lib/credential';
import { signinStorage } from '@/lib/signinStorage';
import { query } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';

const origin = new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').origin;
const callback = origin + '/credentials/callback';
const key = () =>
  createHash('sha256')
    .update('certtrust:vc:' + process.env.THUNDERID_SESSION_SECRET)
    .digest();
const random = () => randomBytes(32).toString('base64url');
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
async function save(slot: string, data: Record<string, unknown>) {
  if (!process.env.THUNDERID_SESSION_SECRET) throw Error('Session secret missing');
  const sealed = await new EncryptJWT(data)
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setAudience(slot)
    .setExpirationTime('5m')
    .encrypt(key());
  await signinStorage.sessionState.setData(slot, sealed, 300);
}
async function consume(slot: string) {
  const {
    rows: [entry],
  } = await query(
    'DELETE FROM thunder_signin_state WHERE state_key=$1 AND expires_at>now() RETURNING payload',
    [slot],
  );
  if (!entry) throw Error('Session expired');
  return (
    await jwtDecrypt(entry.payload, key(), {
      audience: slot,
      keyManagementAlgorithms: ['dir'],
      contentEncryptionAlgorithms: ['A256GCM'],
    })
  ).payload;
}
export async function GET(req: NextRequest) {
  // The ThunderID session uses SameSite=Strict. Start a same-origin navigation
  // before reading it, without relaxing cookie policy or interpolating any URL.
  if (!req.nextUrl.searchParams.has('resume')) {
    const nonce = random();
    return new Response(
      `<!doctype html><html lang="en"><title>Connecting | CertTrust</title>
    <p>Returning to your wallet…</p><script nonce="${nonce}">
    const url=new URL(location.href);url.searchParams.set('resume','1');location.replace(url.href)
    </script></html>`,
      {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
          'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'`,
        },
      },
    );
  }
  const redirect = (step: string) => {
    const res = NextResponse.redirect(origin + '/credentials?step=' + step);
    res.headers.set('Referrer-Policy', 'no-referrer');
    res.headers.set('Cache-Control', 'no-store');
    return res;
  };
  try {
    const user = await getAuthenticatedSession();
    const params = req.nextUrl.searchParams,
      code = params.get('code'),
      state = params.get('state');
    if (
      !user?.deviceId ||
      !code ||
      !state ||
      !/^[-\w]{43}$/.test(state) ||
      (params.has('iss') && params.get('iss') !== issuer)
    )
      return redirect('failed');
    const slot = 'vc:' + user.deviceId;
    const transaction = await consume(slot + ':' + state);
    const token = await (
      await provider('/oauth2/token', {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: clientId,
          code,
          redirect_uri: callback,
          code_verifier: String(transaction.verifier),
        }),
      })
    ).json();
    const { payload } = await jwtVerify(token.access_token, jwks, {
      issuer,
      subject: user.sub,
      algorithms: ['RS256', 'ES256'],
      requiredClaims: ['exp'],
    });
    if (payload.client_id !== clientId) return redirect('failed');
    await save(slot + ':grant', { token: token.access_token });
    return redirect('ready');
  } catch {
    return redirect('failed');
  }
}
export async function POST(req: NextRequest) {
  if (
    req.headers.get('origin') !== origin ||
    !req.headers.get('content-type')?.startsWith('application/json')
  )
    return json({}, 403);
  const user = await getAuthenticatedSession();
  if (!user?.deviceId) return json({}, 401);
  if (!checkRateLimit('credentials:' + user.sub, 30).allowed) return json({}, 429);
  const slot = 'vc:' + user.deviceId;
  try {
    const { action, proof, response } = await req.json();
    if (action === 'authorize') {
      const verifier = random(),
        state = random();
      await save(slot + ':' + state, { verifier });
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: callback,
        scope: 'openid profile ' + handle,
        state,
        code_challenge: await hash64(verifier),
        code_challenge_method: 'S256',
      });
      return json({ url: issuer + '/oauth2/authorize?' + params });
    }
    if (action === 'nonce') {
      const { c_nonce } = await (await provider('/openid4vci/nonce', { method: 'POST' })).json();
      return json({ nonce: c_nonce, issuer });
    }
    if (action === 'collect' && typeof proof === 'string' && proof.length < 4096) {
      const grant = await consume(slot + ':grant');
      return json({ credential: await collect(String(grant.token), proof) });
    }
    if (action === 'request') {
      const challenge = await initiate();
      await save(slot + ':challenge', { challenge });
      return json(challenge);
    }
    if (action === 'present' && typeof response === 'string' && response.length < 50000) {
      const { challenge } = await consume(slot + ':challenge');
      return json({ name: await verifyPresentation(challenge as Presentation, response) });
    }
    return json({}, 400);
  } catch {
    return json({}, 400);
  }
}
