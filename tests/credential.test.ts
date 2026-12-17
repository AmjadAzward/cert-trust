import { it, expect } from 'vitest';
import { generateKeyPair, base64url, compactDecrypt, exportJWK, jwtVerify } from 'jose';
import { definition, firstName, hash64, present } from '@/lib/credential';

it('encrypts a holder-bound presentation that omits the family name', async () => {
  const holder = await generateKeyPair('ES256');
  const verifier = await generateKeyPair('ECDH-ES');
  const claim = (name: string) => base64url.encode(JSON.stringify(['salt', name, 'Example']));
  const given = claim('given_name'),
    family = claim('family_name');
  const request = {
    client: 'verifier',
    state: 'unique-transaction',
    nonce: 'challenge',
    encryptionKey: await exportJWK(verifier.publicKey),
  };
  const encrypted = await present(
    'credential~' + family + '~' + given + '~',
    holder.privateKey,
    request,
  );
  const { plaintext } = await compactDecrypt(encrypted, verifier.privateKey);
  const response = JSON.parse(new TextDecoder().decode(plaintext));
  expect(response.state).toEqual(request.state);
  const [vc] = response.vp_token[definition];
  expect(vc).not.toContain(family);
  const partial = 'credential~' + given + '~';
  expect(vc.startsWith(partial)).toBe(true);
  const { payload } = await jwtVerify(vc.slice(partial.length), holder.publicKey, {
    typ: 'kb+jwt',
    audience: request.client,
  });
  expect(payload.nonce).toBe(request.nonce);
  expect(payload.sd_hash).toBe(await hash64(partial));
  expect(() => firstName('credential~' + family + '~')).toThrow();
});
