import { trackSession } from './devices';
import { passkeyFor } from './passkeys';
import { thunderid } from '@thunderid/nextjs/server';
import { AuthenticatedSession, verifyThunderIdAccessToken } from './rbac';

export * from './rbac';

/**
 * Reads and cryptographically verifies the current request's ThunderID session.
 * Returns null if no verified session cookie or valid ThunderID token exists.
 */
export async function thunderSession(): Promise<AuthenticatedSession | null> {
  try {
    const client = await thunderid();
    const sessionId = await client.getSessionId();
    if (!sessionId) return null;

    const accessToken = await client.getAccessToken(sessionId);
    if (!accessToken) return null;

    let user;
    try {
      user = await verifyThunderIdAccessToken(accessToken);
    } catch (error) {
      // Retry only a timeout or network failure while fetching public keys.
      if (!(
        error instanceof Error &&
        (error.name === 'JWKSTimeout' || error.message === 'fetch failed')
      )) {
        throw error;
      }
      user = await verifyThunderIdAccessToken(accessToken);
    }
    const deviceId = await trackSession(user.sub, sessionId, user.email);
    return deviceId ? { ...user, deviceId } : null;
  } catch (error) {
    console.warn(
      '[certtrust] Session verification failed',
      error instanceof Error ? error.name : 'unknown',
    );
    return null;
  }
}

export async function getAuthenticatedSession() {
  const user = await thunderSession();
  return user && !(await passkeyFor(user)).locked ? user : null;
}
