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
  const { rows: extras } = await query<{ credential: string; public_key: string; counter: string }>(
    'SELECT credential,public_key,counter FROM additional_passkeys WHERE subject=$1 ORDER BY created_at',
    [user.sub],
  );
  const keys = key ? [key, ...extras] : [];
  const { action, response, code } = (await request.json().catch(() => null)) ?? {};
  if (action === 'status')
    return Response.json({
      enabled: !!key,
      locked,
      extras: locked ? [] : extras.map((k) => k.credential),
    });
  if (action === 'recover' && key && typeof code === 'string') {
    const removed = await query(
      'DELETE FROM account_passkeys WHERE subject=$1 AND recovery_hash=$2 RETURNING subject',
      [user.sub, digest(code.trim())],
    );
    return removed.rows.length ? Response.json({ ok: true }) : deny();
  }
  if (action === 'remove' && !locked && key && typeof code === 'string') {
    await query('DELETE FROM additional_passkeys WHERE subject=$1 AND credential=$2', [user.sub, code]);
    return Response.json({ ok: true });
  }
  const adding = action === 'add' && key && !locked && keys.length < 6;
  if (!adding && (key ? action !== 'unlock' && action !== 'disable' : action !== 'register'))
    return deny();
  if (!response) {
    const options =
      key && !adding
        ? await generateAuthenticationOptions({
            rpID,
            userVerification: 'required',
            allowCredentials: keys.map((k) => ({ id: k.credential })),
          })
        : await generateRegistrationOptions({
            rpID,
            rpName: 'CertTrust',
            excludeCredentials: keys.map((k) => ({ id: k.credential })),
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
  if (!key || adding) {
    const result = await verifyRegistrationResponse({ ...expected, response }).catch(() => null);
    if (!result?.verified || !result.registrationInfo) return deny();
    const { credential } = result.registrationInfo;
    if (adding) {
      const added = await query(
        'INSERT INTO additional_passkeys(subject,credential,public_key,counter) SELECT subject,$2,$3,$4 FROM account_passkeys WHERE subject=$1 AND verified_session=$5 RETURNING subject',
        [
          user.sub,
          credential.id,
          Buffer.from(credential.publicKey).toString('base64'),
          credential.counter,
          hash,
        ],
      );
      return added.rows.length ? Response.json({ added: true }) : deny();
    }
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
  const selected = keys.find((k) => k.credential === response.id);
  if (!selected || !key) return deny();
  const result = await verifyAuthenticationResponse({
    ...expected,
    response,
    credential: {
      id: selected.credential,
      publicKey: new Uint8Array(Buffer.from(selected.public_key, 'base64')),
      counter: Number(selected.counter),
    },
  }).catch(() => null);
  if (!result?.verified) return deny();
  if (selected !== key) {
    const changed = await query(
      `WITH verified AS (UPDATE additional_passkeys SET counter=$4 WHERE subject=$1 AND credential=$2 AND counter=$3 RETURNING subject)
 ${action === 'disable' ? 'DELETE FROM account_passkeys' : 'UPDATE account_passkeys SET verified_session=$5'} WHERE subject IN (SELECT subject FROM verified) RETURNING subject`,
      [
        user.sub,
        selected.credential,
        selected.counter,
        result.authenticationInfo.newCounter,
        ...(action === 'disable' ? [] : [hash]),
      ],
    );
    return changed.rows.length ? Response.json({ ok: true }) : deny();
  }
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
