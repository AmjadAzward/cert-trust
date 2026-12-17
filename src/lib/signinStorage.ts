import { query } from './db';

// The authorize request and the OAuth callback can land on different Vercel workers.
// Share only the SDK's short-lived PKCE state. Keep session cookies managed by the SDK.
export const signinStorage = {
  sessionState: {
    async getData(key: string) {
      const { rows } = await query<{ payload: string }>(
        'SELECT payload FROM thunder_signin_state WHERE state_key=$1 AND expires_at>now()',
        [key],
      );
      return rows[0]?.payload ?? '{}';
    },
    async setData(key: string, value: string, ttlSeconds = 900) {
      await query(
        `WITH expired AS (DELETE FROM thunder_signin_state WHERE expires_at<=now() AND state_key<>$1)
         INSERT INTO thunder_signin_state(state_key,payload,expires_at)
         VALUES ($1,$2,now()+$3 * interval '1 second')
         ON CONFLICT(state_key) DO UPDATE SET payload=excluded.payload, expires_at=excluded.expires_at`,
        [key, value, Math.min(ttlSeconds, 900)],
      );
    },
    async removeData(key: string) {
      await query('DELETE FROM thunder_signin_state WHERE state_key=$1', [key]);
    },
  },
};
