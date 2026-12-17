import { base64url, CompactEncrypt, importJWK, SignJWT, type JWK } from 'jose';
export const profileType = 'urn:certtrust:profile:1';
export const definition = 'certtrust-first-name';
export const clientId = 'certtrust-profile-wallet';
export const handle = 'certtrust-profile';
export type Presentation = { nonce: string; state: string; client: string; encryptionKey: JWK };
export async function hash64(value: string) {
  return base64url.encode(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))),
  );
}
export function firstName(vc: string) {
  const [jwt, ...claims] = vc.split('~');
  const match = claims.find(
    (raw) => raw && JSON.parse(new TextDecoder().decode(base64url.decode(raw)))[1] === 'given_name',
  );
  if (!match) throw Error('No first name');
  return {
    disclosure: match,
    partial: jwt + '~' + match + '~',
    value: JSON.parse(new TextDecoder().decode(base64url.decode(match)))[2],
  };
}
export async function present(vc: string, holder: CryptoKey, request: Presentation) {
  const { partial } = firstName(vc);
  const binding = await new SignJWT({ nonce: request.nonce, sd_hash: await hash64(partial) })
    .setAudience(request.client)
    .setIssuedAt()
    .setProtectedHeader({ alg: 'ES256', typ: 'kb+jwt' })
    .sign(holder);
  const plain = new TextEncoder().encode(
    JSON.stringify({ state: request.state, vp_token: { [definition]: [partial + binding] } }),
  );
  return new CompactEncrypt(plain)
    .setProtectedHeader({ alg: 'ECDH-ES', enc: 'A128GCM' })
    .encrypt(await importJWK(request.encryptionKey, 'ECDH-ES'));
}
