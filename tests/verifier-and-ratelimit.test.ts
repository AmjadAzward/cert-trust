import { beforeEach, describe, expect, it } from 'vitest';
import {
  SignedCertificateEnvelope,
  createFieldCommitments,
  generateEd25519KeyPair,
  hashSha256,
  signCertificateEnvelope,
} from '@/lib/crypto';
import { checkRateLimit, resetRateLimitStore } from '@/lib/rateLimit';
import { VerifiableShareInput, evaluateShareVerification } from '@/lib/verifier';

function buildFixture(overrides?: Partial<VerifiableShareInput>) {
  const pair = generateEd25519KeyPair();
  const fields = {
    course: 'Applied ML',
    cohort: '2026-A',
    grade: 'A+ (94%)',
  };
  const { salts, fieldCommitments } = createFieldCommitments(fields);

  const envelope: SignedCertificateEnvelope = {
    version: 1,
    certId: '11111111-1111-4111-8111-111111111111',
    certificateCode: 'CT-2026-DEMO01',
    instituteId: '22222222-2222-4222-8222-222222222222',
    instituteName: 'Lanka Institute of Data & Technology',
    templateId: null,
    title: 'Applied Machine Learning',
    category: 'course_completion',
    summary: 'Completed module.',
    issuerName: 'Dr. Kavinda Perera',
    recipientName: 'Nimali Silva',
    recipientEmailHash: hashSha256('nimali@student.lidt.lk'),
    issuedAt: '2026-12-01T00:00:00.000Z',
    expiresAt: null,
    fieldCommitments,
  };

  const { canonicalPayload, payloadHash, signature } = signCertificateEnvelope(
    envelope,
    pair.privateKeyPem,
  );

  const input: VerifiableShareInput = {
    shareId: '33333333-3333-4333-8333-333333333333',
    shareToken: 'share-tok-1',
    shareActive: true,
    shareExpiresAt: null,
    label: 'Employer Link',
    disclosedFields: ['course', 'cohort'], // `grade` intentionally hidden
    certificate: {
      id: envelope.certId,
      certificateCode: envelope.certificateCode,
      instituteId: envelope.instituteId,
      instituteName: envelope.instituteName,
      title: envelope.title,
      category: envelope.category,
      summary: envelope.summary,
      issuerName: envelope.issuerName,
      recipientName: envelope.recipientName,
      issuedAt: envelope.issuedAt,
      expiresAt: envelope.expiresAt,
      fields,
      fieldSalts: salts,
      canonicalPayload,
      payloadHash,
      signature,
      signingKeyId: 'test-key-1',
      status: 'valid',
      revokedAt: null,
      revocationReason: null,
    },
    ...overrides,
  };

  return { input, publicKeyPem: pair.publicKeyPem };
}

describe('evaluateShareVerification', () => {
  it('verifies selective disclosure without leaking hidden fields or their salts', () => {
    const { input, publicKeyPem } = buildFixture();
    const result = evaluateShareVerification(input, { publicKeyPem });

    expect(result.state).toBe('valid');
    expect(result.disclosedFields).toEqual({ course: 'Applied ML', cohort: '2026-A' });
    expect(result.disclosedFields).not.toHaveProperty('grade');
    expect(result.hiddenFieldCount).toBe(1);
    expect(result.proof?.signatureValid).toBe(true);
    expect(result.proof?.commitmentsValid).toBe(true);
    expect(result.proof?.disclosedSalts).not.toHaveProperty('grade');
  });

  it('returns revoked when certificate status is revoked', () => {
    const { input, publicKeyPem } = buildFixture();
    input.certificate.status = 'revoked';
    input.certificate.revokedAt = '2026-12-10T00:00:00.000Z';
    input.certificate.revocationReason = 'Superseded transcript';

    const result = evaluateShareVerification(input, { publicKeyPem });
    expect(result.state).toBe('revoked');
    expect(result.revocationReason).toBe('Superseded transcript');
  });

  it('detects tampering with disclosed field values or signature', () => {
    const { input, publicKeyPem } = buildFixture();
    input.certificate.fields = { ...input.certificate.fields, course: 'Tampered Course' };

    const tamperedFieldResult = evaluateShareVerification(input, { publicKeyPem });
    expect(tamperedFieldResult.state).toBe('invalid_signature');
    expect(tamperedFieldResult.proof?.commitmentsValid).toBe(false);

    const { input: input2, publicKeyPem: pk2 } = buildFixture();
    input2.certificate.signature = Buffer.alloc(64, 1).toString('base64url');
    const tamperedSigResult = evaluateShareVerification(input2, { publicKeyPem: pk2 });
    expect(tamperedSigResult.state).toBe('invalid_signature');
    expect(tamperedSigResult.proof?.signatureValid).toBe(false);
  });

  it('returns not_found for missing or disabled shares and expired for past-due shares', () => {
    const { input, publicKeyPem } = buildFixture({ shareActive: false });
    expect(evaluateShareVerification(input, { publicKeyPem }).state).toBe('not_found');
    expect(evaluateShareVerification(null, { publicKeyPem }).state).toBe('not_found');

    const { input: expiredInput, publicKeyPem: pk } = buildFixture({
      shareExpiresAt: '2020-01-01T00:00:00.000Z',
    });
    expect(evaluateShareVerification(expiredInput, { publicKeyPem: pk }).state).toBe('expired');
  });
});

describe('checkRateLimit', () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it('allows requests up to the limit and blocks excess within the window', () => {
    const t0 = 1_700_000_000_000;
    expect(checkRateLimit('ip:1', 2, 60_000, t0).allowed).toBe(true);
    expect(checkRateLimit('ip:1', 2, 60_000, t0 + 100).allowed).toBe(true);

    const blocked = checkRateLimit('ip:1', 2, 60_000, t0 + 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // After window passes, requests are allowed again
    expect(checkRateLimit('ip:1', 2, 60_000, t0 + 61_000).allowed).toBe(true);
  });
});
