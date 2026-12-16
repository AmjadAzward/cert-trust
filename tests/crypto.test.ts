import { describe, expect, it } from 'vitest';
import {
  SignedCertificateEnvelope,
  canonicalizeJson,
  createFieldCommitments,
  generateEd25519KeyPair,
  hashSha256,
  jwkToPublicKeyPem,
  publicKeyPemToJwk,
  signCertificateEnvelope,
  verifyCertificateSignature,
  verifyFieldCommitment,
} from '@/lib/crypto';

describe('canonicalizeJson', () => {
  it('produces identical JSON regardless of object key insertion order', () => {
    const a = { z: 1, a: 'hello', nested: { b: true, a: [3, 2, 1] }, skipped: undefined };
    const b = { nested: { a: [3, 2, 1], b: true }, a: 'hello', z: 1 };
    expect(canonicalizeJson(a)).toBe(canonicalizeJson(b));
    expect(canonicalizeJson(a)).toBe('{"a":"hello","nested":{"a":[3,2,1],"b":true},"z":1}');
  });

  it('rejects non-finite numbers', () => {
    expect(() => canonicalizeJson(Number.NaN)).toThrow();
    expect(() => canonicalizeJson(Number.POSITIVE_INFINITY)).toThrow();
  });
});

describe('Ed25519 signing, JWK roundtrip, and field commitments', () => {
  it('signs and verifies a certificate envelope using JWK public key roundtrip', () => {
    const pair = generateEd25519KeyPair();
    const jwk = publicKeyPemToJwk(pair.publicKeyPem, 'test-kid-1');
    expect(jwk.kty).toBe('OKP');
    expect(jwk.crv).toBe('Ed25519');
    expect(jwk.alg).toBe('EdDSA');

    const { salts, fieldCommitments } = createFieldCommitments({
      course: 'Applied ML',
      grade: 'A+',
      credits: 4,
    });

    const envelope: SignedCertificateEnvelope = {
      version: 1,
      certId: '11111111-1111-4111-8111-111111111111',
      certificateCode: 'CT-2026-TEST01',
      instituteId: '22222222-2222-4222-8222-222222222222',
      instituteName: 'Lanka Institute of Data & Technology',
      templateId: null,
      title: 'Applied ML Certificate',
      category: 'course_completion',
      summary: 'Completed coursework.',
      issuerName: 'Dr. Kavinda Perera',
      recipientName: 'Nimali Silva',
      recipientEmailHash: hashSha256('nimali@example.lk'),
      issuedAt: '2026-12-16T00:00:00.000Z',
      expiresAt: null,
      fieldCommitments,
    };

    const { canonicalPayload, signature } = signCertificateEnvelope(envelope, pair.privateKeyPem);
    const derivedPublicPem = jwkToPublicKeyPem(jwk);

    expect(verifyCertificateSignature(canonicalPayload, signature, derivedPublicPem)).toBe(true);
    expect(verifyFieldCommitment('grade', 'A+', salts.grade, fieldCommitments.grade)).toBe(true);

    // Tampering with payload or field value must fail
    expect(
      verifyCertificateSignature(canonicalPayload.replace('Applied ML', 'PhD ML'), signature, derivedPublicPem),
    ).toBe(false);
    expect(verifyFieldCommitment('grade', 'B-', salts.grade, fieldCommitments.grade)).toBe(false);

    // Wrong public key must fail
    const otherPair = generateEd25519KeyPair();
    expect(verifyCertificateSignature(canonicalPayload, signature, otherPair.publicKeyPem)).toBe(false);
  });
});
