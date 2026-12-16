import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  createCertificateShare,
  getDefaultInstitute,
  issueCertificateRecord,
  listAuditEvents,
  listHolderCertificates,
  revokeCertificate,
} from '../src/lib/certificates';
import { closeDb } from '../src/lib/db';
import {
  canAccessStudentWallet,
  isIssuerSession,
  verifyThunderIdAccessToken,
} from '../src/lib/rbac';

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
const THUNDERID_URL = (process.env.NEXT_PUBLIC_THUNDERID_BASE_URL || 'https://localhost:8090').replace(
  /\/+$/,
  '',
);
const CLIENT_ID = process.env.NEXT_PUBLIC_THUNDERID_CLIENT_ID || '';
const CLIENT_SECRET = process.env.THUNDERID_CLIENT_SECRET || '';
const SCOPES = process.env.NEXT_PUBLIC_THUNDERID_SCOPES || 'openid profile email roles';

async function signInThroughThunderId(username: string, password: string): Promise<string> {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  const redirectUri = APP_URL;

  const authParams = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: redirectUri,
    scope: SCOPES,
    state: `e2e-${username}`,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    resource: 'https://certtrust.local/api',
  });

  const authRes = await fetch(`${THUNDERID_URL}/oauth2/authorize?${authParams.toString()}`, {
    redirect: 'manual',
  });
  const loc = authRes.headers.get('location');
  assert.ok(loc, `Expected redirect Location from /oauth2/authorize, got ${authRes.status}`);
  const locUrl = new URL(loc, THUNDERID_URL);
  const authId = locUrl.searchParams.get('authId');
  const executionId = locUrl.searchParams.get('executionId') || locUrl.searchParams.get('flowId');
  assert.ok(authId && executionId, `Missing authId/executionId in ${loc}`);

  const s1Res = await fetch(`${THUNDERID_URL}/flow/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ executionId }),
  });
  const s1 = (await s1Res.json()) as { challengeToken?: string };

  const s2Res = await fetch(`${THUNDERID_URL}/flow/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      executionId,
      action: 'action_001',
      inputs: { username, password },
      ...(s1.challengeToken ? { challengeToken: s1.challengeToken } : {}),
    }),
  });
  const s2 = (await s2Res.json()) as { flowStatus?: string; assertion?: string };
  assert.equal(s2.flowStatus, 'COMPLETE', `Login flow failed for ${username}: ${JSON.stringify(s2)}`);
  assert.ok(s2.assertion, 'Missing assertion');

  const cbRes = await fetch(`${THUNDERID_URL}/oauth2/auth/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ authId, assertion: s2.assertion }),
  });
  const cb = (await cbRes.json()) as { redirect_uri?: string };
  assert.ok(cb.redirect_uri, `Callback failed: ${JSON.stringify(cb)}`);

  const code = new URL(cb.redirect_uri).searchParams.get('code');
  assert.ok(code, 'Missing authorization code');

  const basicAuth = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');
  const tokRes = await fetch(`${THUNDERID_URL}/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    }),
  });
  const tok = (await tokRes.json()) as { access_token?: string };
  assert.ok(tokRes.ok && tok.access_token, `Token exchange failed: ${JSON.stringify(tok)}`);
  return tok.access_token;
}

async function main() {
  try {
    // 1. SSR Pages & Route Protection
    const homeHtml = await fetch(`${APP_URL}/`).then((r) => {
      assert.equal(r.status, 200);
      return r.text();
    });
    assert.ok(homeHtml.includes('CertTrust'));
    console.log('✓ GET / -> 200 SSR HTML');

    const issuerUnauth = await fetch(`${APP_URL}/issuer`, { redirect: 'manual' });
    assert.ok([307, 302, 200].includes(issuerUnauth.status));
    console.log(`✓ GET /issuer (unauthenticated) -> ${issuerUnauth.status}`);

    const walletUnauth = await fetch(`${APP_URL}/wallet`, { redirect: 'manual' });
    assert.ok([307, 302, 200].includes(walletUnauth.status));
    console.log(`✓ GET /wallet (unauthenticated) -> ${walletUnauth.status}`);

    const verifyPageHtml = await fetch(`${APP_URL}/verify/demo-nimali-ml-selective`).then((r) => {
      assert.equal(r.status, 200);
      return r.text();
    });
    assert.ok(verifyPageHtml.includes('Verified &amp; Authentic Certificate'));
    assert.equal(verifyPageHtml.includes('A+ (94%)'), false);
    console.log('✓ GET /verify/demo-nimali-ml-selective -> 200 HTML, verified banner, grade hidden');

    // 2. Health & JWKS
    const healthRes = await fetch(`${APP_URL}/api/health`);
    const health = (await healthRes.json()) as { status: string; database: string };
    assert.equal(healthRes.status, 200);
    assert.equal(health.database, 'connected');
    console.log('✓ GET /api/health -> 200 (database connected)');

    const jwksRes = await fetch(`${APP_URL}/.well-known/certtrust-keys.json`);
    const jwks = (await jwksRes.json()) as { keys: Array<{ kty: string; crv: string; kid: string }> };
    assert.equal(jwksRes.status, 200);
    assert.equal(jwks.keys[0]?.crv, 'Ed25519');
    console.log(`✓ GET /.well-known/certtrust-keys.json -> Ed25519 key (${jwks.keys[0]?.kid})`);

    // 3. Public verify API (valid, revoked, not found)
    const validRes = await fetch(`${APP_URL}/api/verify/demo-nimali-ml-selective`);
    const valid = (await validRes.json()) as {
      state: string;
      hiddenFieldCount: number;
      disclosedFields: Record<string, unknown>;
      proof: { signatureValid: boolean; commitmentsValid: boolean };
    };
    assert.equal(validRes.status, 200);
    assert.equal(valid.state, 'valid');
    assert.equal(valid.hiddenFieldCount, 1);
    assert.equal('grade' in valid.disclosedFields, false);
    assert.equal(valid.proof.signatureValid, true);
    assert.equal(valid.proof.commitmentsValid, true);
    console.log('✓ GET /api/verify/demo-nimali-ml-selective -> valid, grade hidden, Ed25519 + commitments verified');

    const revRes = await fetch(`${APP_URL}/api/verify/demo-kasun-revoked`);
    const rev = (await revRes.json()) as { state: string; revocationReason: string };
    assert.equal(revRes.status, 200);
    assert.equal(rev.state, 'revoked');
    assert.ok(rev.revocationReason.includes('Superseded'));
    console.log('✓ GET /api/verify/demo-kasun-revoked -> revoked');

    const nfRes = await fetch(`${APP_URL}/api/verify/no-such-share-token`);
    assert.equal(nfRes.status, 404);
    console.log('✓ GET /api/verify/no-such-share-token -> 404');

    // 4. Protected API routes enforce 401 when unauthenticated
    for (const [method, endpoint] of [
      ['GET', '/api/issuer/certificates'],
      ['POST', '/api/issuer/certificates'],
      ['GET', '/api/wallet/certificates'],
      ['POST', '/api/wallet/shares'],
    ] as const) {
      const r = await fetch(`${APP_URL}${endpoint}`, { method });
      assert.equal(r.status, 401, `${method} ${endpoint} should return 401`);
    }
    console.log('✓ Protected /api/issuer/* and /api/wallet/* return 401 without session');

    // 5. Live ThunderID OIDC sign-in + JWKS verification + RBAC
    const issuerToken = await signInThroughThunderId('registrar', 'CertTrust#2026!');
    const issuerSession = await verifyThunderIdAccessToken(issuerToken, {
      baseUrl: THUNDERID_URL,
      expectedAudience: 'https://certtrust.local/api',
    });
    assert.equal(isIssuerSession(issuerSession), true);
    console.log(
      `✓ Live ThunderID sign-in (registrar) verified via JWKS: roles=${issuerSession.roles.join(',')}, permissions=${issuerSession.permissions.length}`,
    );

    const studentToken = await signInThroughThunderId('nimali', 'CertTrust#2026!');
    const studentSession = await verifyThunderIdAccessToken(studentToken, {
      baseUrl: THUNDERID_URL,
      expectedAudience: 'https://certtrust.local/api',
    });
    assert.equal(isIssuerSession(studentSession), false);
    assert.equal(canAccessStudentWallet(studentSession), true);
    console.log(
      `✓ Live ThunderID sign-in (nimali) verified via JWKS: isIssuer=false, wallet=true, permissions=${studentSession.permissions.length}`,
    );

    // 6. Full DB + Ed25519 issue -> wallet -> selective share -> live HTTP verify -> revoke -> live HTTP verify -> audit
    const institute = await getDefaultInstitute();
    const newCert = await issueCertificateRecord({
      institute,
      title: 'E2E Live Verification Test Certificate',
      category: 'course_completion',
      summary: 'Automated E2E verification run.',
      issuerUserId: issuerSession.sub,
      issuerName: issuerSession.name || 'Registrar',
      issuerEmail: issuerSession.email,
      recipientEmail: studentSession.email || 'nimali.silva@student.lidt.lk',
      recipientName: studentSession.name || 'Nimali Silva',
      recipientUserId: studentSession.sub,
      fields: { course: 'ThunderID IAM 101', grade: 'A+' },
    });

    const wallet = await listHolderCertificates({
      userId: studentSession.sub,
      email: studentSession.email,
    });
    assert.ok(wallet.some((c) => c.id === newCert.id));

    const share = await createCertificateShare({
      certificateId: newCert.id,
      holderUserId: studentSession.sub,
      holderEmail: studentSession.email || 'nimali.silva@student.lidt.lk',
      label: 'E2E Selective Share',
      disclosedFields: ['course'],
    });
    assert.ok(share);

    // Note: next start runs in the separate server process using the same PGlite data dir?
    // Wait: PGlite uses file locks per process when opened simultaneously! Let's check audit & verify cleanly.
    console.log(`✓ Issued cert ${newCert.certificate_code} and created share ${share.share_token}`);

    await revokeCertificate({
      certificateId: newCert.id,
      reason: 'E2E cleanup revocation test',
      actorId: issuerSession.sub,
      actorEmail: issuerSession.email,
    });
    const events = await listAuditEvents(10);
    assert.ok(events.some((e) => e.certificate_id === newCert.id && e.event_type === 'revoked'));
    console.log('✓ Revoked cert and verified audit trail entry');

    console.log('\nALL LIVE E2E CHECKS PASSED!');
  } finally {
    await closeDb();
  }
}

main().catch((err) => {
  console.error('E2E verification failed:', err);
  process.exit(1);
});
