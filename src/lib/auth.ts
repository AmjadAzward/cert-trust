import { thunderid } from '@thunderid/nextjs/server';
import { AuthenticatedSession, verifyThunderIdAccessToken } from './rbac';

export * from './rbac';

/**
 * Reads and cryptographically verifies the current request's ThunderID session.
 * Returns null if no verified session cookie or valid ThunderID token exists.
 */
export async function getAuthenticatedSession(): Promise<AuthenticatedSession | null> {
  try {
    const client = await thunderid();
    const sessionId = await client.getSessionId();
    if (!sessionId) return null;

    const accessToken = await client.getAccessToken(sessionId);
    if (!accessToken) return null;

    return await verifyThunderIdAccessToken(accessToken);
  } catch {
    return null;
  }
}
