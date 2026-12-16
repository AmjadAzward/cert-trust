import crypto from 'node:crypto';

export interface Ed25519PublicJwk {
  kty: 'OKP';
  crv: 'Ed25519';
  alg: 'EdDSA';
  use: 'sig';
  kid: string;
  x: string;
}

export interface SignedCertificateEnvelope {
  version: 1;
  certId: string;
  certificateCode: string;
  instituteId: string;
  instituteName: string;
  templateId: string | null;
  title: string;
  category: 'course_completion' | 'results' | 'club_role';
  summary: string;
  issuerName: string;
  recipientName: string;
  recipientEmailHash: string;
  issuedAt: string;
  expiresAt: string | null;
  fieldCommitments: Record<string, string>;
}

const DEFAULT_DEV_KEY_ID = 'certtrust-ed25519-2026-01';
const DEV_ONLY_SEED_LABEL = 'certtrust-local-development-ed25519-key-v1-do-not-use-in-prod';

let devWarningLogged = false;

/**
 * Produces deterministic canonical JSON (lexicographically sorted object keys,
 * omitted `undefined` object entries, no extraneous whitespace).
 */
export function canonicalizeJson(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('Cannot canonicalize non-finite number');
    }
    return JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => (item === undefined ? 'null' : canonicalizeJson(item)));
    return `[${items.join(',')}]`;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    const pairs: string[] = [];
    for (const key of keys) {
      const val = obj[key];
      if (val === undefined) continue;
      pairs.push(`${JSON.stringify(key)}:${canonicalizeJson(val)}`);
    }
    return `{${pairs.join(',')}}`;
  }
  throw new Error(`Unsupported value type in canonicalizeJson: ${typeof value}`);
}

export function hashSha256(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function decodeKeyInput(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes('BEGIN ')) {
    return trimmed.replace(/\\n/g, '\n');
  }
  return Buffer.from(trimmed, 'base64').toString('utf8');
}

function deriveDevPrivateKeyPem(): string {
  // Deterministic 32-byte seed -> RFC 8410 PKCS#8 Ed25519 DER prefix + 32-byte seed.
  // Strictly for local dev/test convenience when CERTTRUST_SIGNING_PRIVATE_KEY is unset.
  const seed = crypto.createHash('sha256').update(DEV_ONLY_SEED_LABEL, 'utf8').digest();
  const pkcs8Prefix = Buffer.from('302e020100300506032b657004220420', 'hex');
  const der = Buffer.concat([pkcs8Prefix, seed]);
  const keyObj = crypto.createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
  return keyObj.export({ format: 'pem', type: 'pkcs8' }).toString();
}

export function generateEd25519KeyPair(): {
  privateKeyPem: string;
  publicKeyPem: string;
  privateKeyBase64: string;
  publicKeyBase64: string;
} {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const privateKeyPem = privateKey.export({ format: 'pem', type: 'pkcs8' }).toString();
  const publicKeyPem = publicKey.export({ format: 'pem', type: 'spki' }).toString();
  return {
    privateKeyPem,
    publicKeyPem,
    privateKeyBase64: Buffer.from(privateKeyPem, 'utf8').toString('base64'),
    publicKeyBase64: Buffer.from(publicKeyPem, 'utf8').toString('base64'),
  };
}

export function getSigningKeyMaterial(): {
  keyId: string;
  privateKeyPem: string;
  publicKeyPem: string;
  isDevFallback: boolean;
} {
  const keyId = process.env.CERTTRUST_SIGNING_KEY_ID?.trim() || DEFAULT_DEV_KEY_ID;
  const rawPrivate = process.env.CERTTRUST_SIGNING_PRIVATE_KEY?.trim();
  const rawPublic = process.env.CERTTRUST_SIGNING_PUBLIC_KEY?.trim();

  if (!rawPrivate) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'CERTTRUST_SIGNING_PRIVATE_KEY must be set in production. Run `npm run keygen` to generate an Ed25519 keypair.',
      );
    }
    if (!devWarningLogged) {
      devWarningLogged = true;
      console.warn(
        '[certtrust] CERTTRUST_SIGNING_PRIVATE_KEY not set — using deterministic development Ed25519 keypair. Do not use in production.',
      );
    }
    const privateKeyPem = deriveDevPrivateKeyPem();
    const publicKeyPem = crypto
      .createPublicKey(privateKeyPem)
      .export({ format: 'pem', type: 'spki' })
      .toString();
    return { keyId, privateKeyPem, publicKeyPem, isDevFallback: true };
  }

  const privateKeyPem = decodeKeyInput(rawPrivate);
  const publicKeyPem = rawPublic
    ? decodeKeyInput(rawPublic)
    : crypto.createPublicKey(privateKeyPem).export({ format: 'pem', type: 'spki' }).toString();

  return { keyId, privateKeyPem, publicKeyPem, isDevFallback: false };
}

export function publicKeyPemToJwk(publicKeyPem: string, kid: string): Ed25519PublicJwk {
  const keyObj = crypto.createPublicKey(publicKeyPem);
  const exported = keyObj.export({ format: 'jwk' }) as { kty: string; crv: string; x: string };
  if (exported.kty !== 'OKP' || exported.crv !== 'Ed25519' || !exported.x) {
    throw new Error('Public key is not an Ed25519 key');
  }
  return {
    kty: 'OKP',
    crv: 'Ed25519',
    alg: 'EdDSA',
    use: 'sig',
    kid,
    x: exported.x,
  };
}

export function jwkToPublicKeyPem(jwk: Pick<Ed25519PublicJwk, 'kty' | 'crv' | 'x'>): string {
  const keyObj = crypto.createPublicKey({
    key: { kty: jwk.kty, crv: jwk.crv, x: jwk.x },
    format: 'jwk',
  });
  return keyObj.export({ format: 'pem', type: 'spki' }).toString();
}

/**
 * Generates per-field cryptographic commitments using random 128-bit salts
 * so students can disclose a subset of fields without leaking hidden ones.
 */
export function createFieldCommitments(fields: Record<string, unknown>): {
  salts: Record<string, string>;
  fieldCommitments: Record<string, string>;
} {
  const salts: Record<string, string> = {};
  const fieldCommitments: Record<string, string> = {};

  for (const key of Object.keys(fields).sort()) {
    const val = fields[key];
    if (val === undefined) continue;
    const salt = crypto.randomBytes(16).toString('hex');
    salts[key] = salt;
    fieldCommitments[key] = hashSha256(`${salt}:${key}:${canonicalizeJson(val)}`);
  }

  return { salts, fieldCommitments };
}

export function verifyFieldCommitment(
  fieldKey: string,
  value: unknown,
  salt: string,
  expectedCommitment: string,
): boolean {
  if (!salt || !expectedCommitment) return false;
  const actualHex = hashSha256(`${salt}:${fieldKey}:${canonicalizeJson(value)}`);
  const a = Buffer.from(actualHex, 'hex');
  const b = Buffer.from(expectedCommitment, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signCertificateEnvelope(
  envelope: SignedCertificateEnvelope,
  privateKeyPem?: string,
): {
  canonicalPayload: string;
  payloadHash: string;
  signature: string;
} {
  const pem = privateKeyPem ?? getSigningKeyMaterial().privateKeyPem;
  const keyObj = crypto.createPrivateKey(pem);
  const canonicalPayload = canonicalizeJson(envelope);
  const payloadHash = hashSha256(canonicalPayload);
  const signature = crypto
    .sign(null, Buffer.from(canonicalPayload, 'utf8'), keyObj)
    .toString('base64url');

  return { canonicalPayload, payloadHash, signature };
}

export function verifyCertificateSignature(
  canonicalPayload: string,
  signatureBase64Url: string,
  publicKeyPem?: string,
): boolean {
  try {
    const pem = publicKeyPem ?? getSigningKeyMaterial().publicKeyPem;
    const keyObj = crypto.createPublicKey(pem);
    const sigBuf = Buffer.from(signatureBase64Url, 'base64url');
    if (sigBuf.length !== 64) return false;
    return crypto.verify(null, Buffer.from(canonicalPayload, 'utf8'), keyObj, sigBuf);
  } catch {
    return false;
  }
}

export function generateShareToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}
