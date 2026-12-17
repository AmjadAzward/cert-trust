import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { randomBytes } from 'node:crypto';
import { thunderSession } from '@/lib/auth';
import { digest, passkeyFor } from '@/lib/passkeys';
import { query } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';

export async function POST(request: Request) {
  const origin = new URL(process.env.NEXT_PUBLIC_APP_URL!);
  const rpID = origin.hostname;
  const deny = () => Response.json({ error: 'Verification failed. Please retry.' }, { status: 403 });
  if (
    request.headers.get('origin') !== origin.origin ||
    !request.headers.get('content-type')?.startsWith('application/json')
  )
    return deny();
  const user = await thunderSession();
  if (!user || !checkRateLimit('passkey:' + user.sub, 24).allowed) return deny();
  const { key, hash, locked } = await passkeyFor(user);
  const { action, response, code } = (await request.json().catch(() => null)) ?? {};
  if (action === 'status') return Response.json({ enabled: !!key, locked });
  if (action === 'recover' && key && typeof code === 'string') {
    const removed = await query(
      'DELETE FROM account_passkeys WHERE subject=$1 AND recovery_hash=$2 RETURNING subject',
      [user.sub, digest(code.trim())],
    );
    return removed.rows.length ? Response.json({ ok: true }) : deny();
  }
  if (key ? action !== 'unlock' && action !== 'disable' : action !== 'register') return deny();
  if (!response) {
    const options = key
      ? await generateAuthenticationOptions({
          rpID,
          userVerification: 'required',
          allowCredentials: [{ id: key.credential }],
        })
      : await generateRegistrationOptions({
          rpID,
          rpName: 'CertTrust',
          userID: new TextEncoder().encode(digest(user.sub)),
          userName: user.email || user.sub,
          authenticatorSelection: { userVerification: 'required', residentKey: 'preferred' },
        });
    await query('DELETE FROM passkey_challenges WHERE expires_at<=now()');
    await query(
      'INSERT INTO passkey_challenges(session_hash,action,challenge) VALUES($1,$2,$3) ON CONFLICT(session_hash) DO UPDATE SET challenge=excluded.challenge, action=excluded.action, expires_at=excluded.expires_at',
      [hash, action, options.challenge],
    );
    return Response.json(options);
  }
  const {
    rows: [pending],
  } = await query(
    'DELETE FROM passkey_challenges WHERE session_hash=$1 AND action=$2 AND expires_at>now() RETURNING challenge',
    [hash, action],
  );
  if (!pending) return deny();
  const expected = {
    expectedChallenge: pending.challenge,
    expectedOrigin: origin.origin,
    expectedRPID: rpID,
    requireUserVerification: true,
  };
  if (!key) {
    const result = await verifyRegistrationResponse({ ...expected, response }).catch(() => null);
    if (!result?.verified || !result.registrationInfo) return deny();
    const { credential } = result.registrationInfo;
    const recovery = randomBytes(24).toString('hex');
    await query(
      'INSERT INTO account_passkeys(subject,credential,public_key,counter,recovery_hash,verified_session) VALUES($1,$2,$3,$4,$5,$6)',
      [
        user.sub,
        credential.id,
        Buffer.from(credential.publicKey).toString('base64'),
        credential.counter,
        digest(recovery),
        hash,
      ],
    );
    return Response.json({ recovery });
  }
  if (response.id !== key.credential) return deny();
  const result = await verifyAuthenticationResponse({
    ...expected,
    response,
    credential: {
      id: key.credential,
      publicKey: new Uint8Array(Buffer.from(key.public_key, 'base64')),
      counter: Number(key.counter),
    },
  }).catch(() => null);
  if (!result?.verified) return deny();
  const where = ' WHERE subject=$1 AND credential=$2 AND counter=$3 RETURNING subject';
  const params = [user.sub, key.credential, key.counter];
  const updated =
    action === 'disable'
      ? await query('DELETE FROM account_passkeys' + where, params)
      : await query('UPDATE account_passkeys SET verified_session=$4,counter=$5' + where, [
          ...params,
          hash,
          result.authenticationInfo.newCounter,
        ]);
  return updated.rows.length ? Response.json({ ok: true }) : deny();
}
