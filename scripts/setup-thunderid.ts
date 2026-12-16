import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { generateEd25519KeyPair } from '../src/lib/crypto';

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const BASE_URL = (process.env.THUNDERID_BASE_URL || 'https://localhost:8090').replace(/\/+$/, '');
const ADMIN_USER = process.env.THUNDERID_ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.THUNDERID_ADMIN_PASSWORD || '';
const DEFAULT_OU_ID = '01900000-0000-7000-8000-000000000001';
const DEFAULT_AUTH_FLOW_ID = '01900000-0000-7000-8000-000000000061';
const DEFAULT_REG_FLOW_ID = '01900000-0000-7000-8000-000000000064';

function base64Url(buf: Buffer): string {
  return buf.toString('base64url');
}

async function obtainAdminToken(): Promise<string> {
  if (!ADMIN_PASS) {
    throw new Error('Set THUNDERID_ADMIN_PASSWORD before running scripts/setup-thunderid.ts');
  }

  const codeVerifier = base64Url(crypto.randomBytes(32));
  const codeChallenge = base64Url(crypto.createHash('sha256').update(codeVerifier).digest());
  const redirectUri = `${BASE_URL}/console`;

  const authParams = new URLSearchParams({
    response_type: 'code',
    client_id: 'CONSOLE',
    redirect_uri: redirectUri,
    scope: 'openid profile email system',
    state: 'setup-state',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    resource: `${BASE_URL}/mcp`,
  });

  const authRes = await fetch(`${BASE_URL}/oauth2/authorize?${authParams.toString()}`, {
    redirect: 'manual',
  });
  const loc = authRes.headers.get('location');
  if (!loc) {
    throw new Error(`Expected Location redirect from /oauth2/authorize, got ${authRes.status}`);
  }
  const locUrl = new URL(loc, BASE_URL);
  const authId = locUrl.searchParams.get('authId');
  const executionId = locUrl.searchParams.get('executionId') || locUrl.searchParams.get('flowId');
  if (!authId || !executionId) {
    throw new Error(`Missing authId/executionId in redirect: ${loc}`);
  }

  // Step 1: Start flow step
  const step1Res = await fetch(`${BASE_URL}/flow/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ executionId }),
  });
  const step1 = (await step1Res.json()) as { challengeToken?: string };

  // Step 2: Submit admin credentials
  const step2Res = await fetch(`${BASE_URL}/flow/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      executionId,
      action: 'action_001',
      inputs: { username: ADMIN_USER, password: ADMIN_PASS },
      ...(step1.challengeToken ? { challengeToken: step1.challengeToken } : {}),
    }),
  });
  const step2 = (await step2Res.json()) as {
    flowStatus?: string;
    assertion?: string;
    failureReason?: string;
  };
  if (step2.flowStatus !== 'COMPLETE' || !step2.assertion) {
    throw new Error(`Admin flow failed: ${JSON.stringify(step2)}`);
  }

  // Step 3: Complete authorization
  const cbRes = await fetch(`${BASE_URL}/oauth2/auth/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ authId, assertion: step2.assertion }),
  });
  const cbJson = (await cbRes.json()) as { redirect_uri?: string };
  if (!cbRes.ok || !cbJson.redirect_uri) {
    throw new Error(`Callback failed: ${cbRes.status} ${JSON.stringify(cbJson)}`);
  }

  const code = new URL(cbJson.redirect_uri).searchParams.get('code');
  if (!code) {
    throw new Error(`No code in callback redirect_uri: ${cbJson.redirect_uri}`);
  }

  // Step 4: Exchange code for access token
  const tokenRes = await fetch(`${BASE_URL}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: 'CONSOLE',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    }),
  });
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(`Token exchange failed: ${tokenRes.status} ${JSON.stringify(tokenJson)}`);
  }

  return tokenJson.access_token;
}

async function api<T>(
  token: string,
  method: string,
  endpoint: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (!res.ok) {
    throw new Error(`${method} ${endpoint} -> ${res.status}: ${JSON.stringify(json)}`);
  }
  return json as T;
}

async function main() {
  console.log('[setup-thunderid] Authenticating as admin...');
  const token = await obtainAdminToken();
  console.log('[setup-thunderid] Obtained admin access token.');

  // 1. Resource Server
  const rsList = await api<{ resourceServers?: Array<{ id: string; name: string; identifier: string }> }>(
    token,
    'GET',
    '/resource-servers?limit=50',
  );
  let rs = rsList.resourceServers?.find((r) => r.identifier === 'https://certtrust.local/api');
  if (!rs) {
    rs = await api<{ id: string; name: string; identifier: string }>(token, 'POST', '/resource-servers', {
      name: 'CertTrust API',
      description: 'Verifiable certificates RBAC permissions',
      identifier: 'https://certtrust.local/api',
      ouId: DEFAULT_OU_ID,
      delimiter: ':',
      hierarchicalPermissions: true,
    });
    console.log(`[setup-thunderid] Created Resource Server: ${rs.id}`);

    const rootResource = await api<{ id: string }>(
      token,
      'POST',
      `/resource-servers/${rs.id}/resources`,
      { name: 'CertTrust', handle: 'certtrust' },
    );

    const resourceDefs = [
      { name: 'Certificates', handle: 'certificates', actions: ['issue', 'revoke'] },
      { name: 'Templates', handle: 'templates', actions: ['manage'] },
      { name: 'Audit', handle: 'audit', actions: ['view'] },
      { name: 'Wallet', handle: 'wallet', actions: ['read'] },
      { name: 'Shares', handle: 'shares', actions: ['manage'] },
      { name: 'Drafts', handle: 'drafts', actions: ['create'] },
    ];
    for (const def of resourceDefs) {
      const resource = await api<{ id: string }>(
        token,
        'POST',
        `/resource-servers/${rs.id}/resources`,
        { name: def.name, handle: def.handle, parent: rootResource.id },
      );
      for (const act of def.actions) {
        await api(
          token,
          'POST',
          `/resource-servers/${rs.id}/resources/${resource.id}/actions`,
          { name: `${def.name} ${act}`, handle: act },
        );
      }
    }
    console.log('[setup-thunderid] Created CertTrust resources and actions.');
  } else {
    console.log(`[setup-thunderid] Resource Server already exists: ${rs.id}`);
  }

  // Configure CertTrust API as ThunderID's defaultResourceServer so OIDC requests
  // from @thunderid/nextjs (which do not pass an explicit `resource` parameter)
  // bind to this resource server instead of failing with `invalid_target`.
  await api(token, 'PUT', '/server-config/defaultResourceServer', {
    resourceServerId: rs.id,
  });
  console.log(`[setup-thunderid] Set defaultResourceServer -> ${rs.id}`);

  // 2. Users
  const usersResp = await api<{
    users?: Array<{ id: string; attributes?: { username?: string; email?: string } }>;
  }>(token, 'GET', '/users?limit=50');
  const ensureUser = async (
    username: string,
    email: string,
    givenName: string,
    familyName: string,
    password: string,
  ): Promise<string> => {
    const found = usersResp.users?.find(
      (u) => u.attributes?.username === username || u.attributes?.email === email,
    );
    if (found) return found.id;
    const created = await api<{ id: string }>(token, 'POST', '/users', {
      ouId: DEFAULT_OU_ID,
      type: 'Person',
      attributes: {
        username,
        email,
        given_name: givenName,
        family_name: familyName,
        name: `${givenName} ${familyName}`,
        password,
      },
    });
    console.log(`[setup-thunderid] Created user ${username} (${email}) -> ${created.id}`);
    return created.id;
  };

  const registrarId = await ensureUser(
    'registrar',
    'registrar@lidt.lk',
    'Kavinda',
    'Perera',
    'CertTrust#2026!',
  );
  const nimaliId = await ensureUser(
    'nimali',
    'nimali.silva@student.lidt.lk',
    'Nimali',
    'Silva',
    'CertTrust#2026!',
  );
  const kasunId = await ensureUser(
    'kasun',
    'kasun.jayawardena@student.lidt.lk',
    'Kasun',
    'Jayawardena',
    'CertTrust#2026!',
  );

  // 3. Groups
  const groupsResp = await api<{ groups?: Array<{ id: string; name: string }> }>(
    token,
    'GET',
    '/groups?limit=50',
  );
  const ensureGroup = async (
    name: string,
    description: string,
    memberIds: string[],
  ): Promise<string> => {
    const found = groupsResp.groups?.find((g) => g.name === name);
    if (found) return found.id;
    const created = await api<{ id: string }>(token, 'POST', '/groups', {
      name,
      description,
      ouId: DEFAULT_OU_ID,
      members: memberIds.map((id) => ({ id, type: 'user' })),
    });
    console.log(`[setup-thunderid] Created group ${name} -> ${created.id}`);
    return created.id;
  };

  const issuersGroupId = await ensureGroup(
    'certtrust-issuers',
    'Institute staff authorized to issue and revoke certificates',
    [registrarId],
  );
  const studentsGroupId = await ensureGroup(
    'certtrust-students',
    'Students holding certificates in CertTrust wallet',
    [nimaliId, kasunId],
  );

  // 4. Roles
  const rolesResp = await api<{ roles?: Array<{ id: string; name: string }> }>(
    token,
    'GET',
    '/roles?limit=50',
  );
  const ensureRole = async (
    name: string,
    description: string,
    permissions: string[],
    assignments: Array<{ id: string; type: 'user' | 'group' }>,
  ) => {
    const found = rolesResp.roles?.find((r) => r.name === name);
    if (found) return found.id;
    const created = await api<{ id: string }>(token, 'POST', '/roles', {
      name,
      description,
      ouId: DEFAULT_OU_ID,
      permissions: [{ resourceServerId: rs!.id, permissions }],
      assignments,
    });
    console.log(`[setup-thunderid] Created role ${name} -> ${created.id}`);
    return created.id;
  };

  await ensureRole(
    'issuer',
    'CertTrust Certificate Issuer & Registrar',
    [
      'certtrust:certificates:issue',
      'certtrust:certificates:revoke',
      'certtrust:templates:manage',
      'certtrust:audit:view',
      'certtrust:drafts:create',
      'certtrust:wallet:read',
      'certtrust:shares:manage',
    ],
    [{ id: issuersGroupId, type: 'group' }],
  );

  await ensureRole(
    'student',
    'CertTrust Student Holder',
    ['certtrust:wallet:read', 'certtrust:shares:manage'],
    [{ id: studentsGroupId, type: 'group' }],
  );

  await ensureRole(
    'draft_agent',
    'CertTrust Draft-Only AI Helper (Never Issue)',
    ['certtrust:drafts:create'],
    [],
  );

  // 5. Application
  const appsResp = await api<{
    applications?: Array<{ id: string; name: string; clientId?: string }>;
  }>(token, 'GET', '/applications?limit=50');
  const existingApp = appsResp.applications?.find((a) => a.name === 'CertTrust');

  let applicationId = '';
  let flowSecret = '';
  let clientId = '';
  let clientSecret = '';

  if (!existingApp) {
    clientId = 'certtrust-nextjs-app';
    clientSecret = base64Url(crypto.randomBytes(24));

    const createdApp = await api<{
      id: string;
      flowSecret?: string;
      inboundAuthConfig?: Array<{
        type: string;
        config?: { clientId?: string; clientSecret?: string };
      }>;
    }>(token, 'POST', '/applications', {
      name: 'CertTrust',
      description: 'CertTrust Next.js App Router application',
      type: 'fullstack',
      ouId: DEFAULT_OU_ID,
      url: 'http://localhost:3000',
      authFlowId: DEFAULT_AUTH_FLOW_ID,
      registrationFlowId: DEFAULT_REG_FLOW_ID,
      isRegistrationFlowEnabled: true,
      allowedUserTypes: ['Person'],
      inboundAuthConfig: [
        {
          type: 'oauth2',
          config: {
            clientId,
            clientSecret,
            redirectUris: ['http://localhost:3000'],
            postLogoutRedirectUris: ['http://localhost:3000'],
            grantTypes: [
              'authorization_code',
              'refresh_token',
              'urn:ietf:params:oauth:grant-type:token-exchange',
            ],
            responseTypes: ['code'],
            pkceRequired: false,
            publicClient: false,
            tokenEndpointAuthMethod: 'client_secret_basic',
            token: {
              accessToken: {
                defaultAudience: 'https://certtrust.local/api',
                userConfig: {
                  validityPeriod: 3600,
                  attributes: ['email', 'name', 'given_name', 'family_name', 'roles', 'groups', 'ouId'],
                },
              },
              idToken: {
                validityPeriod: 3600,
                userAttributes: ['email', 'name', 'roles', 'groups', 'ouId'],
              },
            },
            userInfo: {
              userAttributes: ['email', 'name', 'roles', 'groups', 'ouId'],
            },
            scopeClaims: {
              profile: ['name', 'given_name', 'family_name'],
              email: ['email'],
              roles: ['roles', 'groups'],
            },
          },
        },
      ],
    });

    applicationId = createdApp.id;
    flowSecret = createdApp.flowSecret || '';
    const oauthCfg = createdApp.inboundAuthConfig?.[0]?.config;
    clientId = oauthCfg?.clientId || clientId;
    clientSecret = oauthCfg?.clientSecret || clientSecret;
    console.log(`[setup-thunderid] Created application CertTrust -> ${applicationId}`);
    if (!flowSecret) {
      const regen = await api<{ flowSecret?: string }>(
        token,
        'POST',
        `/applications/${applicationId}/flow-secret/regenerate`,
        {},
      ).catch(() => ({ flowSecret: '' }));
      flowSecret = regen.flowSecret || '';
    }
  } else {
    applicationId = existingApp.id;
    clientId = existingApp.clientId || 'certtrust-nextjs-app';
    console.log(`[setup-thunderid] Application CertTrust already exists: ${applicationId}`);
  }

  // 6. Write .env if missing or incomplete
  const envPath = path.resolve(process.cwd(), '.env');
  const existingEnv = await fs.readFile(envPath, 'utf8').catch(() => '');
  const pair = generateEd25519KeyPair();
  const sessionSecret = base64Url(crypto.randomBytes(32));

  if (!existingEnv || existingEnv.includes('replace-with-thunderid')) {
    const envContent = `NEXT_PUBLIC_APP_URL=http://localhost:3000

NEXT_PUBLIC_THUNDERID_BASE_URL=${BASE_URL}
NEXT_PUBLIC_THUNDERID_APPLICATION_ID=${applicationId}
THUNDERID_FLOW_SECRET=${flowSecret}
NEXT_PUBLIC_THUNDERID_CLIENT_ID=${clientId}
THUNDERID_CLIENT_SECRET=${clientSecret}
# Redirect-based OIDC (default): leave SIGN_IN_URL unset so <SignInButton /> & protectRoute()
# redirect to ThunderID Gate and exchange the authorization code for scoped access + refresh tokens.
# NEXT_PUBLIC_THUNDERID_SIGN_IN_URL=/signin
# NEXT_PUBLIC_THUNDERID_SIGN_UP_URL=/signup
NEXT_PUBLIC_THUNDERID_AFTER_SIGN_IN_URL=http://localhost:3000
NEXT_PUBLIC_THUNDERID_AFTER_SIGN_OUT_URL=http://localhost:3000
NEXT_PUBLIC_THUNDERID_SCOPES=openid profile email roles certtrust:certificates:issue certtrust:certificates:revoke certtrust:templates:manage certtrust:audit:view certtrust:wallet:read certtrust:shares:manage certtrust:drafts:create
THUNDERID_SESSION_SECRET=${sessionSecret}
NODE_TLS_REJECT_UNAUTHORIZED=0

DATABASE_URL=pglite://.data/pglite

CERTTRUST_SIGNING_KEY_ID=certtrust-ed25519-2026-01
CERTTRUST_SIGNING_PRIVATE_KEY=${pair.privateKeyBase64}
CERTTRUST_SIGNING_PUBLIC_KEY=${pair.publicKeyBase64}
`;
    await fs.writeFile(envPath, envContent, 'utf8');
    console.log('[setup-thunderid] Wrote .env with ThunderID app credentials and Ed25519 keys.');
  } else {
    console.log('[setup-thunderid] .env already populated; leaving untouched.');
  }

  console.log('[setup-thunderid] Demo ThunderID accounts:');
  console.log('  Issuer:  registrar / registrar@lidt.lk (password: CertTrust#2026!)');
  console.log('  Student: nimali    / nimali.silva@student.lidt.lk (password: CertTrust#2026!)');
  console.log('  Student: kasun     / kasun.jayawardena@student.lidt.lk (password: CertTrust#2026!)');
}

main().catch((err) => {
  console.error('[setup-thunderid] Failed:', err);
  process.exit(1);
});
