import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import {
  canAccessStudentWallet,
  canManageTemplates,
  canRevokeCertificates,
  canUseAiDraftHelper,
  isIssuerSession,
  verifyThunderIdAccessToken,
} from '@/lib/rbac';

async function createTestAuthHarness() {
  const { publicKey, privateKey } = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
  const jwk = await exportJWK(publicKey);
  jwk.kid = 'thunderid-test-key';
  jwk.alg = 'EdDSA';
  jwk.use = 'sig';

  const jwks = createLocalJWKSet({ keys: [jwk] }) as unknown as Parameters<
    typeof verifyThunderIdAccessToken
  >[1] extends infer O
    ? O extends { jwks?: infer J }
      ? J
      : never
    : never;

  const issuerUrl = 'https://localhost:8090';

  async function mintToken(claims: Record<string, unknown>, issuer = issuerUrl) {
    return new SignJWT(claims)
      .setProtectedHeader({ alg: 'EdDSA', kid: 'thunderid-test-key' })
      .setIssuer(issuer)
      .setIssuedAt()
      .setExpirationTime('10m')
      .sign(privateKey);
  }

  return { jwks, issuerUrl, mintToken };
}

describe('ThunderID JWT verification & server-side RBAC', () => {
  it('grants issuer permissions when scope carries certtrust:certificates:issue', async () => {
    const { jwks, issuerUrl, mintToken } = await createTestAuthHarness();
    const token = await mintToken({
      sub: 'user-issuer-1',
      email: 'registrar@lidt.lk',
      name: 'Dr. Kavinda Perera',
      roles: ['issuer'],
      groups: ['staff'],
      scope: 'openid profile email certtrust:certificates:issue certtrust:certificates:revoke certtrust:templates:manage certtrust:audit:view',
    });

    const session = await verifyThunderIdAccessToken(token, { baseUrl: issuerUrl, jwks });
    expect(session.sub).toBe('user-issuer-1');
    expect(isIssuerSession(session)).toBe(true);
    expect(canRevokeCertificates(session)).toBe(true);
    expect(canManageTemplates(session)).toBe(true);
    expect(canUseAiDraftHelper(session)).toBe(true);
  });

  it('denies issuer & revoke operations for a student token', async () => {
    const { jwks, issuerUrl, mintToken } = await createTestAuthHarness();
    const token = await mintToken({
      sub: 'user-student-1',
      email: 'nimali@student.lidt.lk',
      roles: ['student'],
      groups: ['students'],
      scope: 'openid profile email certtrust:wallet:read certtrust:shares:manage',
    });

    const session = await verifyThunderIdAccessToken(token, { baseUrl: issuerUrl, jwks });
    expect(canAccessStudentWallet(session)).toBe(true);
    expect(isIssuerSession(session)).toBe(false);
    expect(canRevokeCertificates(session)).toBe(false);
    expect(canManageTemplates(session)).toBe(false);
    expect(canUseAiDraftHelper(session)).toBe(false);
  });

  it('restricts ThunderID AI draft agent to draft-only (never issue or revoke)', async () => {
    const { jwks, issuerUrl, mintToken } = await createTestAuthHarness();
    const token = await mintToken({
      sub: 'user-issuer-1',
      act: { sub: 'agent-cert-drafter-01' },
      roles: ['draft_agent'],
      scope: 'openid certtrust:drafts:create',
    });

    const session = await verifyThunderIdAccessToken(token, { baseUrl: issuerUrl, jwks });
    expect(session.actorSub).toBe('agent-cert-drafter-01');
    expect(canUseAiDraftHelper(session)).toBe(true);
    expect(isIssuerSession(session)).toBe(false);
    expect(canRevokeCertificates(session)).toBe(false);
    expect(canManageTemplates(session)).toBe(false);
  });

  it('rejects tokens signed by an untrusted issuer', async () => {
    const { jwks, issuerUrl, mintToken } = await createTestAuthHarness();
    const token = await mintToken({ sub: 'attacker', scope: 'system' }, 'https://evil.example');

    await expect(
      verifyThunderIdAccessToken(token, { baseUrl: issuerUrl, jwks }),
    ).rejects.toThrow();
  });
});
