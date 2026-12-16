import {
  SignedCertificateEnvelope,
  getSigningKeyMaterial,
  verifyCertificateSignature,
  verifyFieldCommitment,
} from './crypto';

export type VerificationState =
  | 'valid'
  | 'revoked'
  | 'expired'
  | 'invalid_signature'
  | 'not_found';

export interface VerifiableShareInput {
  shareId: string;
  shareToken: string;
  shareActive: boolean;
  shareExpiresAt: string | null;
  label: string;
  disclosedFields: string[];
  certificate: {
    id: string;
    certificateCode: string;
    instituteId: string;
    instituteName: string;
    title: string;
    category: 'course_completion' | 'results' | 'club_role';
    summary: string;
    issuerName: string;
    recipientName: string;
    issuedAt: string;
    expiresAt: string | null;
    fields: Record<string, unknown>;
    fieldSalts: Record<string, string>;
    canonicalPayload: string;
    payloadHash: string;
    signature: string;
    signingKeyId: string;
    status: 'valid' | 'revoked';
    revokedAt: string | null;
    revocationReason: string | null;
  };
}

export interface VerificationResult {
  state: VerificationState;
  certificateCode?: string;
  title?: string;
  category?: 'course_completion' | 'results' | 'club_role';
  summary?: string;
  instituteName?: string;
  issuerName?: string;
  recipientName?: string;
  issuedAt?: string;
  expiresAt?: string | null;
  revokedAt?: string | null;
  revocationReason?: string | null;
  disclosedFields?: Record<string, unknown>;
  hiddenFieldCount?: number;
  proof?: {
    algorithm: 'EdDSA';
    curve: 'Ed25519';
    keyId: string;
    payloadHash: string;
    signature: string;
    signatureValid: boolean;
    commitmentsValid: boolean;
    canonicalPayload: string;
    disclosedSalts: Record<string, string>;
  };
}

/**
 * Pure verification evaluator over a share + certificate record.
 * Ensures:
 *  - Inactive or missing shares return `not_found`.
 *  - Expired shares or certificates return `expired`.
 *  - Ed25519 signature over canonicalPayload AND salted field commitments are verified.
 *  - Hidden fields and their salts are NEVER included in the output.
 */
export function evaluateShareVerification(
  input: VerifiableShareInput | null,
  options?: { now?: Date; publicKeyPem?: string },
): VerificationResult {
  if (!input || !input.shareActive) {
    return { state: 'not_found' };
  }

  const nowMs = (options?.now ?? new Date()).getTime();
  if (input.shareExpiresAt && new Date(input.shareExpiresAt).getTime() <= nowMs) {
    return { state: 'expired' };
  }
  if (input.certificate.expiresAt && new Date(input.certificate.expiresAt).getTime() <= nowMs) {
    return { state: 'expired' };
  }

  const cert = input.certificate;
  const publicKeyPem = options?.publicKeyPem ?? getSigningKeyMaterial().publicKeyPem;
  const signatureValid = verifyCertificateSignature(
    cert.canonicalPayload,
    cert.signature,
    publicKeyPem,
  );

  let envelope: SignedCertificateEnvelope | null = null;
  try {
    envelope = JSON.parse(cert.canonicalPayload) as SignedCertificateEnvelope;
  } catch {
    envelope = null;
  }

  const allowedSet = new Set(input.disclosedFields);
  const disclosedFields: Record<string, unknown> = {};
  const disclosedSalts: Record<string, string> = {};
  let commitmentsValid = Boolean(envelope && envelope.fieldCommitments);

  const allFieldKeys = Object.keys(cert.fields);
  let hiddenFieldCount = 0;

  for (const key of allFieldKeys) {
    if (!allowedSet.has(key)) {
      hiddenFieldCount += 1;
      continue;
    }
    const value = cert.fields[key];
    const salt = cert.fieldSalts[key] ?? '';
    const expectedCommitment = envelope?.fieldCommitments?.[key] ?? '';
    if (!verifyFieldCommitment(key, value, salt, expectedCommitment)) {
      commitmentsValid = false;
    }
    disclosedFields[key] = value;
    disclosedSalts[key] = salt;
  }

  let state: VerificationState;
  if (!signatureValid || !commitmentsValid) {
    state = 'invalid_signature';
  } else if (cert.status === 'revoked') {
    state = 'revoked';
  } else {
    state = 'valid';
  }

  return {
    state,
    certificateCode: cert.certificateCode,
    title: cert.title,
    category: cert.category,
    summary: cert.summary,
    instituteName: cert.instituteName,
    issuerName: cert.issuerName,
    recipientName: cert.recipientName,
    issuedAt: cert.issuedAt,
    expiresAt: cert.expiresAt,
    revokedAt: cert.revokedAt,
    revocationReason: cert.status === 'revoked' ? cert.revocationReason : null,
    disclosedFields,
    hiddenFieldCount,
    proof: {
      algorithm: 'EdDSA',
      curve: 'Ed25519',
      keyId: cert.signingKeyId,
      payloadHash: cert.payloadHash,
      signature: cert.signature,
      signatureValid,
      commitmentsValid,
      canonicalPayload: cert.canonicalPayload,
      disclosedSalts,
    },
  };
}
