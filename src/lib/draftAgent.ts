import { PERMISSIONS, verifyThunderIdAccessToken } from './rbac';

export function draftAudience() {
  return (
    process.env.THUNDERID_EXPECTED_AUDIENCE ||
    (process.env.NEXT_PUBLIC_APP_URL && new URL('/api', process.env.NEXT_PUBLIC_APP_URL).href)
  );
}

// Authorize the drafting service separately from the issuer requesting a draft.
// Only the OAuth grant travels to ThunderID. Certificate contents stay in the app.
export async function draftIdentity() {
  const id = process.env.THUNDERID_DRAFT_CLIENT_ID;
  const secret = process.env.THUNDERID_DRAFT_CLIENT_SECRET;
  if (!id && !secret) return null;
  const base = process.env.NEXT_PUBLIC_THUNDERID_BASE_URL;
  const resource = draftAudience();
  if (!base || !id || !secret || !resource) throw new Error('Incomplete draft service configuration');
  const response = await fetch(new URL('/oauth2/token', base), {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64') },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      scope: PERMISSIONS.DRAFTS_CREATE,
      resource,
    }),
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Draft client authentication failed');
  const { access_token } = await response.json();
  const agent = await verifyThunderIdAccessToken(access_token, { expectedAudience: resource });
  if (agent.permissions.length !== 1 || agent.permissions[0] !== PERMISSIONS.DRAFTS_CREATE) {
    throw new Error('Draft service requires only the draft scope');
  }
  return agent;
}
