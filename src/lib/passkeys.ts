import { createHash } from 'node:crypto';
import { query } from './db';
import type { AuthenticatedSession } from './rbac';

export function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}
export async function passkeyFor(user: AuthenticatedSession) {
  const {
    rows: [key],
  } = await query<{ credential: string; public_key: string; counter: string; verified_session: string }>(
    'SELECT credential, public_key, counter, verified_session FROM account_passkeys WHERE subject=$1',
    [user.sub],
  );
  const hash = digest(user.accessToken);
  return { key, hash, locked: !!key && key.verified_session !== hash };
}
